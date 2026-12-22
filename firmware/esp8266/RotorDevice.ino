/*
  Provisional cloud bridge for Wemos D1 mini / ESP8266 + MAX485.
  Libraries: ESP8266 board core, ArduinoJson 7.
  Nano protocol retained: send PWM=<0..255>, receive
  TEMP=<C>;HUM=<pct>;VIB=<m/s2>;PWM=<0..255>.
  Fan is not controlled here because the supplied Nano sketch has no fan pin.
*/
#include <ESP8266WiFi.h>
#include <ESP8266HTTPClient.h>
#include <WiFiClientSecureBearSSL.h>
#include <CertStoreBearSSL.h>
#include <LittleFS.h>
#include <time.h>
#include <SoftwareSerial.h>
#include <ArduinoJson.h>

const char* WIFI_SSID = "REPLACE_WIFI_NAME";
const char* WIFI_PASSWORD = "REPLACE_WIFI_PASSWORD";
const char* SUPABASE_URL = "https://YOUR_PROJECT.supabase.co";
const char* SUPABASE_PUBLISHABLE_KEY = "REPLACE_WITH_PUBLISHABLE_KEY";
const char* DEVICE_EMAIL = "device@example.com";
const char* DEVICE_PASSWORD = "REPLACE_WITH_DEVICE_PASSWORD";

constexpr uint8_t RS485_RX = D6;
constexpr uint8_t RS485_TX = D7;
constexpr uint8_t RS485_DE = D5;
constexpr unsigned long CLOUD_INTERVAL_MS = 10000;
constexpr unsigned long LOGIN_INTERVAL_MS = 45UL * 60UL * 1000UL;

SoftwareSerial rs485(RS485_RX, RS485_TX);
BearSSL::WiFiClientSecure tls;
BearSSL::CertStore certStore;
String accessToken;
unsigned long lastCloud = 0;
unsigned long lastLogin = 0;
float temperatureC = NAN, humidityPct = NAN, vibration = NAN;
int motorPwm = 0;
bool motorOn = false, fanOn = false;
int motorSpeedPct = 0, fanSpeedPct = 0;
unsigned long revisionApplied = 0;

String baseUrl(const String& path) { return String(SUPABASE_URL) + path; }

bool requestJson(const String& method, const String& url, const String& body, String& response) {
  HTTPClient http;
  if (!http.begin(tls, url)) return false;
  http.addHeader("apikey", SUPABASE_PUBLISHABLE_KEY);
  http.addHeader("Authorization", "Bearer " + accessToken);
  http.addHeader("Content-Type", "application/json");
  int code = method == "GET" ? http.GET() : method == "PATCH" ? http.PATCH(body) : http.POST(body);
  response = http.getString();
  http.end();
  if (code < 200 || code >= 300) {
    Serial.printf("HTTP %s failed: %d %s\n", method.c_str(), code, response.c_str());
    return false;
  }
  return true;
}

bool loginDevice() {
  String body = String("{\"email\":\"") + DEVICE_EMAIL + "\",\"password\":\"" + DEVICE_PASSWORD + "\"}";
  String response;
  if (!requestJson("POST", baseUrl("/auth/v1/token?grant_type=password"), body, response)) return false;
  JsonDocument doc;
  if (deserializeJson(doc, response)) return false;
  accessToken = doc["access_token"].as<String>();
  if (accessToken.length() == 0) return false;
  lastLogin = millis();
  Serial.println("Device login OK");
  return true;
}

float curveAt(JsonArray points, float temp) {
  if (points.isNull() || points.size() == 0) return 0;
  float t0 = points[0]["temperature"] | 30.0f, s0 = points[0]["speed"] | 0.0f;
  if (temp <= t0) return s0;
  for (JsonObject p : points) {
    float t1 = p["temperature"] | t0, s1 = p["speed"] | s0;
    if (temp <= t1 && t1 > t0) return s0 + (temp - t0) * (s1 - s0) / (t1 - t0);
    t0 = t1; s0 = s1;
  }
  return s0;
}

void sendPwmToNano(int pwm) {
  pwm = constrain(pwm, 0, 255);
  digitalWrite(RS485_DE, HIGH); delay(3);
  rs485.print("PWM="); rs485.println(pwm); rs485.flush();
  delay(3); digitalWrite(RS485_DE, LOW);
  String line = rs485.readStringUntil('\n'); line.trim();
  if (!line.length()) return;
  int p = line.indexOf("TEMP="); if (p >= 0) temperatureC = line.substring(p + 5).toFloat();
  p = line.indexOf("HUM="); if (p >= 0) humidityPct = line.substring(p + 4).toFloat();
  p = line.indexOf("VIB="); if (p >= 0) vibration = line.substring(p + 4).toFloat();
  p = line.indexOf("PWM="); if (p >= 0) motorPwm = line.substring(p + 4).toInt();
}

bool getConfig(JsonDocument& config) {
  String response;
  String url = baseUrl("/rest/v1/device_config?select=*&device_id=eq.motor-main");
  if (!requestJson("GET", url, "", response) || deserializeJson(config, response)) return false;
  return config.is<JsonArray>() && config.as<JsonArray>().size() > 0;
}

void cloudCycle() {
  if (!accessToken.length() || millis() - lastLogin >= LOGIN_INTERVAL_MS) {
    accessToken = "";
    if (!loginDevice()) return;
  }
  JsonDocument doc;
  if (!getConfig(doc)) return;
  JsonObject config = doc[0];
  bool fanEnabled = config["fan_enabled"] | false;
  bool motorEnabled = config["motor_enabled"] | false;
  String mode = config["mode"] | "manual";
  int targetMotor = motorEnabled ? (config["manual_motor_speed_pct"] | 0) : 0;
  int targetFan = fanEnabled ? (config["manual_fan_speed_pct"] | 0) : 0;
  if (mode != "manual" && fanEnabled && !isnan(temperatureC)) {
    JsonArray points = config["temperature_curve"]["points"].as<JsonArray>();
    targetFan = constrain((int)round(curveAt(points, temperatureC)), 0, 100);
  }
  // The existing Nano accepts motor PWM only. Keep fan status off until its driver/pin is defined.
  sendPwmToNano(motorEnabled ? map(targetMotor, 0, 100, 0, 255) : 0);
  motorOn = motorPwm > 0; motorSpeedPct = map(motorPwm, 0, 255, 0, 100);
  fanOn = false; fanSpeedPct = 0;
  revisionApplied = config["revision"] | 0;

  String body = "{\"device_id\":\"motor-main\",\"motor_on\":" + String(motorOn ? "true" : "false") +
    ",\"motor_speed_pct\":" + String(motorSpeedPct) + ",\"fan_on\":false,\"fan_speed_pct\":0,";
  body += isnan(temperatureC) ? "\"temperature_c\":null," : "\"temperature_c\":" + String(temperatureC, 2) + ",";
  body += isnan(humidityPct) ? "\"humidity_pct\":null," : "\"humidity_pct\":" + String(humidityPct, 2) + ",";
  body += isnan(vibration) ? "\"vibration_value\":null," : "\"vibration_value\":" + String(vibration, 3) + ",";
  body += "\"vibration_unit\":\"m/s2_indicator\",\"applied_config_revision\":" + String(revisionApplied) + "}";
  String response;
  requestJson("PATCH", baseUrl("/rest/v1/device_state?device_id=eq.motor-main"), body, response);
}

void setup() {
  Serial.begin(115200); rs485.begin(9600); rs485.setTimeout(250);
  pinMode(RS485_DE, OUTPUT); digitalWrite(RS485_DE, LOW);
  WiFi.mode(WIFI_STA); WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  Serial.print("Connecting Wi-Fi");
  while (WiFi.status() != WL_CONNECTED) { delay(500); Serial.print('.'); }
  Serial.println(); Serial.println(WiFi.localIP());
  configTime(0, 0, "pool.ntp.org", "time.nist.gov");
  time_t now = time(nullptr);
  while (now < 8 * 3600 * 2) { delay(500); now = time(nullptr); }
  if (!LittleFS.begin()) { Serial.println("LittleFS mount failed; stopping without TLS trust store"); while (true) delay(1000); }
  int certCount = certStore.initCertStore(LittleFS, PSTR("/certs.idx"), PSTR("/certs.ar"));
  if (certCount <= 0) { Serial.println("No CA bundle. Upload certs.ar to LittleFS before using cloud bridge."); while (true) delay(1000); }
  tls.setCertStore(&certStore);
  Serial.printf("TLS CA store loaded: %d certificates\n", certCount);
}

void loop() {
  if (WiFi.status() != WL_CONNECTED) { WiFi.reconnect(); delay(1000); return; }
  if (millis() - lastCloud >= CLOUD_INTERVAL_MS) { lastCloud = millis(); cloudCycle(); }
}
