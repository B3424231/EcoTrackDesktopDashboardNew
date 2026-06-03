#include <Arduino.h>
#include <SPI.h>
#include <RadioLib.h>
#include <ArduinoJson.h>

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
#define VEXT_PIN   36 // Power control for LoRa chip

// ---------------------------------------------------------
// LoRa Configuration Settings
// ---------------------------------------------------------
#define LORA_FREQ  923.0  // AS923 standard for Asia (Using the 868-915 MHz module)
#define LORA_BW    125.0  // Bandwidth in kHz
#define LORA_SF    7      // Spreading Factor (7-12)
#define LORA_CR    5      // Coding Rate 4/5
#define LORA_SYNC  0x12   // Sync Word (0x12 for private network)
#define LORA_PWR   14     // Output power in dBm

// Initialize the SX1262 radio
SX1262 radio = new Module(LORA_NSS, LORA_DIO1, LORA_NRST, LORA_BUSY);

// State variables
bool receivedFlag = false;

// Interrupt Service Routine (ISR) for received packet
void setFlag(void) {
  receivedFlag = true;
}

void setup() {
  Serial.begin(115200);
  
  // Power up the LoRa chip (Vext)
  pinMode(VEXT_PIN, OUTPUT);
  digitalWrite(VEXT_PIN, LOW);
  delay(50); // Wait for power to stabilize

  // Set up custom SPI pins for the Heltec V3 board
  SPI.begin(LORA_SCK, LORA_MISO, LORA_MOSI, LORA_NSS);

  // Initialize SX1262 with custom settings
  int state = radio.begin(LORA_FREQ, LORA_BW, LORA_SF, LORA_CR, LORA_SYNC, LORA_PWR);
  if (state == RADIOLIB_ERR_NONE) {
    // Setup interrupt on DIO1 for incoming packets
    radio.setDio1Action(setFlag);
    
    // Start listening for packets
    state = radio.startReceive();
    if (state == RADIOLIB_ERR_NONE) {
      Serial.println("[System] Gateway successfully initialized.");
      Serial.println("[System] Listening for incoming LoRa packets...");
    } else {
      Serial.println("{\"error\":\"Failed to start receive mode\"}");
    }
  } else {
    Serial.print("{\"error\":\"LoRa Initialization failed, code ");
    Serial.print(state);
    Serial.println("\"}");
    while (true); // Halt if initialization fails
  }
}

void loop() {
  // Check if a packet was received
  if(receivedFlag) {
    receivedFlag = false; // Reset flag

    String str;
    int state = radio.readData(str); // Read received data as string

    if (state == RADIOLIB_ERR_NONE) {
      // Packet successfully received
      float rssi = radio.getRSSI();
      float snr = radio.getSNR();

      // Assuming the incoming packet `str` is JSON from the sensor node, e.g.:
      // {"id":"node-1","temp":24.5,"pressure":101.3,"battery":3.9}
      
      // We parse it and append the RSSI / Status to feed into the Python backend seamlessly.
      // Increased to 512 to ensure it can easily handle the new larger payload format
      StaticJsonDocument<512> doc;
      DeserializationError error = deserializeJson(doc, str);

      if (!error) {
        // Add gateway-level metrics
        doc["rssi"] = rssi;
        doc["snr"] = snr;
        doc["status"] = "online";
        
        // Print the merged JSON to Serial to be picked up by app.py
        serializeJson(doc, Serial);
        Serial.println();
      } else {
        // If the incoming data isn't JSON, we can format it as JSON ourselves
        // and just send it along with the raw payload
        StaticJsonDocument<512> rawDoc;
        rawDoc["id"] = "unknown";
        rawDoc["raw_payload"] = str;
        rawDoc["rssi"] = rssi;
        rawDoc["snr"] = snr;
        rawDoc["status"] = "online";
        serializeJson(rawDoc, Serial);
        Serial.println();
      }
    }

    // Start listening for the next packet
    radio.startReceive();
  }

  // --- Commands sent from Python Backend (app.py) ---
  if (Serial.available()) {
    String cmd = Serial.readStringUntil('\n');
    cmd.trim();
    if (cmd.startsWith("WAKE")) {
      // Handle backend "force-wake" command.
      // E.g., transmit a wakeup packet over LoRa
      String targetNode = cmd.substring(5); // e.g. "WAKE node-1" -> "node-1"
      
      // Stop receiving temporarily to transmit
      radio.standby();
      
      StaticJsonDocument<128> wakeDoc;
      wakeDoc["cmd"] = "WAKE";
      if(targetNode.length() > 0) {
        wakeDoc["target"] = targetNode;
      } else {
        wakeDoc["target"] = "all";
      }
      
      String payload;
      serializeJson(wakeDoc, payload);
      Serial.print("[System] Broadcasting WAKE to: ");
      Serial.println(targetNode);
      radio.transmit(payload);
      
      // Go back to listening
      Serial.println("[System] Resuming listening...");
      radio.startReceive();
    } else if (cmd.startsWith("SLEEP")) {
      // Handle backend "set sleep" command. Format: "SLEEP node-1 30"
      int firstSpace = cmd.indexOf(' ');
      int secondSpace = cmd.indexOf(' ', firstSpace + 1);
      
      if (firstSpace > 0 && secondSpace > 0) {
        String targetNode = cmd.substring(firstSpace + 1, secondSpace);
        int sleepSecs = cmd.substring(secondSpace + 1).toInt();
        
        radio.standby();
        StaticJsonDocument<128> sleepDoc;
        sleepDoc["cmd"] = "SLEEP";
        sleepDoc["target"] = targetNode;
        sleepDoc["sleep_seconds"] = sleepSecs;
        
        String payload;
        serializeJson(sleepDoc, payload);
        Serial.print("[System] Broadcasting SLEEP command to ");
        Serial.print(targetNode);
        Serial.print(" (");
        Serial.print(sleepSecs);
        Serial.println(" seconds)");
        radio.transmit(payload);
        
        Serial.println("[System] Resuming listening...");
        radio.startReceive();
      }
    }
  }
}
