// ===== ECOTRACK DASHBOARD - RENDERER PROCESS =====
const API_BASE = 'http://localhost:5000/api';

// ===== STATE MANAGEMENT =====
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

// ===== CHART INSTANCES =====
let tempChart, pressureChart;
let tempSparkChart, pressureSparkChart;

// ===== INITIALIZATION =====
document.addEventListener('DOMContentLoaded', () => {
  console.log('EcoTrack Dashboard Initialized');
  initDashboard();
  setupEventListeners();
  startDataCollection();
});

// ===== DASHBOARD SETUP =====
function initDashboard() {
  // Initialize Chart.js charts
  initTempChart();
  initPressureChart();
  
  // Load serial ports
  loadSerialPorts();
  
  // Check backend connection
  checkBackendConnection();
  
  // Start countdown timer
  startCountdownTimer();
  
  // Simulate initial data
  generateMockData();
}

// ===== EVENT LISTENERS =====
function setupEventListeners() {
  document.getElementById('connectBtn').addEventListener('click', () => connectSerial());
  document.getElementById('forceWakeBtn').addEventListener('click', () => forceWake());
  document.getElementById('exportCsvBtn').addEventListener('click', () => exportCSV());
  document.getElementById('clearLogBtn').addEventListener('click', () => clearLog());
  document.getElementById('settingsBtn').addEventListener('click', () => showSettings());
  document.getElementById('autoReconnect').addEventListener('change', (e) => {
    localStorage.setItem('autoReconnect', e.target.checked);
  });
  
  // Sidebar navigation
  setupSidebarNavigation();
  
  // Load auto-reconnect preference
  const autoReconnect = localStorage.getItem('autoReconnect');
  if (autoReconnect !== null) {
    document.getElementById('autoReconnect').checked = JSON.parse(autoReconnect);
  }
}

// ===== SIDEBAR NAVIGATION =====
function setupSidebarNavigation() {
  const navLinks = document.querySelectorAll('.nav-link');
  const pageTitle = document.getElementById('pageTitle');
  
  const sectionTitles = {
    '#telemetry': '📡 Live Telemetry',
    '#scheduler': '⏰ Eco-Scheduler',
    '#diagnostics': '🔍 Smart Diagnostics',
    '#analytics': '📊 Analytics',
    '#power': '♻️ Power Savings',
    '#hardware': '🔌 Hardware',
    '#logs': '📝 LoRa Messages'
  };
  
  navLinks.forEach(link => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const href = link.getAttribute('href');
      
      // Update active state
      navLinks.forEach(l => {
        l.classList.remove('active', 'bg-cyan-600/20', 'border-cyan-500/50', 'text-cyan-400');
        l.classList.add('hover:bg-slate-700/50', 'text-gray-300');
      });
      
      link.classList.add('active', 'bg-cyan-600/20', 'border-cyan-500/50', 'text-cyan-400');
      link.classList.remove('hover:bg-slate-700/50', 'text-gray-300');
      
      // Update page title
      pageTitle.textContent = sectionTitles[href] || 'Dashboard';
      
      // Scroll to section
      const section = document.querySelector(href);
      if (section) {
        const content = document.getElementById('content');
        const offsetTop = section.offsetTop;
        content.scrollTo({
          top: offsetTop - 20,
          behavior: 'smooth'
        });
      }
    });
  });
}

// ===== CHART INITIALIZATION =====
function initTempChart() {
  const ctx = document.getElementById('tempChart').getContext('2d');
  tempChart = new Chart(ctx, {
    type: 'line',
    data: {
      labels: generateTimeLabels(24),
      datasets: [{
        label: 'Temperature (°C)',
        data: Array(24).fill(0),
        borderColor: '#06b6d4',
        backgroundColor: 'rgba(6, 182, 212, 0.1)',
        tension: 0.4,
        fill: true,
        pointRadius: 3,
        pointBackgroundColor: '#06b6d4'
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        y: { 
          beginAtZero: true,
          max: 50,
          ticks: { color: '#9ca3af' },
          grid: { color: 'rgba(156, 163, 175, 0.1)' }
        },
        x: { 
          ticks: { color: '#9ca3af' },
          grid: { color: 'rgba(156, 163, 175, 0.1)' }
        }
      }
    }
  });
}

function initPressureChart() {
  const ctx = document.getElementById('pressureChart').getContext('2d');
  pressureChart = new Chart(ctx, {
    type: 'line',
    data: {
      labels: generateTimeLabels(24),
      datasets: [{
        label: 'Pressure (kPa)',
        data: Array(24).fill(0),
        borderColor: '#8b5cf6',
        backgroundColor: 'rgba(139, 92, 246, 0.1)',
        tension: 0.4,
        fill: true,
        pointRadius: 3,
        pointBackgroundColor: '#8b5cf6'
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        y: { 
          beginAtZero: true,
          ticks: { color: '#9ca3af' },
          grid: { color: 'rgba(156, 163, 175, 0.1)' }
        },
        x: { 
          ticks: { color: '#9ca3af' },
          grid: { color: 'rgba(156, 163, 175, 0.1)' }
        }
      }
    }
  });
}

function generateTimeLabels(hours) {
  return Array.from({ length: hours }, (_, i) => {
    const hour = (i - hours + 24) % 24;
    return hour + ':00';
  });
}

// ===== DATA COLLECTION =====
function startDataCollection() {
  setInterval(() => {
    fetchTelemetry();
  }, 1000); // Update every second
}

async function fetchTelemetry() {
  try {
    const response = await fetch(`${API_BASE}/health`);
    if (response.ok) {
      appState.isConnected = true;
      updateConnectionStatus(true);
    }
  } catch (error) {
    appState.isConnected = false;
    updateConnectionStatus(false);
  }
  
  // Update with current data
  updateTelemetryDisplay();
  updateHistoricalData();
}

function generateMockData() {
  // Generate realistic mock data with slight variations
  const baseTemp = 23 + Math.random() * 8;
  const basePressure = Math.random() * 0.9;
  
  appState.currentTemp = parseFloat(baseTemp.toFixed(2));
  appState.currentPressure = parseFloat(basePressure.toFixed(2));
  appState.rssi = -50 - Math.random() * 40; // -50 to -90 dBm
  
  updateTelemetryDisplay();
}

function updateTelemetryDisplay() {
  // Update temperature
  document.getElementById('tempValue').textContent = appState.currentTemp.toFixed(1) + '°C';
  
  // Update pressure
  document.getElementById('pressureValue').textContent = appState.currentPressure.toFixed(1) + 'kPa';
  
  // Update battery
  const batteryPercent = Math.max(0, Math.min(100, (appState.batteryVoltage - 3.0) * 100));
  document.getElementById('batteryBar').style.width = batteryPercent + '%';
  document.getElementById('batteryVoltage').textContent = Math.round(batteryPercent) + '%';
  
  // Update AC dial (estimated from temp difference)
  const acDial = estimateACDial(appState.currentTemp);
  document.getElementById('acDial').textContent = acDial;
  document.getElementById('acDesc').textContent = getACDescription(acDial);
  
  // Update efficiency score
  const efficiency = calculateEfficiency(appState.currentTemp);
  document.getElementById('efficiencyScore').textContent = efficiency + '%';
  
  // Update RSSI bars
  updateRSSIBars(appState.rssi);
  document.getElementById('rssiValue').textContent = Math.round(appState.rssi);
}

function updateHistoricalData() {
  const now = new Date();
  appState.historicalData.temps.push(appState.currentTemp);
  appState.historicalData.pressures.push(appState.currentPressure);
  appState.historicalData.timestamps.push(now.toLocaleTimeString());
  
  // Keep only last 24 hours (if updated every hour)
  if (appState.historicalData.temps.length > 24) {
    appState.historicalData.temps.shift();
    appState.historicalData.pressures.shift();
    appState.historicalData.timestamps.shift();
  }
  
  // Update charts (every update)
  if (tempChart && appState.historicalData.temps.length >= 2) {
    tempChart.data.datasets[0].data = appState.historicalData.temps;
    tempChart.update('none');
  }
  
  if (pressureChart && appState.historicalData.pressures.length >= 2) {
    pressureChart.data.datasets[0].data = appState.historicalData.pressures;
    pressureChart.update('none');
  }
}

// ===== CALCULATIONS =====
function estimateACDial(temp) {
  // Estimate AC setting based on temperature
  // 0 = off, 1 = eco, 2 = cool, 3 = cold
  if (temp < 20) return 'Off';
  if (temp < 24) return 'Eco';
  if (temp < 28) return 'Cool';
  return 'Cold';
}

function getACDescription(acMode) {
  const descriptions = {
    'Off': 'No active cooling',
    'Eco': 'Light cooling mode',
    'Cool': 'Standard cooling',
    'Cold': 'Maximum cooling'
  };
  return descriptions[acMode] || 'Unknown';
}

function calculateEfficiency(temp) {
  // Simple efficiency score: how close to optimal (24°C)
  const optimal = 24;
  const deviation = Math.abs(temp - optimal);
  return Math.max(0, 100 - (deviation * 5));
}

function calculatePowerSaved() {
  // Calculate mAh saved during hibernation (inactive hours)
  // Assuming 8 hours sleep, ~50mA continuous draw vs ~5mA in sleep
  const sleepHours = 8;
  const activeDraw = 50; // mA
  const sleepDraw = 5; // mA
  const mAhSaved = sleepHours * (activeDraw - sleepDraw);
  
  document.getElementById('mAhSaved').textContent = mAhSaved;
  document.getElementById('activeHours').textContent = (24 - sleepHours);
  document.getElementById('efficiencyGain').textContent = '67%'; // ~67% less draw during sleep
}

// ===== COUNTDOWN TIMER =====
function startCountdownTimer() {
  setInterval(() => {
    const now = new Date();
    const hour = now.getHours();
    const minute = now.getMinutes();
    const second = now.getSeconds();
    
    let targetHour, stateText, stateIcon;
    
    if (hour >= 21 || hour < 5) {
      // Currently sleeping (9 PM - 5 AM)
      appState.isSleeping = true;
      stateIcon = '🌙';
      stateText = 'Sleeping';
      targetHour = 5; // Wake at 5 AM
      if (hour < 5) {
        // Before 5 AM today
        const targetTime = new Date();
        targetTime.setHours(5, 0, 0);
      } else {
        // After 9 PM, wake tomorrow at 5 AM
        const targetTime = new Date();
        targetTime.setDate(targetTime.getDate() + 1);
        targetTime.setHours(5, 0, 0);
      }
    } else {
      // Currently awake (5 AM - 9 PM)
      appState.isSleeping = false;
      stateIcon = '☀️';
      stateText = 'Awake';
      targetHour = 21; // Sleep at 9 PM
      const targetTime = new Date();
      targetTime.setHours(21, 0, 0);
    }
    
    const targetTime = appState.isSleeping 
      ? new Date(now.getFullYear(), now.getMonth(), now.getDate() + (hour < 5 ? 0 : 1), 5, 0, 0)
      : new Date(now.getFullYear(), now.getMonth(), now.getDate(), 21, 0, 0);
    
    const diff = Math.max(0, targetTime - now);
    const hours = Math.floor(diff / 3600000);
    const minutes = Math.floor((diff % 3600000) / 60000);
    const seconds = Math.floor((diff % 60000) / 1000);
    
    document.getElementById('countdown').textContent = 
      `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
    document.getElementById('stateIcon').textContent = stateIcon;
    document.getElementById('stateText').textContent = stateText;
  }, 1000);
  
  calculatePowerSaved(); // Initialize power savings
}

// ===== SERIAL PORT MANAGEMENT =====
async function loadSerialPorts() {
  try {
    const response = await fetch(`${API_BASE}/serial-ports`);
    const ports = await response.json();
    const select = document.getElementById('serialPort');
    
    ports.forEach(port => {
      const option = document.createElement('option');
      option.value = port.port;
      option.textContent = port.port + (port.description ? ' - ' + port.description : '');
      select.appendChild(option);
    });
  } catch (error) {
    console.error('Could not load serial ports:', error);
    addLog('⚠️ Could not detect serial ports automatically');
  }
}

async function connectSerial() {
  const port = document.getElementById('serialPort').value;
  if (port === '-- Auto Detect --') {
    addLog('❌ Please select a serial port');
    return;
  }
  
  try {
    const response = await fetch(`${API_BASE}/serial-connect`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ port })
    });
    
    if (response.ok) {
      addLog(`✓ Connected to ${port}`);
      document.getElementById('connectBtn').textContent = 'Disconnect';
    } else {
      addLog(`❌ Failed to connect to ${port}`);
    }
  } catch (error) {
    addLog(`❌ Connection error: ${error.message}`);
  }
}

async function forceWake() {
  try {
    const response = await fetch(`${API_BASE}/force-wake`, { method: 'POST' });
    if (response.ok) {
      addLog('🔋 Force wake signal sent to device');
      document.getElementById('stateIcon').textContent = '☀️';
      document.getElementById('stateText').textContent = 'Awake (Forced)';
    }
  } catch (error) {
    addLog(`❌ Force wake failed: ${error.message}`);
  }
}

// ===== LOGGING =====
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
  logConsole.innerHTML = appState.logMessages
    .map(msg => `<div>${msg}</div>`)
    .join('');
  logConsole.scrollTop = logConsole.scrollHeight;
}

function clearLog() {
  appState.logMessages = [];
  updateLogDisplay();
  addLog('📝 Log cleared');
}

// ===== CSV EXPORT =====
function exportCSV() {
  if (appState.historicalData.temps.length === 0) {
    addLog('❌ No data to export');
    return;
  }
  
  let csv = 'Timestamp,Temperature (°C),Pressure (kPa)\n';
  
  for (let i = 0; i < appState.historicalData.temps.length; i++) {
    csv += `${appState.historicalData.timestamps[i]},${appState.historicalData.temps[i]},${appState.historicalData.pressures[i]}\n`;
  }
  
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `ecotrack_${new Date().toISOString().split('T')[0]}.csv`;
  document.body.appendChild(a);
  a.click();
  window.URL.revokeObjectURL(url);
  document.body.removeChild(a);
  
  addLog('✓ Data exported to CSV');
}

// ===== CONNECTION STATUS =====
function updateConnectionStatus(isConnected) {
  const statusDot = document.getElementById('statusDot');
  const statusText = document.getElementById('statusText');
  const sidebarStatus = document.getElementById('sidebarStatus');
  const sidebarStatusText = document.getElementById('sidebarStatusText');
  
  if (isConnected) {
    statusDot.className = 'w-3 h-3 bg-green-500 rounded-full animate-pulse';
    statusText.textContent = 'Online';
    sidebarStatus.className = 'w-3 h-3 bg-green-500 rounded-full animate-pulse';
    sidebarStatusText.textContent = 'Online';
  } else {
    statusDot.className = 'w-3 h-3 bg-red-500 rounded-full';
    statusText.textContent = 'Offline';
    sidebarStatus.className = 'w-3 h-3 bg-red-500 rounded-full';
    sidebarStatusText.textContent = 'Offline';
  }
}

function updateRSSIBars(rssi) {
  const bars = document.querySelectorAll('#rssiBar div');
  const signal = Math.max(0, Math.min(100, (rssi + 100) * 2)); // Convert dBm to percentage
  const activeCount = Math.ceil((signal / 100) * 5);
  
  bars.forEach((bar, i) => {
    if (i < activeCount) {
      bar.className = 'w-2 h-6 bg-cyan-500';
    } else {
      bar.className = 'w-2 h-6 bg-slate-700';
    }
  });
}

// ===== BACKEND CONNECTION CHECK =====
async function checkBackendConnection() {
  try {
    const response = await fetch(`${API_BASE}/health`);
    if (response.ok) {
      addLog('✓ Connected to backend');
      updateConnectionStatus(true);
    }
  } catch (error) {
    addLog('⚠️ Backend not responding - Using mock data');
    updateConnectionStatus(false);
    
    // Generate mock data every 2 seconds in offline mode
    setInterval(() => {
      appState.currentTemp += (Math.random() - 0.5) * 2;
      appState.currentPressure += (Math.random() - 0.5) * 0.5;
      appState.batteryVoltage -= 0.001; // Simulate battery drain
      updateTelemetryDisplay();
      updateHistoricalData();
    }, 2000);
  }
}

// ===== SETTINGS MODAL =====
function showSettings() {
  addLog('⚙️ Settings panel opened');
  // Placeholder for future settings UI
}

