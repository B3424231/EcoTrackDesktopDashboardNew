#include <Arduino.h>
#include <SPI.h>
#include <Wire.h>
#include <RadioLib.h>
#include <ArduinoJson.h>
#include "Adafruit_MCP9808.h"

// ---------------------------------------------------------
// Node Configuration
// ---------------------------------------------------------
const String NODE_ID = "node-1"; // CHANGE THIS FOR EACH SENDER

// Store the sleep interval in RTC memory so it survives deep sleep
RTC_DATA_ATTR int sleepTimeSeconds = 100; // Default 15 minutes = 900 seconds

// ---------------------------------------------------------
// Heltec Wireless Stick Lite (V3) - SX1262 Pin Definitions
// ---------------------------------------------------------
#define LORA_NSS   8
#define LORA_DIO1  14
#define LORA_NRST  12 
#define LORA_BUSY  13
#define LORA_MOSI  10
#define LORA_MISO  11
#define LORA_SCK   9
#define VEXT_PIN   36 

// ---------------------------------------------------------
// Hardware Sensor Pins 
// ---------------------------------------------------------
#define VOLTAGE_MONITOR_PIN 4  // MT3608 Voltage Divider
#define MPX_SIGNAL_PIN      5  // MPX Vout
#define SENSOR_SWITCH_PIN   6  // 2N2222 Transistor Base
#define I2C_SDA             21 // MCP9808 Data
#define I2C_SCL             22 // MCP9808 Clock

// ---------------------------------------------------------
// LoRa Configuration Settings
// ---------------------------------------------------------
#define LORA_FREQ  923.0  
#define LORA_BW    125.0  
#define LORA_SF    7      
#define LORA_CR    5      
#define LORA_SYNC  0x12   
#define LORA_PWR   14     

// Initialize Radio and Sensor Objects
SX1262 radio = new Module(LORA_NSS, LORA_DIO1, LORA_NRST, LORA_BUSY);
Adafruit_MCP9808 mcp = Adafruit_MCP9808();

// System Constants
const float vRef = 3.3;       
const float dividerFactor = 2.0; 

void setup() {
  Serial.begin(115200);
  Serial.println("\n--- Starting Measurement Cycle ---");
  
  // 1. Initialize Power Switch Pins
  pinMode(SENSOR_SWITCH_PIN, OUTPUT);
  digitalWrite(SENSOR_SWITCH_PIN, HIGH); // Turn ON MPX and Boost Converter

  // 2. Power up LoRa chip
  pinMode(VEXT_PIN, OUTPUT);
  digitalWrite(VEXT_PIN, LOW);
  delay(50); 

  // 3. Initialize I2C and MCP9808
  Wire.begin(I2C_SDA, I2C_SCL);
  if (!mcp.begin(0x18)) {
    Serial.println("Error: MCP9808 not found! Check wiring on pins 21 & 22.");
  } else {
    Serial.println("MCP9808 Initialized.");
    mcp.wake();
    mcp.setResolution(3); // Max resolution
  }

  // Give the MPX, Boost Converter, and MCP9808 time to stabilize
  delay(200);

  // 4. Read Data
  // -> MT3608 System Voltage
  int sysRaw = analogRead(VOLTAGE_MONITOR_PIN);
  float sysVoltage = (sysRaw * vRef / 4095.0) * dividerFactor;

  // -> Air Pressure Sensor (MPX)
  int mpxRaw = analogRead(MPX_SIGNAL_PIN);
  float mpxVoltage = (mpxRaw * vRef / 4095.0);
  
  // Convert MPX Voltage to pressure (kPa) based on MPX5010DP datasheet
  // Vout = Vs * (0.09 * P + 0.04). Assume Vs is exactly 5.0V from boost.
  float pressure_kpa = ((mpxVoltage / 5.0) - 0.04) / 0.09;
  if (pressure_kpa < 0) pressure_kpa = 0;

  // -> Temperature (MCP9808)
  float tempC = mcp.readTempC();

  // 5. Turn OFF Sensors to save power immediately after reading
  digitalWrite(SENSOR_SWITCH_PIN, LOW);
  mcp.shutdown_wake(1); 

  // 6. Initialize LoRa
  SPI.begin(LORA_SCK, LORA_MISO, LORA_MOSI, LORA_NSS);
  int state = radio.begin(LORA_FREQ, LORA_BW, LORA_SF, LORA_CR, LORA_SYNC, LORA_PWR);
  if (state == RADIOLIB_ERR_NONE) {
    
    // 7. Build JSON Payload
    StaticJsonDocument<256> doc;
    doc["id"] = NODE_ID;
    
    // Send standard keys for backend compatibility
    doc["battery"] = serialized(String(sysVoltage, 2));   
    doc["pressure"] = serialized(String(pressure_kpa, 2)); 
    doc["temp"] = serialized(String(tempC, 2)); 
    
    // Also send user's specific raw keys just in case
    doc["sys_v"] = serialized(String(sysVoltage, 2));   
    doc["press_v"] = serialized(String(mpxVoltage, 3)); 
    doc["temp_c"] = serialized(String(tempC, 2)); 
    
    String payload;
    serializeJson(doc, payload);

    // 8. Transmit the Data
    Serial.print("Transmitting: ");
    Serial.println(payload);
    
    state = radio.transmit(payload);

    if (state == RADIOLIB_ERR_NONE) {
      Serial.println("Transmission successful!");
      
      // --- Wait for downlink from Gateway (e.g. config updates) ---
      Serial.println("Waiting 3 seconds for config downlink...");
      String replyStr;
      
      // Use blocking receive with a 3-second timeout
      state = radio.receive(replyStr, 3000); 
      
      if (state == RADIOLIB_ERR_NONE) {
        Serial.print("Received downlink: ");
        Serial.println(replyStr);
        StaticJsonDocument<256> downDoc;
        if (!deserializeJson(downDoc, replyStr)) {
          // Check if it's meant for us or all
          String target = downDoc["target"] | "";
          if (target == NODE_ID || target == "all") {
            if (downDoc.containsKey("sleep_seconds")) {
              sleepTimeSeconds = downDoc["sleep_seconds"];
              Serial.print("Updated sleep time to: ");
              Serial.print(sleepTimeSeconds);
              Serial.println(" seconds");
            }
          }
        }
      } else if (state == RADIOLIB_ERR_RX_TIMEOUT) {
        Serial.println("No downlink received (timeout).");
      } else {
        Serial.print("Receive failed, code ");
        Serial.println(state);
      }
    } else {
      Serial.print("Transmission failed, code: ");
      Serial.println(state);
    }
  } else {
    Serial.println("LoRa Init failed!");
  }

  // --- 9. Go to Deep Sleep ---
  Serial.print("Going to sleep for ");
  Serial.print(sleepTimeSeconds);
  Serial.println(" seconds...");
  delay(100); // Allow serial to finish flushing
  esp_sleep_enable_timer_wakeup((uint64_t)sleepTimeSeconds * 1000000ULL);
  esp_deep_sleep_start();
}

void loop() {
  // Loop is never reached because the ESP32 goes to deep sleep at the end of setup()
}
