# EcoTrack System Architecture & Data Flow

This document outlines how the different components of the EcoTrack IoT system communicate with each other, from the physical hardware sensors all the way to the frontend GUI dashboard.

## 1. The Sender Node (ESP32 SX1262 LoRa)
The **Sender Node** acts as the remote edge device. Its primary job is to wake up, collect environmental data, transmit it over long distances, and go back to sleep to preserve the 18650 battery.

### Hardware & Power Management
To maximize battery life, the ESP32 doesn't keep the sensors running constantly. It uses a **2N2222 Transistor** acting as an electronic switch to power on the **MPX5010DP Pressure Sensor** and **Boost Converter** only when needed.

```cpp
// 1. Power on sensors using the 2N2222 Transistor
pinMode(SENSOR_SWITCH_PIN, OUTPUT);
digitalWrite(SENSOR_SWITCH_PIN, HIGH);
delay(200); // Give the Boost Converter and sensors time to stabilize
```

### Data Collection & Transmission
The node reads the battery voltage via an analog pin (Voltage Divider), reads the air pressure via an analog pin, and reads the temperature via I2C (`MCP9808`). It then packages this data into a lightweight JSON payload and blasts it over the air using LoRa.

```cpp
// 2. Build JSON Payload
StaticJsonDocument<256> doc;
doc["id"] = "node-1";
doc["battery"] = serialized(String(sysVoltage, 2));   
doc["pressure"] = serialized(String(pressure_kpa, 2)); 
doc["temp"] = serialized(String(tempC, 2)); 

String payload;
serializeJson(doc, payload);

// 3. Transmit over LoRa (868-915 MHz)
radio.transmit(payload);
```

### Deep Sleep & Downlinks
After transmitting, the node briefly listens for a "Downlink" from the Gateway (in case the user changed the sleep duration in the GUI). Then, it enters Deep Sleep.

```cpp
// 4. Enter Deep Sleep
esp_sleep_enable_timer_wakeup((uint64_t)sleepTimeSeconds * 1000000ULL);
esp_deep_sleep_start();
```

---

## 2. The IoT Gateway (ESP32 SX1262 LoRa)
The **Gateway** is an ESP32 plugged directly into your server (e.g., a Raspberry Pi or PC) via a USB cable. It acts as a bridge between the wireless LoRa network and your wired Backend.

### Receiving Data & Appending Metrics
The gateway constantly listens for LoRa packets using a hardware interrupt. When it receives the JSON packet from a Sender Node, it calculates the **Signal Strength (RSSI)** and **Signal-to-Noise Ratio (SNR)** of that specific transmission. 

It appends these network metrics to the JSON and prints it to the Serial (USB) port.

```cpp
// 1. Receive incoming LoRa payload
String str;
int state = radio.readData(str); 

// 2. Append Gateway-level metrics
StaticJsonDocument<512> doc;
deserializeJson(doc, str);

doc["rssi"] = radio.getRSSI(); // Measure Signal Strength
doc["snr"] = radio.getSNR();
doc["status"] = "online";

// 3. Forward to the PC Backend via USB Serial
serializeJson(doc, Serial);
Serial.println();
```

### Sending Commands Back (Uplink/Downlink)
The gateway also listens to the USB port for commands from the Python backend. If the Python backend sends a string like `SLEEP node-1 30`, the Gateway broadcasts a LoRa packet instructing `node-1` to update its sleep cycle to 30 seconds.

---

## 3. The Backend Data Pipeline (Python + PocketBase)
On your PC/Server, a Python script (`app.py`) is constantly listening to the USB port (`COM` or `/dev/ttyUSB0`) using the `pyserial` library.

### Serial Ingestion
When the Python script reads the JSON string printed by the Gateway, it parses it and immediately inserts it into the **PocketBase Database** (an embedded SQLite database).

```python
# Pseudo-code of the Python Backend
line = serial_port.readline().decode().strip()
data = json.loads(line)

# Insert the incoming telemetry directly into PocketBase
pocketbase.collection('telemetry').create({
    "node_id": data["id"],
    "temperature": data["temp"],
    "pressure": data["pressure"],
    "battery": data["battery"],
    "rssi": data["rssi"]
})
```
PocketBase provides an instant REST API and WebSocket connection for this data.

---

## 4. The GUI (Web Dashboard)
The Frontend (HTML/JS) is completely decoupled from the hardware. It communicates purely with the PocketBase database via HTTP/WebSockets.

### Real-Time Analytics
When you open `analytics.html`, the Javascript (`analytics.js`) queries the database for the historical telemetry records and draws the charts. 

```javascript
// Fetch historical data from PocketBase
const result = await pb.collection('telemetry').getList(1, 1000, { sort: '-created' });

// Plot the Battery Degradation or Signal Reliability using the data
const dataMap = {};
result.items.forEach(t => {
  const ms = new Date(t.created).getTime();
  dataMap[ms] = t.rssi; // Map the Signal Strength (RSSI) from the Gateway
});
```

Because the **Gateway** appended the `rssi` (Signal Strength) before sending it to the backend, the GUI can easily plot the **Network Reliability (RSSI Trend)** chart. And because the **Sender Node** sent the `battery` voltage, the GUI can plot the **Battery Degradation Predictor**.

## Summary of the Flow
1. **Physical World:** Temp/Pressure changes.
2. **Sender Node:** Wakes up -> Powers sensors via 2N2222 -> Reads Data -> Transmits JSON over LoRa -> Sleeps.
3. **Gateway Node:** Receives LoRa JSON -> Measures RSSI -> Appends to JSON -> Prints to USB Serial.
4. **Python Backend:** Reads USB Serial line -> Inserts JSON into PocketBase SQLite Database.
5. **Web GUI:** Javascript queries PocketBase -> Calculates analytics -> Renders Chart.js visuals.
