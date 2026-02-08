# Test W-OTP API - Send OTP via WhatsApp
# Run: .\test_send_otp.ps1

$baseUrl = "http://localhost:3010"

Write-Host "=== W-OTP Test ===" -ForegroundColor Cyan
Write-Host ""

# 1. Health check
Write-Host "1. Health check..." -ForegroundColor Yellow
try {
    $health = Invoke-RestMethod -Uri "$baseUrl/health" -Method Get
    Write-Host "   WhatsApp connected: $($health.whatsappConnected)" -ForegroundColor $(if ($health.whatsappConnected) { "Green" } else { "Red" })
} catch {
    Write-Host "   Error: Server haijaendesha. Run 'npm start' kwanza." -ForegroundColor Red
    exit 1
}

# 2. Send OTP (change phone number to yours for testing)
$phoneNumber = Read-Host "2. Enter phone number (e.g. +255712345678)"
$otp = Read-Host "   Enter OTP code (e.g. 123456)"

$body = @{
    phoneNumber = $phoneNumber
    otp = $otp
} | ConvertTo-Json

Write-Host ""
Write-Host "Sending OTP..." -ForegroundColor Yellow
try {
    $response = Invoke-RestMethod -Uri "$baseUrl/send-otp" -Method Post -Body $body -ContentType "application/json" -Headers @{ "X-API-Key" = "wakify-otp-2026" }
    Write-Host "Success: $($response.message)" -ForegroundColor Green
} catch {
    Write-Host "Error: $($_.Exception.Message)" -ForegroundColor Red
    if ($_.ErrorDetails.Message) {
        Write-Host $_.ErrorDetails.Message
    }
}
