# ESP8266 Firebase bridge (provisional)

- Targets Wemos D1 mini / ESP8266 and Nano/MAX485: Wemos D6 RX, D7 TX, D5 DE; Nano D10 RX, D11 TX, D4 DE, motor PWM D5.
- Uses Firebase Auth REST for the device account and Realtime Database REST at `/device/config`, `/device/state`, and `/telemetry` every 10 seconds. It does not call Vercel Functions.
- Create a Firebase account with role **Device · untuk ESP8266** from the admin panel. Use that email/password in the sketch.
- The supplied Nano program only controls motor PWM. Fan remains off until a fan driver/pin and Nano protocol are added. The supplied sensor sketch does not yet report humidity or calibrated vibration.
- `vibration_value` remains a raw indicator, not calibrated RMS vibration.
- TLS verification is required. The sketch uses ESP8266 BearSSL certificate store and halts without a CA bundle; it never accepts all certificates.

## Upload

1. Install the ESP8266 board package and ArduinoJson 7.
2. Generate the Mozilla CA bundle using the `certs-from-mozilla.py` script in the ESP8266 Arduino core. Place `certs.ar` in the sketch `data` folder and upload it to LittleFS with the ESP8266 filesystem upload tool.
3. Fill in Wi-Fi, Firebase Web API key, and the Firebase device email/password in `RotorDevice.ino`. The Web API key is public project config; the device password is private. Do not commit real credentials.
4. Select Wemos D1 mini and its COM port. Upload and open Serial Monitor at 115200 baud. A successful boot prints `TLS CA store loaded` and `Firebase device login OK`.
5. Test with the motor disconnected or mechanically secured first.

If the ESP8266 goes offline, the sketch stops sending requests and leaves the motor at the last PWM command. The firmware has not been compiled against the user’s exact board package or tested on their physical hardware.
