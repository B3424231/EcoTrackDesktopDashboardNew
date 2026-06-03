// ===================================================================
// ECOTRACK DATA SCHEMAS & MOCK DATA LAYER
// Phase 2: Strict schemas + realistic, relational mock data
// ===================================================================

/**
 * @typedef {Object} TelemetryPacket
 * @property {string} id - PocketBase record ID
 * @property {string} node_id - AC Sensor IDentifier (e.g., "node-1")
 * @property {number} temperature - Temperature in °C
 * @property {number} pressure - Atmospheric pressure in kPa
 * @property {number} rssi - Signal strength in dBm (negative)
 * @property {number} battery - Battery voltage in V
 * @property {string} status - "online" | "offline"
 * @property {string} created - ISO timestamp
 */

/**
 * @typedef {Object} NodeData
 * @property {string} id - AC Sensor IDentifier
 * @property {string} name - Human-readable label
 * @property {string} room_id - The ID of the room this node belongs to
 * @property {number} temp - Current temperature in °C
 * @property {number} pressure - Current pressure in kPa
 * @property {number} rssi - Signal strength in dBm
 * @property {number} battery - Battery voltage in V
 * @property {string} status - "online" | "offline"
 * @property {string} [wakeTime] - Schedule: HH:MM
 * @property {string} [sleepTime] - Schedule: HH:MM
 * @property {number} [intervalVal] - Transmission interval value
 * @property {string} [intervalUnit] - "Seconds" | "Minutes" | "Hours"
 */

/**
 * @typedef {Object} RoomData
 * @property {string} id - PocketBase record ID
 * @property {string} name - Room name
 * @property {number} node_limit - Maximum number of nodes
 * @property {string} created - ISO timestamp
 */

/**
 * @typedef {Object} RuleData
 * @property {number|string} id - Local rule ID
 * @property {string} [pbId] - PocketBase record ID
 * @property {"temperature"|"battery"} type - Rule type
 * @property {"above"|"below"|"equals"} condition - Evaluation condition
 * @property {number} value - Threshold value
 * @property {string} unit - "°C" | "°F" | "%"
 * @property {boolean} enabled - Active flag
 * @property {string} message - Alert message
 * @property {string} [room] - Room ID (temperature rules)
 * @property {string} [roomName] - Denormalized room name
 * @property {string[]} [nodes] - Target AC Sensor IDs (temperature rules)
 * @property {string[]} [nodeNames] - Denormalized AC Sensor Names
 * @property {string} [node] - Single AC Sensor ID (battery rules)
 * @property {string} [nodeName] - Denormalized AC Sensor Name
 * @property {number} [duration] - Duration in minutes (temperature rules)
 * @property {string|null} [startDate] - Optional YYYY-MM-DD
 * @property {string|null} [startTime] - Optional HH:MM
 * @property {string|null} [endDate] - Optional YYYY-MM-DD
 * @property {string|null} [endTime] - Optional HH:MM
 */

/**
 * @typedef {Object} NotificationData
 * @property {string} [pbId] - PocketBase record ID
 * @property {number|string} id - Local internal ID
 * @property {number} [id_internal] - Timestamp-based internal ID
 * @property {string} time - HH:MM format
 * @property {string} date - YYYY-MM-DD format
 * @property {string} content - Message body
 * @property {string} room - Room ID or name
 * @property {boolean} triggered - Whether notification has fired
 */

/**
 * @typedef {Object} SystemConfig
 * @property {{eco: number, cool: number, cold: number}} ac_thresholds
 * @property {number} optimal_temp
 * @property {{sleep_hours: number, active_draw_ma: number, sleep_draw_ma: number}} power_settings
 * @property {{temp_critical: number, temp_warning: number, voltage_critical: number, voltage_warning: number, rssi_poor: number}} diagnostics_thresholds
 */

/**
 * @typedef {Object} DiagnosticAlert
 * @property {string} type - Alert type identifier
 * @property {string} message - Human-readable description
 * @property {"critical"|"warning"} severity - Severity level
 */

/**
 * @typedef {Object} SerialPortInfo
 * @property {string} port - Port name (e.g., "COM3")
 * @property {string} description - Device description
 * @property {string} hwid - Hardware ID
 * @property {number|null} vid - Vendor ID
 * @property {number|null} pid - Product ID
 * @property {string|null} manufacturer - Device manufacturer
 * @property {string|null} serial_number - Serial number
 * @property {string|null} location - USB location
 * @property {string|null} interface - Interface description
 */

// ===================================================================
// MOCK DATA GENERATION
// ===================================================================

const MockDataGenerator = (() => {
  // ---- Helpers ----
  const _now = new Date();
  const _today = _now.toISOString().split('T')[0]; // YYYY-MM-DD

  function _isoOffset(hoursAgo) {
    return new Date(_now.getTime() - hoursAgo * 3600 * 1000).toISOString();
  }

  function _roundTo(value, decimals = 1) {
    const f = Math.pow(10, decimals);
    return Math.round(value * f) / f;
  }

  function _randomBetween(min, max, decimals = 1) {
    return _roundTo(min + Math.random() * (max - min), decimals);
  }

  function _generateId() {
    return Math.random().toString(36).substring(2, 17);
  }

  // ---- Room IDs (stable for relational integrity) ----
  const ROOM_IDS = {
    serverRoom: 'rm_svr_' + _generateId(),
    officeMain: 'rm_ofc_' + _generateId(),
    labA: 'rm_lab_' + _generateId(),
    emptyRoom: 'rm_emp_' + _generateId(),
  };

  // ---- Node Definitions ----
  const NODE_DEFS = [
    { id: 'node-1', name: 'AC-SRV-01', room: 'serverRoom' },
    { id: 'node-2', name: 'AC-SRV-02', room: 'serverRoom' },
    { id: 'node-3', name: 'AC-OFC-01', room: 'officeMain' },
    { id: 'node-4', name: 'AC-OFC-02', room: 'officeMain' },
    { id: 'node-5', name: 'AC-OFC-03', room: 'officeMain' },
    { id: 'node-6', name: 'AC-LAB-01', room: 'labA' },
    { id: 'node-7', name: 'AC-OFFLINE', room: null },       // edge: unassigned, offline
    { id: 'node-8', name: 'AC-LOWBAT',  room: 'labA' },    // edge: critically low battery
  ];

  // ---- Serial Ports (simulated) ----
  function generateSerialPorts() {
    return [
      {
        port: 'COM3',
        description: 'Silicon Labs CP210x USB to UART Bridge',
        hwid: 'USB VID:PID=10C4:EA60 SER=ABC123 LOCATION=1-1.3',
        vid: 0x10C4,
        pid: 0xEA60,
        manufacturer: 'Silicon Labs',
        serial_number: 'ABC123',
        location: '1-1.3',
        interface: null
      },
      {
        port: 'COM7',
        description: 'FTDI FT232R USB UART',
        hwid: 'USB VID:PID=0403:6001 SER=FT9X24 LOCATION=1-2',
        vid: 0x0403,
        pid: 0x6001,
        manufacturer: 'FTDI',
        serial_number: 'FT9X24',
        location: '1-2',
        interface: null
      },
      {
        port: 'COM12',
        description: 'Arduino Mega 2560 (COM12)',
        hwid: 'USB VID:PID=2341:0042 SER=95736303031351D0B170 LOCATION=1-4',
        vid: 0x2341,
        pid: 0x0042,
        manufacturer: 'Arduino (www.arduino.cc)',
        serial_number: '95736303031351D0B170',
        location: '1-4',
        interface: null
      }
    ];
  }

  // ---- Node Mock Data (with edge cases) ----
  function generateNodes() {
    const nodeStates = {
      'node-1': { temp: 22.4,  pressure: 0.85, rssi: -55, battery: 4.1,  status: 'online' },
      'node-2': { temp: 23.8,  pressure: 0.90, rssi: -62, battery: 3.9,  status: 'online' },
      'node-3': { temp: 24.5,  pressure: 0.75, rssi: -48, battery: 4.0,  status: 'online' },
      'node-4': { temp: 26.7,  pressure: 0.02, rssi: -71, battery: 3.7,  status: 'online' },
      'node-5': { temp: 28.9,  pressure: 0.05, rssi: -58, battery: 3.8,  status: 'online' },  // edge: high temp (warning threshold)
      'node-6': { temp: 21.2,  pressure: 0.88, rssi: -45, battery: 4.2,  status: 'online' },
      'node-7': { temp: 0,     pressure: 0,     rssi: -99, battery: 3.5,  status: 'offline' }, // edge: offline node
      'node-8': { temp: 25.1,  pressure: 0.04, rssi: -88, battery: 3.1,  status: 'online' },  // edge: low battery + weak signal
    };

    return NODE_DEFS.map(def => ({
      id: def.id,
      name: def.name,
      ...nodeStates[def.id],
      wakeTime: '06:00',
      sleepTime: '22:00',
      intervalVal: def.id === 'node-2' ? 15 : def.id === 'node-4' ? 30 : 15,
      intervalUnit: def.id === 'node-4' ? 'Seconds' : 'Minutes',
    }));
  }

  // ---- Room Mock Data (including empty room edge case) ----
  function generateRooms() {
    const allNodes = generateNodes();
    const getNodesForRoom = (roomKey) =>
      allNodes.filter(n => {
        const def = NODE_DEFS.find(d => d.id === n.id);
        return def && def.room === roomKey;
      });

    return [
      {
        id: ROOM_IDS.serverRoom,
        name: 'Server Room A',
        nodeLimit: 4,
        nodes: getNodesForRoom('serverRoom'),
        created: _isoOffset(72),
      },
      {
        id: ROOM_IDS.officeMain,
        name: 'Main Office Floor',
        nodeLimit: 6,
        nodes: getNodesForRoom('officeMain'),
        created: _isoOffset(48),
      },
      {
        id: ROOM_IDS.labA,
        name: 'Research Lab A',
        nodeLimit: 3,
        nodes: getNodesForRoom('labA'),
        created: _isoOffset(24),
      },
      {
        // Edge case: empty room with no nodes
        id: ROOM_IDS.emptyRoom,
        name: 'Storage Closet B2',
        nodeLimit: 2,
        nodes: [],
        created: _isoOffset(1),
      },
    ];
  }

  // ---- Telemetry History (24-hour timeline per node, ~1 record/hour) ----
  function generateTelemetryHistory() {
    const records = [];
    const onlineNodes = NODE_DEFS.filter(d => d.room !== null);

    onlineNodes.forEach(def => {
      const baseTemp = {
        'node-1': 22, 'node-2': 23, 'node-3': 24,
        'node-4': 26, 'node-5': 28, 'node-6': 21,
        'node-8': 25,
      }[def.id] || 24;

      const basePressure = 0.5;

      for (let h = 23; h >= 0; h--) {
        // Simulate realistic fluctuation
        const tempJitter = _randomBetween(-1.5, 1.5);
        const pressureJitter = _randomBetween(-0.4, 0.4);
        const rssiJitter = Math.round(_randomBetween(-5, 5, 0));
        const batteryDrain = h * 0.005; // gradual drain over 24h

        records.push({
          id: _generateId(),
          node_id: def.id,
          temperature: _roundTo(baseTemp + tempJitter),
          pressure: _roundTo(basePressure + pressureJitter),
          rssi: Math.round(-55 + rssiJitter + (def.id === 'node-8' ? -30 : 0)),
          battery: _roundTo(4.1 - batteryDrain + (def.id === 'node-8' ? -0.8 : 0)),
          status: 'online',
          created: _isoOffset(h),
        });
      }
    });

    // Edge case: offline node — stale telemetry from 6 hours ago only
    records.push({
      id: _generateId(),
      node_id: 'node-7',
      temperature: 24.3,
      pressure: 0.82,
      rssi: -92,
      battery: 3.5,
      status: 'offline',
      created: _isoOffset(6),
    });

    // Edge case: node-8 LATEST record has critically low battery
    records.push({
      id: _generateId(),
      node_id: 'node-8',
      temperature: 25.1,
      pressure: 0.85,
      rssi: -88,
      battery: 3.1,
      status: 'online',
      created: new Date(_now.getTime() + 2000).toISOString(),  // 2s after now — guaranteed latest
    });

    // Edge case: anomalous spike (temperature critical) — LATEST for node-5
    records.push({
      id: _generateId(),
      node_id: 'node-5',
      temperature: 36.2,       // above critical threshold (35°C)
      pressure: 100.8,
      rssi: -58,
      battery: 3.8,
      status: 'online',
      created: new Date(_now.getTime() + 1000).toISOString(),  // 1s after now — guaranteed latest
    });

    // Sort chronologically
    records.sort((a, b) => new Date(a.created) - new Date(b.created));
    return records;
  }

  // ---- Rules (happy path + edge cases) ----
  function generateRules() {
    return [
      // Happy path: temperature above threshold for server room
      {
        id: 1716600001,
        pbId: 'rl_' + _generateId(),
        type: 'temperature',
        condition: 'above',
        value: 27,
        unit: '°C',
        enabled: true,
        message: 'Server Room temperature exceeds 27°C! Check cooling system.',
        room: ROOM_IDS.serverRoom,
        roomName: 'Server Room A',
        nodes: ['node-1', 'node-2'],
        nodeNames: ['AC-SRV-01', 'AC-SRV-02'],
        duration: 5,
        startDate: null,
        startTime: null,
        endDate: null,
        endTime: null,
      },
      // Happy path: temperature below threshold for office
      {
        id: 1716600002,
        pbId: 'rl_' + _generateId(),
        type: 'temperature',
        condition: 'below',
        value: 20,
        unit: '°C',
        enabled: true,
        message: 'Office floor too cold — AC may be overcooling.',
        room: ROOM_IDS.officeMain,
        roomName: 'Main Office Floor',
        nodes: ['node-3', 'node-4', 'node-5'],
        nodeNames: ['AC-OFC-01', 'AC-OFC-02', 'AC-OFC-03'],
        duration: 10,
        startDate: null,
        startTime: null,
        endDate: null,
        endTime: null,
      },
      // Battery rule: low battery warning
      {
        id: 1716600003,
        pbId: 'rl_' + _generateId(),
        type: 'battery',
        condition: 'below',
        value: 3.3,
        unit: '%',
        enabled: true,
        message: 'Critical: AC-LOWBAT battery below 3.3V — replace immediately.',
        node: 'node-8',
        nodeName: 'AC-LOWBAT',
        roomName: 'Research Lab A',
        startDate: null,
        startTime: null,
        endDate: null,
        endTime: null,
      },
      // Edge case: disabled rule (should be ignored by evaluator)
      {
        id: 1716600004,
        pbId: 'rl_' + _generateId(),
        type: 'temperature',
        condition: 'above',
        value: 30,
        unit: '°C',
        enabled: false,
        message: 'Lab A overheat warning (disabled for maintenance).',
        room: ROOM_IDS.labA,
        roomName: 'Research Lab A',
        nodes: ['node-6'],
        nodeNames: ['AC-LAB-01'],
        duration: 5,
        startDate: null,
        startTime: null,
        endDate: null,
        endTime: null,
      },
      // Edge case: Fahrenheit unit rule (tests unit conversion)
      {
        id: 1716600005,
        pbId: 'rl_' + _generateId(),
        type: 'temperature',
        condition: 'above',
        value: 82.4,  // = 28°C in Fahrenheit
        unit: '°F',
        enabled: true,
        message: 'Office temperature exceeds 82.4°F (28°C equivalent).',
        room: ROOM_IDS.officeMain,
        roomName: 'Main Office Floor',
        nodes: ['node-5'],
        nodeNames: ['AC-OFC-03'],
        duration: 3,
        startDate: null,
        startTime: null,
        endDate: null,
        endTime: null,
      },
    ];
  }

  // ---- Notifications (scheduled + triggered + future) ----
  function generateNotifications() {
    const yesterday = new Date(_now.getTime() - 86400000).toISOString().split('T')[0];
    const tomorrow = new Date(_now.getTime() + 86400000).toISOString().split('T')[0];

    return [
      // Happy path: already triggered notification
      {
        pbId: 'nt_' + _generateId(),
        id: 1716500001,
        id_internal: 1716500001,
        time: '09:00',
        date: _today,
        content: 'Morning check: Verify all server room AC units are operational.',
        room: ROOM_IDS.serverRoom,
        triggered: true,
      },
      // Happy path: scheduled for later today
      {
        pbId: 'nt_' + _generateId(),
        id: 1716500002,
        id_internal: 1716500002,
        time: '17:30',
        date: _today,
        content: 'End-of-day reminder: Review daily telemetry report before shutdown.',
        room: ROOM_IDS.officeMain,
        triggered: false,
      },
      // Rule-generated violation notification
      {
        pbId: 'nt_' + _generateId(),
        id: 1716500003,
        id_internal: 1716500003,
        time: '14:22',
        date: _today,
        content: 'Critical: AC-LOWBAT battery below 3.3V — replace immediately.',
        room: ROOM_IDS.labA,
        triggered: true,
      },
      // Edge case: yesterday's notification (already past)
      {
        pbId: 'nt_' + _generateId(),
        id: 1716500004,
        id_internal: 1716500004,
        time: '11:00',
        date: yesterday,
        content: 'Scheduled HVAC filter inspection — complete.',
        room: ROOM_IDS.serverRoom,
        triggered: true,
      },
      // Edge case: future notification (should NOT trigger)
      {
        pbId: 'nt_' + _generateId(),
        id: 1716500005,
        id_internal: 1716500005,
        time: '08:00',
        date: tomorrow,
        content: 'Maintenance window: Server room AC units scheduled for cleaning.',
        room: ROOM_IDS.serverRoom,
        triggered: false,
      },
      // Edge case: notification for empty room
      {
        pbId: 'nt_' + _generateId(),
        id: 1716500006,
        id_internal: 1716500006,
        time: '10:00',
        date: _today,
        content: 'Storage Closet B2 sensor installation pending.',
        room: ROOM_IDS.emptyRoom,
        triggered: false,
      },
    ];
  }

  // ---- System Config ----
  function generateConfig() {
    return {
      ac_thresholds: { eco: 20, cool: 24, cold: 28 },
      optimal_temp: 24,
      power_settings: { sleep_hours: 8, active_draw_ma: 50, sleep_draw_ma: 5 },
      diagnostics_thresholds: {
        temp_critical: 35,
        temp_warning: 30,
        voltage_critical: 3.2,
        voltage_warning: 3.5,
        rssi_poor: -90,
      },
    };
  }

  // ---- Diagnostic Alerts (pre-computed from mock data) ----
  function generateDiagnosticAlerts() {
    const alerts = [];
    const nodes = generateNodes();
    const config = generateConfig();
    const thresholds = config.diagnostics_thresholds;

    nodes.forEach(node => {
      if (node.status === 'offline') return;

      if (node.temp > thresholds.temp_critical) {
        alerts.push({
          type: 'temperature_critical',
          message: `High temp on ${node.name}: ${node.temp}°C`,
          severity: 'critical',
          nodeId: node.id,
        });
      } else if (node.temp > thresholds.temp_warning) {
        alerts.push({
          type: 'temperature_warning',
          message: `Temp rising on ${node.name}: ${node.temp}°C`,
          severity: 'warning',
          nodeId: node.id,
        });
      }

      if (node.battery < thresholds.voltage_critical) {
        alerts.push({
          type: 'battery_critical',
          message: `Low battery on ${node.name}: ${node.battery}V`,
          severity: 'critical',
          nodeId: node.id,
        });
      } else if (node.battery < thresholds.voltage_warning) {
        alerts.push({
          type: 'battery_warning',
          message: `Battery low on ${node.name}: ${node.battery}V`,
          severity: 'warning',
          nodeId: node.id,
        });
      }

      if (node.rssi < thresholds.rssi_poor) {
        alerts.push({
          type: 'rssi_poor',
          message: `Weak signal on ${node.name}: ${node.rssi} dBm`,
          severity: 'warning',
          nodeId: node.id,
        });
      }
    });

    return alerts;
  }

  // ---- Public API ----
  return {
    ROOM_IDS,
    NODE_DEFS,
    generateSerialPorts,
    generateNodes,
    generateRooms,
    generateTelemetryHistory,
    generateRules,
    generateNotifications,
    generateConfig,
    generateDiagnosticAlerts,

    /**
     * Returns a complete mock dataset for the entire system.
     * Useful for seeding tests or development environments.
     */
    generateFullDataset() {
      return {
        serialPorts: generateSerialPorts(),
        nodes: generateNodes(),
        rooms: generateRooms(),
        telemetry: generateTelemetryHistory(),
        rules: generateRules(),
        notifications: generateNotifications(),
        config: generateConfig(),
        diagnosticAlerts: generateDiagnosticAlerts(),
        _meta: {
          generatedAt: _now.toISOString(),
          nodeCount: NODE_DEFS.length,
          roomCount: Object.keys(ROOM_IDS).length,
          telemetryRecords: null, // set after generation
          edgeCases: [
            'node-7: offline/unassigned node with stale telemetry',
            'node-8: critically low battery (3.1V) + weak signal (-88 dBm)',
            'node-5: temperature spike to 36.2°C (above critical)',
            'emptyRoom: room with zero nodes assigned',
            'rule-4: disabled rule (should be skipped)',
            'rule-5: Fahrenheit unit (tests conversion logic)',
            'notification-5: future date (should NOT auto-trigger)',
            'notification-6: notification for empty room',
          ],
        },
      };
    },
  };
})();

// Make available globally
if (typeof window !== 'undefined') {
  window.MockDataGenerator = MockDataGenerator;
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = MockDataGenerator;
}
