# ESP8266 cloud bridge (provisional)

## Important limits

- This sketch targets a Wemos D1 mini / ESP8266 and the supplied Nano/MAX485 wiring: Wemos D6 RX, D7 TX, D5 DE; Nano D10 RX, D11 TX, D4 DE, motor PWM D5.
- It polls `device_config` and updates `device_state` directly through Supabase REST every 10 seconds. It does not call Vercel Functions.
- The supplied Nano code only controls the motor. No fan output is implemented; the dashboard will report fan off until a fan driver and pin are added to the Nano sketch/protocol.
- `vibration_value` is the Nano sketch's instantaneous gravity-deviation indicator, not calibrated RMS vibration.
- TLS certificate verification is required. The sketch uses the ESP8266 BearSSL certificate store and stops if the CA bundle is missing; it does not fall back to accepting any certificate.

## Setup

1. In the deployed admin page, create an account with role **Device · untuk ESP8266**. Use a unique email and a long random password. This account is intentionally hidden from the human account list.
2. Install the ESP8266 board package and ArduinoJson 7 in Arduino IDE.
3. Generate the Mozilla CA bundle using the `certs-from-mozilla.py` script included with the ESP8266 Arduino core. Put the generated `certs.ar` in a `data` folder beside the sketch and upload that folder to ESP8266 LittleFS using the ESP8266 filesystem upload tool. The sketch creates `/certs.idx` on first boot. The official core example is [BearSSL_CertStore](https://github.com/esp8266/Arduino/blob/master/libraries/ESP8266WiFi/examples/BearSSL_CertStore/BearSSL_CertStore.ino).
4. Open `RotorDevice.ino`; fill in Wi-Fi SSID/password, Supabase project URL, publishable key, and the device account email/password. Never use the Supabase secret/service-role key in firmware.
5. Select the correct Wemos D1 mini board and COM port, upload, then open Serial Monitor at 115200 baud.
6. A successful boot prints `TLS CA store loaded` and then `Device login OK`. Sensor values and `applied_config_revision` should update within about 10 seconds. Test first with the motor physically disconnected or safely secured.

Automatic curve mode controls only the fan target in the website model, so until fan hardware is added this sketch cannot physically implement automatic cooling. Motor control is manual only in this first bridge.
