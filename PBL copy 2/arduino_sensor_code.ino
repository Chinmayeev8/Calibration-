// Sensor Calibration Model - Arduino Integration
// ----------------------------------------------------
// This sketch runs on the Arduino to interface with the Sensor Calibration Studio.
// It supports configurable sampling rates, handshaking, multi-sensor setups,
// optional ambient temperature compensation, and source-level noise filtering.
// ----------------------------------------------------

// ================= CONFIGURATION =================
// 1. Swap/Configure your primary sensor pin and type label.
// Supported type labels in web app: 
// "TEMP" (Temperature), "PRESS" (Pressure), "LOAD" (Load Cell), "HUMID" (Humidity), 
// "PH" (pH), "GAS" (Gas), "IMU" (IMU Gyro), "VOLT" (Voltage)
const int SENSOR_PIN = A0;
const char* SENSOR_TYPE = "TEMP";

// 2. Enable or disable secondary ambient temperature compensation sensor.
// Set to 1 to compile DS18B20/thermistor/analog temp code; 0 to disable.
#define ENABLE_AMBIENT_TEMP 0
const int AMBIENT_PIN = A1; // Analog pin connected to secondary temp sensor
// =================================================

// Timing and rate variables
unsigned long lastSendTime = 0;
unsigned long sampleIntervalMs = 500; // Default: 2Hz (500ms interval)
bool isManualMode = false;

// Filter buffer for moving average
const int NUM_SAMPLES = 5;
int readings[NUM_SAMPLES];
int readIndex = 0;
long readingsSum = 0;
bool isBufferFull = false;

// Function declarations
float getSmoothedReading(int pin);
float readAmbientTemp();
void sendSensorData();
void handleSerialCommands();

void setup() {
  // Setup serial at 115200 baud
  Serial.begin(115200);

  // Initialize buffer readings to 0
  for (int i = 0; i < NUM_SAMPLES; i++) {
    readings[i] = 0;
  }

  // Send initial handshake identifier immediately on connection/reset
  Serial.println("READY:ARDUINO_UNO");
}

void loop() {
  // Process any incoming browser commands
  handleSerialCommands();

  // If not in manual mode, send data at the configured sample rate
  if (!isManualMode) {
    unsigned long currentTime = millis();
    if (currentTime - lastSendTime >= sampleIntervalMs) {
      lastSendTime = currentTime;
      sendSensorData();
    }
  }
}

// 5-sample moving-average filter for noise reduction
float getSmoothedReading(int pin) {
  // Handle startup buffer priming
  if (!isBufferFull) {
    readingsSum = 0;
    for (int i = 0; i < NUM_SAMPLES; i++) {
      readings[i] = analogRead(pin);
      readingsSum += readings[i];
      delay(2); // Short delay to let ADC stabilize between readings
    }
    isBufferFull = true;
    readIndex = 0;
  }

  // Update running average
  readingsSum -= readings[readIndex];
  readings[readIndex] = analogRead(pin);
  readingsSum += readings[readIndex];
  readIndex = (readIndex + 1) % NUM_SAMPLES;

  return (float)readingsSum / (float)NUM_SAMPLES;
}

// Reads and approximates ambient temperature from A1 pin
float readAmbientTemp() {
  int raw = analogRead(AMBIENT_PIN);
  // Simple linear scaling for demonstration (standard LM35 style: 10mV/°C)
  // 5V reference / 1024 ADC counts = 4.88mV per count. 
  // LM35 is 10mV/°C, so degrees C = raw * (5.0 / 1023.0) * 100.0
  float voltage = raw * (5.0 / 1023.0);
  float tempC = voltage * 100.0;
  
  // Bound check / sanity range
  if (tempC < -50.0 || tempC > 150.0) {
    tempC = 25.0; // Fallback to standard ambient room temperature
  }
  return tempC;
}

// Packages and sends current readings over Serial
void sendSensorData() {
  float rawValue = getSmoothedReading(SENSOR_PIN);

  #if ENABLE_AMBIENT_TEMP
    float ambientTemp = readAmbientTemp();
    // Protocol: "rawValue,ambientTemp\n"
    Serial.print(rawValue, 1);
    Serial.print(",");
    Serial.println(ambientTemp, 2);
  #else
    // Protocol: "rawValue\n"
    Serial.println(rawValue, 1);
  #endif
}

// Parses commands sent from the web app
void handleSerialCommands() {
  if (Serial.available() > 0) {
    String command = Serial.readStringUntil('\n');
    command.trim();

    if (command.startsWith("RATE:")) {
      String rateStr = command.substring(5);
      float rateHz = rateStr.toFloat();
      
      if (rateHz > 0.0) {
        sampleIntervalMs = (unsigned long)(1000.0 / rateHz);
        isManualMode = false;
        // Prime the filter buffer for clean data at the new sample rate
        isBufferFull = false;
      } else {
        // "RATE:0" or invalid rate switches to manual trigger mode
        isManualMode = true;
      }
    } 
    else if (command.equals("READ")) {
      // Manual trigger mode request
      sendSensorData();
    } 
    else if (command.equals("PING") || command.equals("CONNECT")) {
      // Connection handshake query
      Serial.println("READY:ARDUINO_UNO");
    }
  }
}
