// ===== ECOTRACK SHARED UTILITIES =====
const API_BASE = 'http://localhost:5000/api';

// ====== MOCK DATA INJECTION ======
if (!window.__mockDataLoaded) {
    console.log('Initializing Mock Data Layer (for static node definitions)...');
    const dataset = MockDataGenerator.generateFullDataset();
    if (typeof EcoTrackDataLayer?.initialize === 'function') {
      EcoTrackDataLayer.initialize(dataset);
    }
    window.__mockDataLoaded = true;
}

if (!window.PocketBase) {

    class MockPocketBase {
        constructor() {
            this.authStore = { isValid: true, token: 'mock-token', model: { id: 'mock-user' } };
        }
        collection(name) {
            return {
                getFullList: async () => {
                  if (name === 'rooms') return EcoTrackDataLayer.getAllRooms();
                  if (name === 'rules') return EcoTrackDataLayer.getAllRules();
                  if (name === 'notifications') return EcoTrackDataLayer.getAllNotifications();
                  if (name === 'telemetry') return EcoTrackDataLayer.getAllTelemetry();
                    return [];
                },
                getList: async (page, perPage, options) => {
                    let items = [];
                    if (name === 'telemetry') {
                    items = EcoTrackDataLayer.getAllTelemetry().slice(0, perPage);
                    } else if (name === 'rooms') {
                    items = EcoTrackDataLayer.getAllRooms();
                    } else if (name === 'rules') {
                    items = EcoTrackDataLayer.getAllRules();
                    } else if (name === 'notifications') {
                    items = EcoTrackDataLayer.getAllNotifications();
                    }
                    return { items, page, perPage, totalItems: items.length };
                },
                create: async (data) => {
                  if (name === 'rooms') {
                    const created = EcoTrackDataLayer.createRoom(data.name, data.nodeLimit || 5);
                    if (created?.success && Array.isArray(data.nodes)) {
                      EcoTrackDataLayer.updateRoom(created.room.id, { nodes: data.nodes });
                    }
                    return created.room || created;
                  }
                  if (name === 'rules') {
                    const created = EcoTrackDataLayer.createRule(data);
                    return created.rule || created;
                  }
                  if (name === 'notifications') {
                    const created = EcoTrackDataLayer.createNotification(data.time, data.date, data.content, data.room);
                    return created.notification || created;
                  }
                    return { id: 'mock-'+Date.now(), ...data };
                },
                update: async (id, data) => {
                  if (name === 'rooms') {
                    const updated = EcoTrackDataLayer.updateRoom(id, data);
                    return updated.room || updated;
                  }
                  if (name === 'rules') {
                    const updated = EcoTrackDataLayer.updateRule(id, data);
                    return updated.rule || updated;
                  }
                    return { id, ...data };
                },
                delete: async (id) => {
                  if (name === 'rooms') { EcoTrackDataLayer.deleteRoom(id); return true; }
                  if (name === 'rules') { EcoTrackDataLayer.deleteRule(id); return true; }
                  if (name === 'notifications') { EcoTrackDataLayer.deleteNotification(id); return true; }
                    return true;
                }
            };
        }
    }
    window.PocketBase = MockPocketBase;
}

const originalFetch = window.fetch;
window.fetch = async (url, options) => {
    if (typeof url === 'string') {
        if (url.includes('/api/health')) {
            return new Response(JSON.stringify({ status: 'ok' }), { status: 200, headers: {'Content-Type': 'application/json'} });
        }
        if (url.includes('/api/telemetry')) {
          const allTelemetry = EcoTrackDataLayer.getAllTelemetry();
          const mock = allTelemetry[allTelemetry.length - 1] || { temperature: 24, pressure: 0.5, battery: 4.2, rssi: -60, status: 'online' };
            return new Response(JSON.stringify(mock), { status: 200, headers: {'Content-Type': 'application/json'} });
        }
        if (url.includes('/api/historical')) {
            const data = {
                temperatures: Array(24).fill(0).map(() => 22 + Math.random() * 4),
                pressures: Array(24).fill(0).map(() => Math.random() * 0.8),
                timestamps: Array(24).fill(0).map((_, i) => new Date(Date.now() - (23-i)*3600000).toISOString())
            };
            return new Response(JSON.stringify(data), { status: 200, headers: {'Content-Type': 'application/json'} });
        }
        if (url.includes('/api/serial-ports')) {
          const ports = typeof MockDataGenerator?.generateSerialPorts === 'function'
            ? MockDataGenerator.generateSerialPorts().filter(p => p.port === 'COM3')
            : [
              { port: 'COM3', description: 'EcoTrack Gateway', manufacturer: 'EcoTrack' }
              ];
          return new Response(JSON.stringify(ports), { status: 200, headers: {'Content-Type': 'application/json'} });
        }
        if (url.includes('/api/serial-status')) {
          return new Response(JSON.stringify({ connected: true, port: 'COM3' }), { status: 200, headers: {'Content-Type': 'application/json'} });
        }
        if (url.includes('/api/serial-connect') || url.includes('/api/serial-disconnect')) {
            return new Response(JSON.stringify({ success: true }), { status: 200, headers: {'Content-Type': 'application/json'} });
        }
        if (url.includes('/api/set-sleep')) {
            return new Response(JSON.stringify({ success: true }), { status: 200, headers: {'Content-Type': 'application/json'} });
        }
        if (url.includes('/auth/login')) {
            return new Response(JSON.stringify({ token: 'mock-token' }), { status: 200, headers: {'Content-Type': 'application/json'} });
        }
    }
    return originalFetch(url, options);
};

// ===== SHARED STATE =====
const appState = {
  currentTemp: 0,
  currentPressure: 0,
  batteryVoltage: 3.8,
  batteryUsable: true,
  rssi: 0,
  isConnected: false,
  historicalData: { temps: [], pressures: [], timestamps: [] },
  isSleeping: true,
  lastUpdate: Date.now(),
  logMessages: [],
  maxLogs: 50
};

// ===== API CALLS =====
async function fetchAPI(endpoint) {
  try {
    const response = await fetch(`${API_BASE}${endpoint}`);
    if (response.ok) {
      return await response.json();
    }
  } catch (error) {
    console.error(`API Error: ${endpoint}`, error);
  }
  return null;
}

async function postAPI(endpoint, data) {
  try {
    const response = await fetch(`${API_BASE}${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    if (response.ok) {
      return await response.json();
    }
  } catch (error) {
    console.error(`API Error: ${endpoint}`, error);
  }
  return null;
}

// ===== SENSOR SIMULATION =====
// Mock data removed in favor of live telemetry.

// Page loader removed.

// ===== UTILITY FUNCTIONS =====
function estimateACDial(temp) {
  if (temp < 20) return 'Off';
  if (temp < 24) return 'Eco';
  if (temp < 28) return 'Active Cooling';
  return 'Cold';
}

function getACDescription(acMode) {
  const descriptions = {
    'Off': 'No active cooling',
    'Eco': 'Light cooling mode',
    'Active Cooling': 'Standard cooling',
    'Cold': 'Maximum cooling'
  };
  return descriptions[acMode] || 'Unknown';
}

function calculateEfficiency(temp) {
  const optimal = 24;
  const deviation = Math.abs(temp - optimal);
  return Math.max(0, 100 - (deviation * 5));
}

function updateRSSIBars(rssi) {
  const bars = document.querySelectorAll('#rssiBar div');
  const signal = Math.max(0, Math.min(100, (rssi + 100) * 2));
  const activeCount = Math.ceil((signal / 100) * 5);
  
  bars.forEach((bar, i) => {
    if (i < activeCount) {
      bar.className = 'w-2 h-6 bg-cyan-500';
    } else {
      bar.className = 'w-2 h-6 bg-slate-700';
    }
  });
}

function updateConnectionStatus(isConnected) {
  const statusDot = document.getElementById('statusDot');
  const statusText = document.getElementById('statusText');
  const sidebarStatus = document.getElementById('sidebarStatus');
  const sidebarStatusText = document.getElementById('sidebarStatusText');
  
  if (isConnected) {
    statusDot && (statusDot.className = 'w-3 h-3 bg-green-500 rounded-full animate-pulse');
    statusText && (statusText.textContent = 'Online');
    sidebarStatus && (sidebarStatus.className = 'w-3 h-3 bg-green-500 rounded-full animate-pulse');
    sidebarStatusText && (sidebarStatusText.textContent = 'Online');
  } else {
    statusDot && (statusDot.className = 'w-3 h-3 bg-red-500 rounded-full');
    statusText && (statusText.textContent = 'Offline');
    sidebarStatus && (sidebarStatus.className = 'w-3 h-3 bg-red-500 rounded-full');
    sidebarStatusText && (sidebarStatusText.textContent = 'Offline');
  }
}

function addLog(message) {
  const timestamp = new Date().toLocaleTimeString();
  const logEntry = `[${timestamp}] ${message}`;
  
  appState.logMessages.push(logEntry);
  if (appState.logMessages.length > appState.maxLogs) {
    appState.logMessages.shift();
  }
  
  updateLogDisplay();
}

function updateLogDisplay() {
  const logConsole = document.getElementById('logConsole');
  if (logConsole) {
    logConsole.innerHTML = appState.logMessages
      .map(msg => `<div>${msg}</div>`)
      .join('');
    logConsole.scrollTop = logConsole.scrollHeight;
  }
}

async function checkBackendConnection() {
  let pythonOk = false;
  let pocketbaseOk = false;

  // 1. Check Python Backend
  try {
    const pyResponse = await fetch(`${API_BASE}/health`);
    if (pyResponse.ok) {
      pythonOk = true;
    }
  } catch (error) {
    console.warn('Python backend not responding');
  }

  // 2. Check PocketBase Database
  try {
    const pbResponse = await fetch(`http://127.0.0.1:8090/api/health`);
    if (pbResponse.ok) {
      pocketbaseOk = true;
    }
  } catch (error) {
    console.warn('PocketBase not responding');
  }

  // Update App State & Logs
  if (pythonOk && pocketbaseOk) {
    if (!appState.isConnected) addLog('System Online: Connected to Python & PocketBase');
    appState.isConnected = true;
    updateConnectionStatus(true);
  } else if (pythonOk && !pocketbaseOk) {
    addLog('Warning: Connected to Python but PocketBase is offline');
    appState.isConnected = false;
    updateConnectionStatus(false);
  } else if (!pythonOk && pocketbaseOk) {
    addLog('Warning: Connected to PocketBase but Python Backend is offline');
    appState.isConnected = false;
    updateConnectionStatus(false);
  } else {
    addLog('System Offline: Python & PocketBase are unreachable');
    appState.isConnected = false;
    updateConnectionStatus(false);
  }
}

function generateTimeLabels(hours) {
  return Array.from({ length: hours }, (_, i) => {
    const hour = (i - hours + 24) % 24;
    return hour + ':00';
  });
}
