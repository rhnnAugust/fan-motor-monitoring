#include <Wire.h>
#include <SoftwareSerial.h>
#include <Adafruit_AHTX0.h>
#include <math.h>

// Arduino Nano + MAX485. FAN_PIN must drive a relay/MOSFET module,
// never connect a fan motor directly to an Arduino pin.
#define RS485_DE 4
#define MOTOR_PWM 5
#define LED_MERAH 6
#define LED_HIJAU 7
#define FAN_PIN 12

// RS485 RX, TX
SoftwareSerial rs485(10, 11);
Adafruit_AHTX0 aht;

#define MPU_ADDR 0x68

bool ahtReady = false;
bool mpuReady = false;
bool fanOn = false;
int pwmAktual = 0;
float suhu = NAN;
float getaran = NAN;
unsigned long lastSensorRead = 0;
const unsigned long sensorInterval = 1000;

int16_t readMPU16(byte reg) {
  Wire.beginTransmission(MPU_ADDR);
  Wire.write(reg);
  if (Wire.endTransmission(false) != 0) return 0;

  Wire.requestFrom((uint8_t)MPU_ADDR, (uint8_t)2);
  if (Wire.available() < 2) return 0;
  uint8_t highByte = Wire.read();
  uint8_t lowByte = Wire.read();
  return (int16_t)(((uint16_t)highByte << 8) | lowByte);
}

void updateSensors() {
  if (ahtReady) {
    // AHT10 combines temperature and humidity. Only temperature is used.
    sensors_event_t humidityUnused, temp;
    aht.getEvent(&humidityUnused, &temp);
    suhu = isfinite(temp.temperature) ? temp.temperature : NAN;
  } else {
    suhu = NAN;
  }

  if (mpuReady) {
    int16_t ax = readMPU16(0x3B);
    int16_t ay = readMPU16(0x3D);
    int16_t az = readMPU16(0x3F);
    const float scale = 9.80665 / 8192.0; // MPU6050 range ±4 g
    float x = ax * scale;
    float y = ay * scale;
    float z = az * scale;
    getaran = sqrt(x * x + y * y + z * z);
  } else {
    getaran = NAN;
  }
}

int readIntField(const String& message, const char* key, int fallback) {
  const String marker(key);
  int start = message.indexOf(marker);
  if (start < 0) return fallback;
  start += marker.length();
  int end = message.indexOf(';', start);
  if (end < 0) end = message.length();
  return message.substring(start, end).toInt();
}

void printSerialStatus() {
  Serial.println();
  Serial.println("--- Status perangkat ---");
  Serial.print("Suhu       : ");
  if (isfinite(suhu)) { Serial.print(suhu, 2); Serial.println(" C"); }
  else Serial.println("sensor tidak tersedia");
  Serial.print("Getaran    : ");
  if (isfinite(getaran)) { Serial.print(getaran, 3); Serial.println(" m/s2 (indikator mentah)"); }
  else Serial.println("sensor tidak tersedia");
  Serial.print("PWM motor  : "); Serial.println(pwmAktual);
  Serial.print("Kipas      : "); Serial.println(fanOn ? "ON" : "OFF");
}

void sendStatusToWemos() {
  // Wemos switches back to receive after sending its command.
  delay(10);
  digitalWrite(RS485_DE, HIGH);
  delay(2);
  rs485.print("TEMP=");
  if (isfinite(suhu)) rs485.print(suhu, 2); else rs485.print("nan");
  rs485.print(";VIB=");
  if (isfinite(getaran)) rs485.print(getaran, 3); else rs485.print("nan");
  rs485.print(";PWM=");
  rs485.print(pwmAktual);
  rs485.print(";FAN=");
  rs485.println(fanOn ? 1 : 0);
  rs485.flush();
  delay(2);
  digitalWrite(RS485_DE, LOW);
  rs485.listen();
}

void applyWemosCommand(const String& message) {
  if (message.indexOf("PWM=") < 0) return;
  pwmAktual = constrain(readIntField(message, "PWM=", pwmAktual), 0, 255);
  fanOn = readIntField(message, "FAN=", fanOn ? 1 : 0) == 1;

  analogWrite(MOTOR_PWM, pwmAktual);
  digitalWrite(FAN_PIN, fanOn ? HIGH : LOW);
  digitalWrite(LED_MERAH, pwmAktual > 0 ? LOW : HIGH);
  digitalWrite(LED_HIJAU, pwmAktual > 0 ? HIGH : LOW);

  updateSensors();
  printSerialStatus();
  sendStatusToWemos();
}

void setup() {
  Serial.begin(9600);
  Serial.setTimeout(50);
  rs485.begin(9600);
  rs485.setTimeout(250);
  Wire.begin();
  Wire.setClock(100000);

  pinMode(RS485_DE, OUTPUT);
  pinMode(MOTOR_PWM, OUTPUT);
  pinMode(FAN_PIN, OUTPUT);
  pinMode(LED_MERAH, OUTPUT);
  pinMode(LED_HIJAU, OUTPUT);
  digitalWrite(RS485_DE, LOW);
  digitalWrite(FAN_PIN, LOW);
  analogWrite(MOTOR_PWM, 0);
  digitalWrite(LED_MERAH, HIGH);
  digitalWrite(LED_HIJAU, LOW);

  ahtReady = aht.begin();
  Wire.beginTransmission(MPU_ADDR);
  byte error = Wire.endTransmission();
  if (error == 0) {
    Wire.beginTransmission(MPU_ADDR);
    Wire.write(0x6B);
    Wire.write(0x00);
    byte wakeError = Wire.endTransmission();
    Wire.beginTransmission(MPU_ADDR);
    Wire.write(0x1C); // ACCEL_CONFIG
    Wire.write(0x08); // ±4 g, matching the conversion scale below
    byte rangeError = Wire.endTransmission();
    mpuReady = wakeError == 0 && rangeError == 0;
    delay(100);
  }

  Serial.println();
  Serial.println("Arduino Nano siap menerima perintah Wemos");
  Serial.println(ahtReady ? "AHT siap: sumber suhu" : "AHT tidak terdeteksi");
  Serial.println(mpuReady ? "MPU6050 siap: indikator getaran mentah" : "MPU6050 tidak terdeteksi");
  Serial.println("Protokol: PWM=0..255;FAN=0|1");
}

void loop() {
  if (rs485.available()) {
    String message = rs485.readStringUntil('\n');
    message.trim();
    applyWemosCommand(message);
  }

  // USB Serial Monitor is kept for a local motor PWM check.
  if (Serial.available()) {
    String command = Serial.readStringUntil('\n');
    command.trim();
    bool numeric = command.length() > 0;
    for (unsigned int i = 0; i < command.length(); i++) {
      if (!isDigit(command[i])) { numeric = false; break; }
    }
    if (numeric) {
      int value = command.toInt();
      if (value >= 0 && value <= 255) {
        pwmAktual = value;
        analogWrite(MOTOR_PWM, pwmAktual);
        digitalWrite(LED_MERAH, pwmAktual > 0 ? LOW : HIGH);
        digitalWrite(LED_HIJAU, pwmAktual > 0 ? HIGH : LOW);
        Serial.print("PWM diatur: "); Serial.println(pwmAktual);
      } else {
        Serial.println("PWM harus 0-255");
      }
    }
  }

  if (millis() - lastSensorRead >= sensorInterval) {
    lastSensorRead = millis();
    updateSensors();
  }
}
