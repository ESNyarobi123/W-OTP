/**
 * W-OTP: WhatsApp OTP Sender
 * 
 * Receives user phone number and OTP via REST API,
 * sends OTP via WhatsApp using Baileys.
 * 
 * Flow: Scan QR once -> API receives { phoneNumber, otp } -> Sends WhatsApp message to user
 */

const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const express = require('express');
const qrcode = require('qrcode-terminal');
const {
  makeWASocket,
  useMultiFileAuthState,
  DisconnectReason,
} = require('@whiskeysockets/baileys');

const PORT = process.env.PORT || 3010;
const WOTP_API_KEY = process.env.WOTP_API_KEY || '';

const app = express();
app.use(express.json());

// Optional: validate API key if WOTP_API_KEY is set
const apiKeyMiddleware = (req, res, next) => {
  if (!WOTP_API_KEY) return next();
  const key = req.headers['x-api-key'];
  if (key !== WOTP_API_KEY) {
    console.log('[W-OTP] 401 - Invalid or missing X-API-Key');
    return res.status(401).json({ success: false, message: 'Invalid or missing API key' });
  }
  next();
};

// --- WhatsApp JID format: [country_code][number]@s.whatsapp.net (digits only, no + or spaces)
function toWhatsAppJid(phone) {
  const digits = String(phone).replace(/\D/g, '');
  if (!digits || digits.length < 10) {
    throw new Error('Invalid phone number');
  }
  return `${digits}@s.whatsapp.net`;
}

// --- Baileys socket
let sock = null;
let isConnected = false;

// Silent logger - Baileys default is very verbose
const logger = { trace: () => { }, debug: () => { }, info: () => { }, warn: () => { }, error: () => { }, fatal: () => { }, child: () => logger };

async function connectWhatsApp() {
  const { state, saveCreds } = await useMultiFileAuthState('auth_info_baileys');

  // QR code only (sitaki pairing code)
  const showQR = true;

  sock = makeWASocket({
    auth: state,
    logger,
    browser: ['W-OTP', 'Chrome', '1.0.0'],
  });

  sock.ev.on('connection.update', async (update) => {
    const { connection, lastDisconnect, qr } = update;

    if (qr && showQR) {
      console.log('\n[W-OTP] ========== QR CODE ==========');
      console.log('[W-OTP] Scan QR na WhatsApp yako: Settings → Linked Devices → Link a Device');
      qrcode.generate(qr, { small: true });
      console.log('[W-OTP] ========== SCAN QR HApo JUU ==========\n');
    }

    if (connection === 'close') {
      const statusCode = lastDisconnect?.error?.output?.statusCode;
      isConnected = false;
      console.log('[W-OTP] Connection closed. Status:', statusCode);
      if (statusCode !== DisconnectReason.loggedOut) {
        console.log('[W-OTP] Reconnecting in 5 sec...');
        setTimeout(connectWhatsApp, 5000);
      } else {
        console.log('[W-OTP] Logged out. Scan QR again to reconnect.');
      }
    } else if (connection === 'open') {
      isConnected = true;
      console.log('\n[W-OTP] ========== QR SCAN SUCCESSFUL ==========');
      console.log('[W-OTP] WhatsApp connected! Ready to send OTP.');
      console.log('[W-OTP] ==========================================\n');
    }
  });

  sock.ev.on('creds.update', saveCreds);
}

// --- REST API

/**
 * POST /send-otp
 * Body: { "phoneNumber": "+255712345678", "otp": "123456" }
 * 
 * phoneNumber: namba ya mteja (inaweza kuwa na +, spaces, dashes - itatengenezwa)
 * otp: msimbo wa OTP (6 digits au zaidi)
 */
app.post('/send-otp', apiKeyMiddleware, async (req, res) => {
  const { phoneNumber, otp } = req.body;
  console.log('[W-OTP] Received:', JSON.stringify({ phoneNumber, otp }));

  try {
    if (!phoneNumber || !otp) {
      console.log('[W-OTP] 400 - phoneNumber na otp ni lazima');
      return res.status(400).json({
        success: false,
        message: 'phoneNumber na otp ni lazima',
        required: { phoneNumber: 'string', otp: 'string' },
      });
    }

    if (!isConnected || !sock) {
      console.log('[W-OTP] 503 - WhatsApp haijaunganishwa');
      return res.status(503).json({
        success: false,
        message: 'WhatsApp haijaunganishwa. Scan QR code kwanza.',
      });
    }

    const jid = toWhatsAppJid(phoneNumber);
    const message = `Wakify OTP: ${otp}\n\nUsichanganye msimbo huu na mtu mwingine. Inakwisha ndani ya dakika 10.`;

    await sock.sendMessage(jid, { text: message });
    console.log('[W-OTP] OK - OTP sent to', phoneNumber);

    return res.status(200).json({
      success: true,
      message: 'OTP imetumwa kwa WhatsApp',
      phoneNumber: phoneNumber,
    });
  } catch (err) {
    console.error('[W-OTP] Error:', err.message);
    return res.status(500).json({
      success: false,
      message: err.message || 'Hitilafu wakati wa kutuma OTP',
    });
  }
});

/**
 * GET /health
 * Check if service and WhatsApp are ready
 */
app.get('/health', (req, res) => {
  res.json({
    success: true,
    whatsappConnected: isConnected,
    message: isConnected ? 'Tayari kutuma OTP' : 'WhatsApp haijaunganishwa',
  });
});

/**
 * GET /
 */
app.get('/', (req, res) => {
  res.json({
    name: 'W-OTP',
    description: 'WhatsApp OTP sender - API to send OTP via WhatsApp',
    endpoints: {
      'POST /send-otp': {
        body: { phoneNumber: 'string (e.g. +255712345678)', otp: 'string (e.g. 123456)' },
        example: { phoneNumber: '+255712345678', otp: '123456' },
      },
      'GET /health': 'Check WhatsApp connection status',
    },
  });
});

// --- Start
async function main() {
  await connectWhatsApp();

  app.listen(PORT, () => {
    console.log('\n[W-OTP] ========== SERVER STARTED ==========');
    console.log(`[W-OTP] URL: http://localhost:${PORT}`);
    console.log('[W-OTP] Endpoint: POST /send-otp');
    console.log('[W-OTP] Waiting for QR scan...\n');
  });
}

main().catch((err) => {
  console.error('Startup error:', err);
  process.exit(1);
});
