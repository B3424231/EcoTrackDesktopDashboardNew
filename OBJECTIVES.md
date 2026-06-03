# EcoTrack System Objectives

## Project Overview
EcoTrack is a professional desktop application for **IoT Air Conditioning Device Monitoring and Analysis**. It provides real-time telemetry, diagnostics, and energy optimization for connected HVAC systems via LoRa wireless protocol.

**Technology Stack:**
- **Frontend:** Electron.js (Desktop Application)
- **Backend:** Python Flask REST API
- **Communication:** LoRa (via PySerial), MQTT support
- **Data Visualization:** Plotly Charts
- **Data Processing:** Pandas, NumPy

---

## Primary Objectives

### 1. **Real-Time Sensor Monitoring & Telemetry**
- **Goal:** Continuously monitor IoT sensor data from connected air conditioning units
- **Key Metrics:**
  - Temperature readings (°C)
  - Atmospheric pressure (kPa)
  - Battery voltage (V)
  - Signal strength (RSSI in dBm)
  - Live packet reception status
- **Target:** Display live data with minimal latency (<3 seconds)
- **Features:**
  - Live Telemetry dashboard
  - Historical timestamp tracking
  - Connection status indicator
  - Packet count statistics

### 2. **Energy Optimization & Power Savings Analysis**
- **Goal:** Reduce power consumption through intelligent hibernation scheduling
- **Target Efficiency:** 360 mAh/day power savings
- **Key Features:**
  - Sleep/wake countdown timer
  - Daily hibernation schedule configuration
  - Force wake control capability
  - mAh saved calculator
  - Hibernation effect analysis
- **Deliverables:**
  - Power Savings dashboard with consumption metrics
  - Hibernation recommendation engine
  - Daily energy efficiency scoring

### 3. **System Health Diagnostics & Monitoring**
- **Goal:** Detect, diagnose, and log system faults and anomalies
- **Diagnostic Functions:**
  - Temperature anomaly detection
  - Pressure spike warnings
  - Signal strength (RSSI) drop detection
  - System efficiency scoring
  - AC dial position estimation
- **Alert Severity Levels:**
  - Warning-level alerts
  - Critical-level alerts with immediate notification
- **Features:**
  - Automated fault detection
  - Historical fault log maintenance
  - Smart Diagnostics dashboard

### 4. **Historical Data Analytics & Reporting**
- **Goal:** Provide actionable insights through historical data analysis
- **Time Windows:**
  - 24-hour trend analysis
  - Statistical summaries
  - Peak/min value tracking
- **Export Capabilities:**
  - CSV export functionality
  - Raw data download
  - Report generation
- **Visualization:**
  - Time-series charts (Plotly)
  - Trend graphs
  - Statistical distributions

### 5. **Hardware Management & Connectivity**
- **Goal:** Manage physical device connections and serial communication
- **Features:**
  - Serial port detection and selection
  - Auto-reconnect functionality
  - Connection status monitoring
  - Hardware status dashboard
- **Supported Protocols:**
  - LoRa (via PySerial)
  - MQTT
  - WebSocket
  - ZMQ (optional)
- **Target:** Support multiple simultaneous device connections

### 6. **Intelligent Scheduling & Automation**
- **Goal:** Automate device sleep/wake cycles based on configurable schedules
- **Eco-Scheduler Features:**
  - Daily hibernation window setup
  - Countdown timer for sleep mode
  - Force wake controls
  - Configurable backup awakening
- **Logic:**
  - Time-based scheduling
  - Power consumption awareness
  - User-defined automation rules

### 7. **Real-Time Event Logging & Debugging**
- **Goal:** Maintain comprehensive audit trail of all system events
- **Message Log Features:**
  - Real-time LoRa message console display
  - Error tracking and categorization
  - Live event stream monitoring
  - Timestamp and metadata recording
- **Use Cases:**
  - Troubleshooting connection issues
  - Performance debugging
  - System behavior analysis
  - Compliance documentation

### 8. **Professional User Interface & Experience**
- **Goal:** Provide intuitive, responsive desktop application interface
- **UI Features:**
  - Multi-page navigation system
  - Dark theme (Slate/Cyan color scheme)
  - Responsive grid layouts
  - Icon-based quick access
  - Sidebar navigation template
  - Hover interactions and visual feedback
- **Accessibility:**
  - Clear visual hierarchy
  - Consistent design language (Tailwind CSS)
  - Real-time status indicators

---

## Secondary Objectives

### 9. **Backend Service Architecture**
- **Goal:** Provide robust, scalable REST API
- **Core Endpoints:**
  - Health check monitoring
  - Data retrieval (latest readings)
  - Historical data access
  - Configuration management
  - Fault log retrieval
- **Features:**
  - CORS support (cross-origin requests)
  - RESTful design principles
  - JSON response formatting
  - Error handling and status codes
  - Threading-based data collection

### 10. **Data Persistence & Buffering**
- **Goal:** Maintain consistent data availability
- **Circular Buffer System:**
  - 24-hour rolling window (1-hour intervals)
  - Temperature history
  - Pressure history
  - Timestamp tracking
  - Fault log with size limits (max 10 entries)
- **Features:**
  - Automatic data aging
  - Memory-efficient storage
  - Fast historical retrieval

### 11. **Desktop Application Distribution**
- **Goal:** Enable easy installation and updates
- **Build & Deployment:**
  - NSIS installer generation
  - Portable executable creation
  - Cross-platform compatibility consideration
- **Package Management:**
  - Electron-builder integration
  - Auto-update capability
  - Version tracking

### 12. **Development Experience & Documentation**
- **Goal:** Enable rapid development and maintenance
- **Documentation:**
  - API reference guide
  - Installation instructions
  - Configuration guide (.env)
  - Development workflow (npm run dev)
  - Project structure documentation
- **Developer Tools:**
  - Concurrent frontend/backend execution
  - Hot reload support
  - Python virtual environment setup

---

## Key Performance Targets

| Metric | Target | Priority |
|--------|--------|----------|
| Sensor update frequency | < 3 seconds | High |
| Daily power savings | 360 mAh | High |
| Fault detection accuracy | 95%+ | High |
| UI response time | < 100ms | Medium |
| Data retention | 24 hours | Medium |
| Connection uptime | > 99% | Medium |
| CSV export time | < 5 seconds | Low |

---

## Risk Mitigation

### Technical Risks
- **Serial Communication Failures:** Auto-reconnect mechanism, fallback simulation mode
- **Data Loss:** Circular buffer with redundancy, local caching
- **API Crashes:** Health check endpoints, graceful error handling

### Operational Risks
- **User Misuse:** Clear UI instructions, input validation
- **Performance Degradation:** Memory management (buffer size limits), thread optimization

---

## Success Criteria

✅ **System is considered successful when:**
1. Real-time sensor data displays with <3 second latency
2. 360 mAh/day power savings consistently achieved through hibernation
3. 95%+ accuracy in fault detection and alerting
4. All 7+ feature pages (Telemetry, Scheduler, Diagnostics, Analytics, Power, Hardware, Logs) are fully functional
5. CSV data export works without errors
6. Auto-reconnect recovers from connection drops within 30 seconds
7. Application builds and runs on Windows platform without external dependencies
8. User can complete full setup in <10 minutes with provided documentation

---

## Future Enhancement Opportunities

- Multi-device management dashboard
- Cloud data synchronization
- Mobile companion app
- Machine learning-based predictive analytics
- Automated firmware updates
- Multi-language support
- Dark/Light theme toggle
- Advanced alerting (SMS, Email, Webhook)
- Performance benchmarking tools

---

# System Flow Analysis (Deep Dive)

This section describes how EcoTrack works end to end, from device telemetry to UI workflows, based on the current implementation.

## Architecture Overview

EcoTrack is a desktop Electron app that hosts multiple HTML/JS pages. A local Python Flask backend handles serial input, telemetry buffering, diagnostics, and SSE streaming. PocketBase is used as the local data store for telemetry history, rooms, rules, and notifications.

High-level components:
- Electron main process starts the window and loads the UI.
- Preload exposes a minimal IPC bridge to the renderer.
- Frontend pages use fetch calls to the Flask API and PocketBase SDK.
- Backend ingests serial data, parses packets, and broadcasts via SSE.
- PocketBase persists telemetry and app data.

## Runtime Components

### Electron Main Process
- Entry: `src/main.js`
- Creates a BrowserWindow and loads `public/login.html`.
- Disables the menu bar for a kiosk-style experience.

### Preload Bridge
- Entry: `src/preload.js`
- Exposes `electron.invoke`, `electron.send`, and `electron.on` via `contextBridge` for IPC if needed.

### Frontend Pages (Renderer)
- Login: `public/login.html` + `public/js/login.js`
- Analytics: `public/analytics.html` + `public/js/analytics.js`
- Telemetry: `public/telemetry.html` + `public/js/telemetry-new.js`
- Scheduler: `public/scheduler.html` + `public/js/scheduler.js`
- Rules: `public/rules.html` + `public/js/rules.js`
- Logs: `public/logs.html` + `public/js/logs.js`
- Notifications: `public/Notification.html` + `public/js/notifications.js`

Shared utilities:
- API helpers and UI state: `public/js/shared.js`
- Sidebar injection and behavior: `public/js/sidebar-loader.js`, `public/js/sidebar.js`
- Global notification badge: `public/js/global-notifications.js`
- SVG icon library: `public/js/icons.js`

## Backend Data Pipeline

### Serial Ingestion and Parsing
- Serial reader thread opens the selected COM port and reads lines.
- `_parse_line` supports JSON, CSV, and key=value formats.
- Each packet is enriched with a server timestamp.

### In-Memory State
- `DataBuffer` maintains a 24-hour rolling window (temps, pressures, timestamps).
- Tracks connection status, last packet, and packet counters.

### Persistence
- `push_to_pocketbase_async` writes telemetry packets to PocketBase.
- This write is fire-and-forget and does not block streaming.

### Streaming
- `/api/stream` publishes packets to all connected SSE clients.
- Each frontend subscriber receives updates in near real time.

## Backend API Map

### Health and Status
- `GET /api/health` health check, serial status, environment
- `GET /api/serial-status` current serial connection state

### Telemetry and Streaming
- `GET /api/telemetry` latest packet (memory or PocketBase fallback)
- `GET /api/stream` SSE stream for real-time packets
- `POST /api/ingest` manual packet ingestion (non-serial sources)

### Serial Port Management
- `GET /api/serial-ports` list available ports
- `POST /api/serial-connect` open port and start reader
- `POST /api/serial-disconnect` close port

### Analytics and Diagnostics
- `GET /api/historical` 24-hour data from PocketBase or memory
- `GET /api/diagnostics` alert list based on thresholds
- `GET /api/efficiency` efficiency score vs optimal temperature
- `GET /api/ac-estimate` inferred AC dial position
- `GET /api/power-stats` sleep vs active draw calculations

### Control and Scheduling
- `POST /api/set-sleep` queue downlink sleep interval for a node
- `POST /api/force-wake` send wake command to all or a specific node

### Configuration and Export
- `GET /api/config` current system thresholds and settings
- `PUT /api/config` update settings in memory
- `GET /api/export/csv` export telemetry data as CSV

## Storage Model

PocketBase collections used in the UI:
- `telemetry`: sensor records (node_id, temperature, pressure, rssi, battery, status)
- `rooms`: room metadata and assigned nodes
- `rules`: alerting rules, room and node mapping
- `notifications`: scheduled messages for rooms

Browser storage:
- `localStorage`: sidebar collapsed state, optional rule storage fallbacks
- `sessionStorage`: triggered notification badge counter

## Frontend Flow Details

### Login Flow
1. User submits credentials on `login.html`.
2. Client-side check compares to `admin/admin123`.
3. On success, redirects to `analytics.html`.

Note: this is a mock login; no backend authentication is enforced.

### Telemetry (Live Nodes) Flow
1. User scans ports via `GET /api/serial-ports`.
2. Connects to a port via `POST /api/serial-connect`.
3. Client opens SSE stream at `/api/stream`.
4. Incoming packets update live node cards and the available node list.
5. Users drag nodes into rooms; room data persists to PocketBase.
6. Live updates refresh any placed node cards by matching node id.

### Scheduler Flow
1. Loads rooms from PocketBase and displays node list per room.
2. User configures wake, sleep, and interval values per node.
3. UI validates interval collisions inside a room.
4. Scheduler saves updated nodes to PocketBase.
5. Backend command queued via `POST /api/set-sleep`.

### Analytics Flow
1. Fetches historical data from `/api/historical` for charts.
2. Pulls recent telemetry list from PocketBase to build multi-node stats.
3. Calculates efficiency and ranks nodes.
4. Exports telemetry via `GET /api/export/csv`.

### Rules Flow
1. Rooms and nodes are loaded from PocketBase.
2. Rules are created or updated in PocketBase.
3. UI generates local notifications for rule events.
4. Rules can be enabled/disabled in the UI.

Note: rule evaluation is currently UI-driven; there is no backend rule engine.

### Notifications Flow
1. Loads rooms and scheduled notifications from PocketBase.
2. User creates a scheduled message (time and date).
3. A timer checks trigger times and raises a global notification.
4. Notification badge count is stored in sessionStorage.

### Logs Flow
1. Loads telemetry data from PocketBase.
2. Filters data by daily, monthly, or yearly ranges.
3. Supports node-level filtering via room-node mapping.
4. CSV export generates a file from the filtered view.

## Key System Flows

### Real-Time Telemetry
Device -> Serial -> `_parse_line` -> In-memory state -> PocketBase -> SSE -> Telemetry UI

### Sleep Scheduling
Scheduler UI -> PocketBase update -> `POST /api/set-sleep` -> Downlink queue -> Serial write on next node heartbeat

### Diagnostics and Alerts
Latest packet -> backend thresholds -> `/api/diagnostics` -> UI alert display

### Reporting and Export
Historical data -> charts and ranking -> `GET /api/export/csv` -> file download

## Implementation Notes and Constraints

- Serial features require `pyserial`; backend reports if it is missing.
- PocketBase is optional; backend falls back to in-memory history.
- Login is mock-only and does not secure backend routes.
- Some UI features use local storage or in-memory fallbacks when PocketBase is offline.

## Source References

- Backend core: `backend/app.py`
- Electron entry: `src/main.js`, `src/preload.js`
- Shared utilities: `public/js/shared.js`
- Telemetry UI: `public/js/telemetry-new.js`
- Analytics UI: `public/js/analytics.js`
- Scheduler UI: `public/js/scheduler.js`
- Rules UI: `public/js/rules.js`
- Notifications UI: `public/js/notifications.js`
- Logs UI: `public/js/logs.js`
