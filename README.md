# W-OTP – WhatsApp OTP Sender

Service inayopokea namba ya mteja na OTP kupitia API, kisha inatumia **Baileys** kutuma OTP kwenye WhatsApp ya mteja.

## Flow

1. **Scan QR** – Mara ya kwanza, scan QR code kwa WhatsApp ya namba usika (simu maalum ya OTP)
2. **API** – Backend (Wakify) inaita `POST /send-otp` na `{ phoneNumber, otp }`
3. **WhatsApp** – W-OTP inatumia namba iliyoscan kutuma OTP kwa mteja

## Maagizo

### 1. Install

```bash
cd "D:\GITHUB COOP\W-OTP"
npm install
```

### 2. Run

```bash
npm start
```

### 3. Scan QR

- QR code itaonekana kwenye console
- WhatsApp → Settings → Linked Devices → Link a Device → scan QR

### 4. Tumia API

```bash
# Send OTP
curl -X POST http://localhost:3010/send-otp \
  -H "Content-Type: application/json" \
  -d "{\"phoneNumber\": \"+255712345678\", \"otp\": \"123456\"}"

# Health check
curl http://localhost:3010/health
```

## API Endpoints

| Method | Endpoint    | Description                         |
|--------|-------------|-------------------------------------|
| POST   | `/send-otp` | Pokea phoneNumber + otp, tuma WhatsApp |
| GET    | `/health`   | Angalia kama WhatsApp imeunganishwa   |
| GET    | `/`         | API info                             |

### POST /send-otp

**Request body:**
```json
{
  "phoneNumber": "+255712345678",
  "otp": "123456"
}
```

- `phoneNumber` – namba ya mteja (inaweza kuwa na +, spaces – itatengenezwa)
- `otp` – msimbo wa OTP (6 digits au zaidi)

**Response (success):**
```json
{
  "success": true,
  "message": "OTP imetumwa kwa WhatsApp",
  "phoneNumber": "+255712345678"
}
```

**Response (error):**
```json
{
  "success": false,
  "message": "WhatsApp haijaunganishwa. Scan QR code kwanza."
}
```

## Deployment kwenye server

**W-OTP (.env kwenye server):**
```env
PORT=3010
WOTP_PUBLIC_URL=https://wotp.wakilfy.com
WAKIFY_API_URL=https://api.wakilfy.com
```

**Wakify (production):** `application-prod.properties` ina `wotp.service-url=https://wotp.wakilfy.com`

**DNS:** Ongeza subdomain `wotp.wakilfy.com` → server IP. Reverse proxy (nginx) kuelekeza traffic kwenye port 3010.

---

## Kuunganisha na Wakify

Kwenye Wakify backend, wakati unahitaji kutuma OTP kupitia WhatsApp:

```java
// Example: call W-OTP service
RestTemplate restTemplate = new RestTemplate();
Map<String, String> body = Map.of(
    "phoneNumber", user.getPhone(),
    "otp", otpCode
);
restTemplate.postForObject("http://localhost:3010/send-otp", body, Map.class);
```

## Troubleshooting

- **Connection Failure / "not logged in, attempting registration"**  
  - Futa folder `auth_info_baileys` kisha restart: `rm -rf auth_info_baileys` (au delete manually)  
  - Angalia mtandao – firewall/VPN inaweza kuzuia WhatsApp
- **QR haionekani** – Baileys ina-print QR moja kwa moja. Angalia console
- **auth_info_baileys/** – Session info inahifadhiwa hapa. Usifute – hautaona QR tena mpaka ulog out.
- **Baileys** – Library isiyo rasmi. WhatsApp inaweza kubadilisha protocol; tumia kwa maana nzuri tu.
- **Namba ya simu** – Lazima iwe na country code (mf. 255 kwa Tanzania).
