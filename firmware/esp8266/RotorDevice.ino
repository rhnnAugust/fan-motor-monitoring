/*
  Firebase bridge for Wemos D1 mini / ESP8266 + MAX485.
  Needs ESP8266 core, ArduinoJson 7, and LittleFS CA store (/certs.idx,/certs.ar).
  Nano line protocol: receive PWM=<0..255>;FAN=<0|1>; send TEMP=<C>;VIB=<m/s2>;PWM=<0..255>;FAN=<0|1>.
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
const char* FIREBASE_DATABASE_URL = "https://motor-fan-monitoring-default-rtdb.asia-southeast1.firebasedatabase.app";
const char* FIREBASE_WEB_API_KEY = "REPLACE_WITH_FIREBASE_WEB_API_KEY";
const char* DEVICE_EMAIL = "device@example.com";
const char* DEVICE_PASSWORD = "REPLACE_WITH_DEVICE_PASSWORD";

constexpr uint8_t RS485_RX = D6, RS485_TX = D7, RS485_DE = D5;
constexpr unsigned long CLOUD_INTERVAL_MS = 10000;
constexpr unsigned long TOKEN_REFRESH_MS = 45UL * 60UL * 1000UL;
SoftwareSerial rs485(RS485_RX, RS485_TX);
BearSSL::WiFiClientSecure tls;
BearSSL::CertStore certStore;
String idToken, refreshToken;
unsigned long lastCloud = 0, lastTokenRefresh = 0;
float temperatureC = NAN, vibration = NAN;
int motorPwm = 0, motorSpeedPct = 0;
bool motorOn = false, fanOn = false;
unsigned long revisionApplied = 0;

bool httpRequest(const char* method, const String& url, const String& body, String& response, bool form = false) {
  HTTPClient http;
  if (!http.begin(tls, url)) return false;
  http.addHeader("Content-Type", form ? "application/x-www-form-urlencoded" : "application/json");
  int code = 0;
  if (!strcmp(method, "GET")) code = http.GET();
  else if (!strcmp(method, "PUT")) code = http.PUT(body);
  else if (!strcmp(method, "PATCH")) code = http.PATCH(body);
  else code = http.POST(body);
  response = http.getString(); http.end();
  if (code < 200 || code >= 300) { Serial.printf("Firebase %s failed: %d %s\n", method, code, response.c_str()); return false; }
  return true;
}

String dbUrl(const String& path) { return String(FIREBASE_DATABASE_URL) + path + ".json?auth=" + idToken; }

float readFloatField(const String& line, const char* key) {
  const String marker(key);
  int start = line.indexOf(marker);
  if (start < 0) return NAN;
  start += marker.length();
  int end = line.indexOf(';', start);
  if (end < 0) end = line.length();
  String value = line.substring(start, end);
  value.trim();
  if (value.equalsIgnoreCase("nan") || value.length() == 0) return NAN;
  return value.toFloat();
}

bool loginDevice() {
  String url = String("https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=") + FIREBASE_WEB_API_KEY;
  String body = String("{\"email\":\"") + DEVICE_EMAIL + "\",\"password\":\"" + DEVICE_PASSWORD + "\",\"returnSecureToken\":true}";
  String response; JsonDocument doc;
  if (!httpRequest("POST", url, body, response) || deserializeJson(doc, response)) return false;
  idToken = doc["idToken"].as<String>(); refreshToken = doc["refreshToken"].as<String>();
  lastTokenRefresh = millis();
  Serial.println("Firebase device login OK");
  return idToken.length() > 0 && refreshToken.length() > 0;
}

bool renewDeviceToken() {
  String url = String("https://securetoken.googleapis.com/v1/token?key=") + FIREBASE_WEB_API_KEY;
  String body = "grant_type=refresh_token&refresh_token=" + refreshToken;
  String response; JsonDocument doc;
  if (!httpRequest("POST", url, body, response, true) || deserializeJson(doc, response)) return false;
  idToken = doc["id_token"].as<String>(); refreshToken = doc["refresh_token"].as<String>();
  lastTokenRefresh = millis(); return idToken.length() > 0;
}

void sendCommandToNano(int pwm, bool fanEnabled) {
  digitalWrite(RS485_DE, HIGH); delay(3);
  rs485.print("PWM="); rs485.print(constrain(pwm, 0, 255));
  rs485.print(";FAN="); rs485.println(fanEnabled ? 1 : 0); rs485.flush();
  delay(3); digitalWrite(RS485_DE, LOW);
  String line = rs485.readStringUntil('\n'); line.trim();
  if (!line.length()) return;
  float parsedTemperature = readFloatField(line, "TEMP=");
  float parsedVibration = readFloatField(line, "VIB=");
  int p = line.indexOf("PWM=");
  int fanField = line.indexOf("FAN=");
  if (!isnan(parsedTemperature)) temperatureC = parsedTemperature;
  else if (line.indexOf("TEMP=") >= 0) temperatureC = NAN;
  if (!isnan(parsedVibration)) vibration = parsedVibration;
  else if (line.indexOf("VIB=") >= 0) vibration = NAN;
  if (p >= 0) motorPwm = line.substring(p + 4).toInt();
  if (fanField >= 0) fanOn = line.substring(fanField + 4).toInt() == 1;
}

String utcTimestamp() {
  time_t now = time(nullptr); struct tm timeInfo; gmtime_r(&now, &timeInfo);
  char value[25]; strftime(value, sizeof(value), "%Y-%m-%dT%H:%M:%SZ", &timeInfo);
  return String(value);
}

bool readConfig(JsonDocument& config) {
  String response;
  return httpRequest("GET", dbUrl("/device/config"), "", response) && !deserializeJson(config, response) && config.is<JsonObject>();
}

void cloudCycle() {
  if (!idToken.length()) { if (!loginDevice()) return; }
  else if (millis() - lastTokenRefresh >= TOKEN_REFRESH_MS && !renewDeviceToken()) { idToken = ""; refreshToken = ""; return; }

  JsonDocument configDoc;
  if (!readConfig(configDoc)) return;
  JsonObject config = configDoc.as<JsonObject>();
  bool motorEnabled = config["motor_enabled"] | false;
  bool fanEnabled = config["fan_enabled"] | false;
  int targetMotor = motorEnabled ? (config["manual_motor_speed_pct"] | 0) : 0;
  sendCommandToNano(motorEnabled ? map(targetMotor, 0, 100, 0, 255) : 0, fanEnabled);
  motorOn = motorPwm > 0; motorSpeedPct = map(motorPwm, 0, 255, 0, 100);
  revisionApplied = config["revision"] | 0;

  JsonDocument state;
  state["device_id"] = "motor-main"; state["motor_on"] = motorOn; state["motor_speed_pct"] = motorSpeedPct;
  state["fan_on"] = fanOn;
  if (isnan(temperatureC)) state["temperature_c"] = nullptr; else state["temperature_c"] = temperatureC;
  if (isnan(vibration)) state["vibration_value"] = nullptr; else state["vibration_value"] = vibration;
  state["vibration_unit"] = "m/s2_indicator"; state["applied_config_revision"] = revisionApplied;
  state["received_at"] = utcTimestamp();
  String response, payload; serializeJson(state, payload);
  if (!httpRequest("PUT", dbUrl("/device/state"), payload, response)) return;
  state["sampled_at"] = utcTimestamp(); serializeJson(state, payload);
  httpRequest("POST", dbUrl("/telemetry"), payload, response);
}

void setup() {
  Serial.begin(115200); rs485.begin(9600); rs485.setTimeout(250);
  pinMode(RS485_DE, OUTPUT); digitalWrite(RS485_DE, LOW);
  WiFi.mode(WIFI_STA); WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  Serial.print("Connecting Wi-Fi");
  while (WiFi.status() != WL_CONNECTED) { delay(500); Serial.print('.'); }
  Serial.println(); Serial.println(WiFi.localIP());
  configTime(0, 0, "pool.ntp.org", "time.nist.gov");
  time_t now = time(nullptr); while (now < 8 * 3600 * 2) { delay(500); now = time(nullptr); }
  if (!LittleFS.begin()) { Serial.println("LittleFS mount failed; stopping without TLS trust store"); while (true) delay(1000); }
  int certCount = certStore.initCertStore(LittleFS, PSTR("/certs.idx"), PSTR("/certs.ar"));
  if (certCount <= 0) { Serial.println("No CA bundle. Upload certs.ar to LittleFS before connecting"); while (true) delay(1000); }
  tls.setCertStore(&certStore);
  Serial.printf("TLS CA store loaded: %d certificates\n", certCount);
}

void loop() {
  if (WiFi.status() != WL_CONNECTED) { WiFi.reconnect(); delay(1000); return; }
  if (millis() - lastCloud >= CLOUD_INTERVAL_MS) { lastCloud = millis(); cloudCycle(); }
}
