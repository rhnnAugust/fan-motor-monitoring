# ESP8266 cloud bridge (provisional)

## Important limits

- This sketch targets a Wemos D1 mini / ESP8266 and the supplied Nano/MAX485 wiring: Wemos D6 RX, D7 TX, D5 DE; Nano D10 RX, D11 TX, D4 DE, motor PWM D5.
- It polls `device_config` and updates `device_state` directly through Supabase REST every 10 seconds. It does not call Vercel Functions.
- The supplied Nano code only controls the motor. No fan output is implemented; the dashboard will report fan off until a fan driver and pin are added to the Nano sketch/protocol.
- `vibration_value` is the Nano sketch's instantaneous gravity-deviation indicator, not calibrated RMS vibration.
- `tls.setInsecure()` is a temporary prototype setting and disables certificate verification. Before use outside a trusted lab network, replace it with proper Supabase root CA verification.

## Setup

1. In the deployed admin page, create an account with role **Device · untuk ESP8266**. Use a unique email and a long random password. This account is intentionally hidden from the human account list.
2. Install the ESP8266 board package and ArduinoJson 7 in Arduino IDE.
3. Open `RotorDevice.ino`; fill in Wi-Fi SSID/password, Supabase project URL, publishable key, and the device account email/password. Never use the Supabase secret/service-role key in firmware.
4. Select the correct Wemos D1 mini board and COM port, upload, then open Serial Monitor at 115200 baud.
5. A successful boot prints `Device login OK`. Sensor values and `applied_config_revision` should update within about 10 seconds. Test first with the motor physically disconnected or safely secured.

Automatic curve mode controls only the fan target in the website model, so until fan hardware is added this sketch cannot physically implement automatic cooling. Motor control is manual only in this first bridge.
