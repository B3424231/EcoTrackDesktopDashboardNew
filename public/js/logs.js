// Initialize PocketBase

const pb = new PocketBase('http://127.0.0.1:8090');

// Mock node data logs
let nodeDataLogs = [];
let currentPeriod = 'daily';
let currentNodeFilter = '';
let selectedDateKey = '';
let roomMap = {}; // Store node to room mapping
let sensorNameMap = {}; // Store node to sensor name mapping
let locationMap = {}; // Store node to location details
let globalAirconMap = {}; // Store node to aircon type mapping
let globalInstallDateMap = {}; // Store node to installation date mapping
let selectedAlgorithm = 'rf'; // Default: Random Forest

// Pagination state
let currentPage = 1;
const PAGE_SIZE = 20;

function getPeriodDateKey(date, period = currentPeriod) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  if (period === 'monthly') {
    return `${year}-${month}`;
  }

  if (period === 'yearly') {
    return `${year}`;
  }

  if (period === 'weekly') {
    const d = new Date(date);
    d.setHours(0, 0, 0, 0);
    const day = d.getDay();
    const diff = d.getDate() - day + (day === 0 ? -6 : 1); // Monday
    const monday = new Date(d.setDate(diff));
    const mYear = monday.getFullYear();
    const mMonth = String(monday.getMonth() + 1).padStart(2, '0');
    const mDay = String(monday.getDate()).padStart(2, '0');
    return `${mYear}-${mMonth}-${mDay}`;
  }

  return `${year}-${month}-${day}`;
}

function getPeriodDateLabel(key, period = currentPeriod) {
  if (!key) return 'Select Date';

  if (period === 'yearly') {
    return key;
  }

  if (period === 'weekly') {
    const [year, month, day] = key.split('-').map(Number);
    const monday = new Date(year, month - 1, day);
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    const monStr = monday.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    const sunStr = sunday.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    return `${monStr} - ${sunStr}`;
  }

  if (period === 'monthly') {
    const [year, month] = key.split('-').map(Number);
    return new Date(year, month - 1, 1).toLocaleDateString('en-US', {
      month: 'long',
      year: 'numeric'
    });
  }

  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, month - 1, day).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric'
  });
}

function getDefaultDateKey() {
  return getPeriodDateKey(new Date(), currentPeriod);
}

function getAvailableDateKeys() {
  const keys = new Set(nodeDataLogs.map(log => getPeriodDateKey(log.timestamp, currentPeriod)));
  keys.add(getDefaultDateKey());
  return Array.from(keys).sort((left, right) => right.localeCompare(left));
}

function populateDateRangeOptions() {
  const dateSelect = document.getElementById('dateRangeSelect');
  if (!dateSelect) return;

  const availableKeys = getAvailableDateKeys();
  const preferredKey = getDefaultDateKey();

  if (!selectedDateKey || !availableKeys.includes(selectedDateKey)) {
    selectedDateKey = availableKeys.includes(preferredKey) ? preferredKey : (availableKeys[0] || preferredKey);
  }

  dateSelect.innerHTML = availableKeys.map(key => {
    const label = getPeriodDateLabel(key, currentPeriod);
    return `<option value="${key}">${label}</option>`;
  }).join('');

  dateSelect.value = selectedDateKey;
}

// Initialize logs on page load
document.addEventListener('DOMContentLoaded', async () => {
  console.log('Logs page loaded');
  await loadRoomMap();
  await fetchLogsFromDB();
  console.log('Loaded', nodeDataLogs.length, 'log records');
  setupEventListeners();
  render();
});

// Load room mapping from PocketBase
async function loadRoomMap() {
  const nodeFilter = document.getElementById('nodeFilter');
  if (nodeFilter) {
    nodeFilter.innerHTML = '<option value="">All Sensors</option>';
  }
  sensorNameMap = {};
  
  try {
    const roomRecords = await pb.collection('rooms').getFullList({ sort: '-created' });
    const floorRecords = await pb.collection('floors').getFullList({ sort: '-created' });
    const buildingRecords = await pb.collection('buildings').getFullList({ sort: '-created' });
    const nodeRecords = await pb.collection('nodes').getFullList();

    const buildingMapById = {};
    buildingRecords.forEach(b => buildingMapById[b.id] = b.name);
    
    const floorMapById = {};
    floorRecords.forEach(f => floorMapById[f.id] = { name: f.name, building_id: f.building_id });

    const roomDetailsById = {};
    roomRecords.forEach(room => {
      const fInfo = floorMapById[room.floor_id] || { name: 'Unknown', building_id: null };
      const bName = buildingMapById[fInfo.building_id] || 'Unknown';
      roomDetailsById[room.id] = {
        roomName: room.name,
        floorName: fInfo.name,
        buildingName: bName
      };
    });

    nodeRecords.forEach(node => {
      const nodeIdStr = node.name || node.id;
      sensorNameMap[node.id] = nodeIdStr; // e.g. "AC-SRV-01"
      globalAirconMap[node.id] = node.aircon_type || 'Split Type (Inverter)';
      globalAirconMap[nodeIdStr] = node.aircon_type || 'Split Type (Inverter)';

      const installDate = node.created ? new Date(node.created) : new Date();
      const formattedDate = `${installDate.getFullYear()}-${String(installDate.getMonth() + 1).padStart(2, '0')}-${String(installDate.getDate()).padStart(2, '0')}`;
      globalInstallDateMap[node.id] = formattedDate;
      globalInstallDateMap[nodeIdStr] = formattedDate;

      if (node.room_id) {
        roomMap[node.id] = node.room_id;
        const details = roomDetailsById[node.room_id] || { roomName: 'Unknown', floorName: 'Unknown', buildingName: 'Unknown' };
        locationMap[node.id] = details;
        if (node.name) locationMap[node.name] = details;
        if (nodeFilter) {
          const option = document.createElement('option');
          option.value = node.id;
          option.textContent = node.name;
          nodeFilter.appendChild(option);
        }
      }
    });
  } catch(e) {
    console.error('PocketBase load error (rooms/nodes):', e);
  }
}

// Get room name for a node
function getRoomForNode(nodeId) {
  return roomMap[nodeId] || 'Unknown';
}

// Generate mobile-style signal icon based on RSSI percentage
function getSignalIcon(rssiPercent) {
  // Determine how many bars to fill (0-4 bars)
  let filledBars = 0;
  if (rssiPercent >= 25) filledBars = 1;
  if (rssiPercent >= 50) filledBars = 2;
  if (rssiPercent >= 75) filledBars = 3;
  if (rssiPercent >= 90) filledBars = 4;
  
  // Create signal bars SVG
  const svg = `
    <svg viewBox="0 0 24 24" width="24" height="24" style="display: inline-block; vertical-align: middle;">
      <!-- Bar 1 (smallest) -->
      <rect x="2" y="18" width="2.5" height="4" fill="${filledBars >= 1 ? '#10b981' : '#d1d5db'}" opacity="${filledBars >= 1 ? '1' : '0.5'}"/>
      <!-- Bar 2 -->
      <rect x="6.5" y="14" width="2.5" height="8" fill="${filledBars >= 2 ? '#10b981' : '#d1d5db'}" opacity="${filledBars >= 2 ? '1' : '0.5'}"/>
      <!-- Bar 3 -->
      <rect x="11" y="10" width="2.5" height="12" fill="${filledBars >= 3 ? '#10b981' : '#d1d5db'}" opacity="${filledBars >= 3 ? '1' : '0.5'}"/>
      <!-- Bar 4 (tallest) -->
      <rect x="15.5" y="6" width="2.5" height="16" fill="${filledBars >= 4 ? '#10b981' : '#d1d5db'}" opacity="${filledBars >= 4 ? '1' : '0.5'}"/>
    </svg>
  `;
  
  return svg;
}

// Setup event listeners
function setupEventListeners() {
  // Tab buttons
  document.querySelectorAll('.log-tab').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const button = e.currentTarget;

      document.querySelectorAll('.log-tab').forEach(b => {
        b.classList.remove('bg-[#0b291d]', 'text-white');
        b.classList.add('bg-white', 'text-gray-700');
      });
      button.classList.add('bg-[#0b291d]', 'text-white');
      button.classList.remove('bg-white', 'text-gray-700');
      
      currentPeriod = button.dataset.period;
      selectedDateKey = getDefaultDateKey();
      currentPage = 1;
      populateDateRangeOptions();
      render();
    });
  });

  const dateRangeSelect = document.getElementById('dateRangeSelect');
  if (dateRangeSelect) {
    dateRangeSelect.addEventListener('change', (e) => {
      selectedDateKey = e.target.value;
      currentPage = 1;
      render();
    });
  }

  // Node filter dropdown
  document.getElementById('nodeFilter').addEventListener('change', (e) => {
    currentNodeFilter = e.target.value;
    currentPage = 1;
    render();
  });

  // Export button
  document.getElementById('exportBtn').addEventListener('click', exportLogs);
  document.getElementById('exportExcelBtn').addEventListener('click', exportExcelLogs);

  // Algorithm selector buttons
  document.querySelectorAll('.algo-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const algo = e.currentTarget.dataset.algo;
      selectedAlgorithm = algo;
      // Update button styles
      document.querySelectorAll('.algo-btn').forEach(b => {
        b.classList.remove('bg-[#0b291d]', 'text-white', 'border-[#10b981]');
        b.classList.add('bg-white', 'text-gray-500', 'border-gray-300');
      });
      e.currentTarget.classList.remove('bg-white', 'text-gray-500', 'border-gray-300');
      e.currentTarget.classList.add('bg-[#0b291d]', 'text-white', 'border-[#10b981]');
      // Re-run prediction
      render();
    });
  });

  // Pagination buttons
  const prevPageBtn = document.getElementById('prevPageBtn');
  const nextPageBtn = document.getElementById('nextPageBtn');

  if (prevPageBtn) {
    prevPageBtn.addEventListener('click', () => {
      if (currentPage > 1) {
        currentPage--;
        render();
      }
    });
  }

  if (nextPageBtn) {
    nextPageBtn.addEventListener('click', () => {
      const filtered = getFilteredLogs();
      const totalPages = Math.ceil(filtered.length / PAGE_SIZE) || 1;
      if (currentPage < totalPages) {
        currentPage++;
        render();
      }
    });
  }
}

// Fetch real telemetry data from PocketBase
async function fetchLogsFromDB() {
  nodeDataLogs = [];
  try {
    // Fetch telemetry data, sorted by creation date descending
    const records = await pb.collection('telemetry').getFullList({ sort: '-created' });
    nodeDataLogs = records.map((r, i) => ({
      nodeId: r.node_id,
      timestamp: new Date(r.created || (Date.now() - i * 60000)),
      temperature: r.temperature,
      pressure: r.pressure,
      battery: r.battery,
      rssi: r.rssi,
      status: r.status || 'online'
    }));
  } catch(e) {
    console.error('PocketBase load error (telemetry):', e);
  }
}

// Get filtered logs based on current period and node filter
function getFilteredLogs() {
  const activeDateKey = selectedDateKey || getDefaultDateKey();
  let filtered = nodeDataLogs;
  
  // Filter out logs for nodes that don't belong to any room
  filtered = filtered.filter(log => getRoomForNode(log.nodeId) !== 'Unknown');
  
  filtered = filtered.filter(log => getPeriodDateKey(log.timestamp, currentPeriod) === activeDateKey);
  
  // Filter by AC Sensor
  if (currentNodeFilter) {
    filtered = filtered.filter(log => log.nodeId === currentNodeFilter);
  }
  
  return filtered;
}

// Calculate statistics from filtered logs
function calculateStats() {
  const filtered = getFilteredLogs();
  
  if (filtered.length === 0) {
    return {
      totalRecords: 0,
      avgTemp: '--',
      avgPressure: '--',
      onlineNodes: '0/0'
    };
  }
  
  // Calculate averages
  const temps = filtered.map(l => parseFloat(l.temperature));
  const pressures = filtered.map(l => parseFloat(l.pressure));
  
  const avgTemp = (temps.reduce((a, b) => a + b, 0) / temps.length).toFixed(1);
  const avgPressure = (pressures.reduce((a, b) => a + b, 0) / pressures.length).toFixed(1);
  
  // Count online nodes that are assigned to a room
  const activeNodes = new Set();
  const onlineActiveNodes = new Set();
  
  filtered.forEach(l => {
    if (getRoomForNode(l.nodeId) !== 'Unknown') {
      activeNodes.add(l.nodeId);
      if (l.status === 'online') {
        onlineActiveNodes.add(l.nodeId);
      }
    }
  });
  
  return {
    totalRecords: filtered.length,
    avgTemp: avgTemp,
    avgPressure: avgPressure,
    onlineNodes: `${onlineActiveNodes.size}/${activeNodes.size}`
  };
}

// ─── ENERGY CONSUMPTION PREDICTION (via Flask + .pkl models) ──────────

const BACKEND_URL = 'http://127.0.0.1:5000';

const ALGO_TO_MODEL = {
  rf:  'random_forest',
  dt:  'decision_tree',
  xgb: 'xgboost'
};

function getAcStateFeatures(filteredLogs) {
  let onCount = 0;
  let offCount = 0;

  let minTime = Infinity;
  let maxTime = -Infinity;

  filteredLogs.forEach(log => {
    const time = new Date(log.timestamp).getTime();
    if (time < minTime) minTime = time;
    if (time > maxTime) maxTime = time;

    const temperature = Number(log.temperature) || 0;
    let acState = 'ACTIVE COOLING';
    if (temperature >= 28) acState = 'OFF';
    else if (temperature >= 26) acState = 'FAN ONLY';
    if (log.status !== 'online') acState = 'OFF';

    if (acState === 'OFF') offCount++;
    else onCount++; // FAN ONLY and ACTIVE COOLING = ON
  });

  const total = onCount + offCount || 1;
  
  // Calculate standard time span in hours, default to 24 if we can't determine it
  let hoursUsed = 24;
  if (minTime !== Infinity && maxTime !== -Infinity) {
    hoursUsed = (maxTime - minTime) / (1000 * 60 * 60);
    // If only one record, or records very close together assume at least 1 minute
    if (hoursUsed === 0) hoursUsed = 1 / 60;
  }

  return { acOnRatio: onCount / total, hoursUsed };
}

async function predictEnergyConsumption(stats, filteredLogs) {
  const el = document.getElementById('energyConsumption');
  if (!stats || stats.totalRecords === 0) {
    el.textContent = '-- kWh';
    return;
  }

  const modelType = ALGO_TO_MODEL[selectedAlgorithm] || 'random_forest';
  el.textContent = '...';

  try {
    let totalKwh = 0;
    let maxHoursUsed = 0;
    
    // Group logs by sensor (nodeId) to predict energy per AC unit
    const logsByNode = {};
    filteredLogs.forEach(log => {
      const nid = log.nodeId || log.node_id;
      if (!logsByNode[nid]) logsByNode[nid] = [];
      logsByNode[nid].push(log);
    });

    // Make individual predictions for each sensor and sum them up
    for (const nid in logsByNode) {
      const nodeLogs = logsByNode[nid];
      
      let sumT = 0, sumP = 0;
      nodeLogs.forEach(l => {
        sumT += Number(l.temperature) || 0;
        sumP += Number(l.pressure) || 0;
      });
      const avgT = sumT / nodeLogs.length;
      const avgP = sumP / nodeLogs.length;
      
      const { acOnRatio, hoursUsed } = getAcStateFeatures(nodeLogs);
      if (hoursUsed > maxHoursUsed) maxHoursUsed = hoursUsed;
      
      if (isNaN(avgT) || isNaN(avgP)) continue;
      
      const res = await fetch(`${BACKEND_URL}/api/predict-energy`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: modelType,
          avg_temp: avgT,
          avg_pressure: avgP,
          period: currentPeriod,
          ac_on_ratio: acOnRatio,
          hours_used: hoursUsed
        })
      });
      
      if (res.ok) {
        const data = await res.json();
        totalKwh += (data.kwh || 0);
      }
    }

    el.textContent = `${totalKwh.toFixed(1)} kWh`;
    
    // Update AI Suggestion based on model prediction
    const suggestionEl = document.getElementById('aiSuggestion');
    const svgIcon = suggestionEl?.previousElementSibling;
    
    if (suggestionEl) {
      if (svgIcon) svgIcon.classList.remove('text-[#10b981]', 'text-amber-500');

      // Calculate the predicted hourly draw to determine efficiency
      const numNodes = Object.keys(logsByNode).length || 1;
      const totalKwhPerHour = maxHoursUsed > 0 ? (totalKwh / maxHoursUsed) : 0;
      const avgKwhPerHourPerNode = totalKwhPerHour / numNodes;

      if (avgKwhPerHourPerNode > 1.1) {
        suggestionEl.textContent = `Model predicts high draw (~${totalKwhPerHour.toFixed(2)} kW/h total). Raise temp to 25°C to save energy.`;
        suggestionEl.className = 'font-semibold italic text-amber-600';
        if (svgIcon) svgIcon.classList.add('text-amber-500');
      } else if (avgKwhPerHourPerNode >= 0.8 && maxHoursUsed > 8) {
        suggestionEl.textContent = `Sustained draw (~${totalKwhPerHour.toFixed(2)} kW/h total). Inverter models cut costs for long runs.`;
        suggestionEl.className = 'font-semibold italic text-amber-600';
        if (svgIcon) svgIcon.classList.add('text-amber-500');
      } else if (avgKwhPerHourPerNode > 0) {
        suggestionEl.textContent = `Optimal! Model predicts an efficient ~${totalKwhPerHour.toFixed(2)} kW/h total consumption rate.`;
        suggestionEl.className = 'font-semibold italic text-[#10b981]';
        if (svgIcon) svgIcon.classList.add('text-[#10b981]');
      } else {
        suggestionEl.textContent = 'Consumption running optimally based on parameters.';
        suggestionEl.className = 'font-semibold italic text-[#10b981]';
        if (svgIcon) svgIcon.classList.add('text-[#10b981]');
      }
    }
  } catch (err) {
    console.warn('Prediction API error, check if Flask backend is running:', err);
    el.textContent = 'Backend Error';
    const suggestionEl = document.getElementById('aiSuggestion');
    if (suggestionEl) {
      suggestionEl.textContent = 'Ensure Flask backend (app.py) is running on port 5000.';
      suggestionEl.className = 'font-semibold italic text-red-600';
    }
  }
}

// Get date range text
function getDateRangeText() {
  return getPeriodDateLabel(selectedDateKey || getDefaultDateKey(), currentPeriod);
}

// Render the page
function render() {
  populateDateRangeOptions();
  
  const filtered = getFilteredLogs();
  const stats = calculateStats();
  
  console.log('Filtered logs:', filtered.length, 'from total:', nodeDataLogs.length);
  
  // Update title
  const titleMap = {
    daily: 'Daily Logs',
    weekly: 'Weekly Logs',
    monthly: 'Monthly Logs',
    yearly: 'Yearly Logs'
  };
  document.getElementById('logsTitle').textContent = titleMap[currentPeriod];

  // Update statistics
  document.getElementById('totalRecords').textContent = stats.totalRecords;
  document.getElementById('avgTemp').textContent = stats.avgTemp === '--' ? '--°C' : `${stats.avgTemp}°C`;
  document.getElementById('avgPressure').textContent = stats.avgPressure === '--' ? '--kPa' : `${stats.avgPressure}kPa`;
  
  // Predict energy consumption
  predictEnergyConsumption(stats, filtered);
  
  document.getElementById('onlineNodes').textContent = stats.onlineNodes;
  
  // Render table rows
  const tbody = document.getElementById('logsTableBody');
  tbody.innerHTML = '';
  
  if (filtered.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="11" class="px-6 py-6 text-center text-gray-500 font-bold">
          No data available for this period
        </td>
      </tr>
    `;
    return;
  }
  
  // Pagination
  const totalPages = Math.ceil(filtered.length / PAGE_SIZE) || 1;
  if (currentPage > totalPages) currentPage = totalPages;
  
  const startIndex = (currentPage - 1) * PAGE_SIZE;
  const paginatedLogs = filtered.slice(startIndex, startIndex + PAGE_SIZE);

  // Update page info
  const pageInfo = document.getElementById('pageInfo');
  if (pageInfo) {
    pageInfo.textContent = `Showing ${filtered.length === 0 ? 0 : startIndex + 1}-${Math.min(startIndex + PAGE_SIZE, filtered.length)} of ${filtered.length}`;
  }
  
  // Enable/Disable buttons
  const prevPageBtn = document.getElementById('prevPageBtn');
  const nextPageBtn = document.getElementById('nextPageBtn');
  if (prevPageBtn) prevPageBtn.disabled = currentPage === 1;
  if (nextPageBtn) nextPageBtn.disabled = currentPage >= totalPages;

  // Use DocumentFragment to batch DOM operations for better performance
  const fragment = document.createDocumentFragment();
  
  paginatedLogs.forEach(log => {
    const row = document.createElement('tr');
    row.className = 'hover:bg-gray-50 transition-colors text-sm text-gray-700 font-medium';
    
    const timestampStr = log.timestamp.toLocaleString('en-US', {
      month: '2-digit',
      day: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
    
    const locationInfo = locationMap[log.nodeId] || { roomName: 'Unknown', floorName: 'Unknown', buildingName: 'Unknown' };
    const roomName = locationInfo.roomName;
    const floorName = locationInfo.floorName;
    const buildingName = locationInfo.buildingName;
    const sensorName = sensorNameMap[log.nodeId] || log.nodeId;
    
    const acType = globalAirconMap[log.nodeId] || 'Split Type (Inverter)';
    
    const temperature = Number(log.temperature) || 0;
    let acState = 'ACTIVE COOLING';
    if (temperature >= 28) acState = 'OFF';
    else if (temperature >= 26) acState = 'FAN ONLY';
    
    const isOnline = String(log.status).toLowerCase() === 'online';
    const statusText = isOnline ? 'Online' : 'Offline';
    const statusClass = isOnline ? 'text-green-600 font-bold' : 'text-red-500 font-bold';
    
    if (!isOnline) {
      acState = 'OFF';
    }
    
    // Convert battery voltage to percentage (3.0V = 0%, 4.7V = 100%)
    const batteryVoltage = parseFloat(log.battery);
    const batteryPercent = Math.max(0, Math.min(100, ((batteryVoltage - 3.0) / (4.7 - 3.0)) * 100));
    
    // Convert RSSI to percentage (-120 dBm = 0%, 0 dBm = 100%)
    const rssiValue = parseInt(log.rssi);
    const rssiPercent = Math.min(100, Math.max(0, ((rssiValue + 120) / 120) * 100));
    
    row.innerHTML = `
      <td class="px-6 py-4">${timestampStr}</td>
      <td class="px-6 py-4 font-bold text-[#18392B]">${sensorName}</td>
      <td class="px-6 py-4 font-bold text-[#10b981]">${buildingName}</td>
      <td class="px-6 py-4 font-bold text-[#10b981]">${floorName}</td>
      <td class="px-6 py-4 font-bold text-[#10b981]">${roomName}</td>
      <td class="px-6 py-4 font-bold text-[#18392B] whitespace-nowrap">${acType}</td>
      <td class="px-6 py-4 font-bold text-[#10b981] whitespace-nowrap">${acState}</td>
      <td class="px-6 py-4">${temperature.toFixed(1)}°C</td>
      <td class="px-6 py-4">${(Number(log.pressure) || 0).toFixed(1)}kPa</td>
      <td class="px-6 py-4">
        <span class="font-bold text-[#18392B]">${batteryPercent.toFixed(0)}%</span>
      </td>
      <td class="px-6 py-4">
        ${getSignalIcon(rssiPercent)}
      </td>
      <td class="px-6 py-4 ${statusClass}">${statusText}</td>
    `;
    
    fragment.appendChild(row);
  });
  
  tbody.appendChild(fragment);
}
// ── EXCEL (XLSX) EXPORT ──
async function exportExcelLogs() {
  const filtered = getFilteredLogs();
  if (!filtered.length) {
    alert('No logs available for export.');
    return;
  }

  // Ensure ExcelJS is loaded
  if (typeof ExcelJS === 'undefined') {
    alert('ExcelJS library is loading. Please try again in a moment.');
    return;
  }

  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'EcoTrack';
  workbook.created = new Date();
  
  const sheet = workbook.addWorksheet('Sensor Logs');
  
  // 1. Add Title
  sheet.mergeCells('A1:L1');
  const titleCell = sheet.getCell('A1');
  titleCell.value = 'EcoTrack Telemetry Report';
  titleCell.font = { name: 'Calibri', size: 16, bold: true, color: { argb: 'FFFFFFFF' } };
  titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0B291D' } };
  titleCell.alignment = { vertical: 'middle', horizontal: 'center' };
  
  // 2. Add Meta Information (Export Date, Sensor Filter)
  const exportDateStr = new Date().toLocaleString('en-US', { dateStyle: 'long', timeStyle: 'short' });
  sheet.mergeCells('A2:L2');
  const metaCell1 = sheet.getCell('A2');
  metaCell1.value = `Exported on: ${exportDateStr}`;
  metaCell1.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FF000000' } };
  
  const sensorFilterLabel = currentNodeFilter ? (sensorNameMap[currentNodeFilter] || currentNodeFilter) : 'All Sensors';
  sheet.mergeCells('A3:L3');
  const metaCell2 = sheet.getCell('A3');
  metaCell2.value = `Sensor Filter: ${sensorFilterLabel}`;
  metaCell2.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FF000000' } };
  
  // Empty row for spacing
  sheet.getRow(4).height = 15;

  // 3. Add Summary Statistics Table
  const stats = calculateStats();
  const energyValueEl = document.getElementById('energyConsumption');
  const energyValue = energyValueEl ? energyValueEl.textContent.trim() : 'N/A';

  const summaryHeaders = ['TOTAL RECORDS', 'AVG TEMPERATURE', 'AVG AIRFLOW PRESSURE', 'PREDICTED ENERGY', 'ONLINE SENSORS'];
  const summaryRowHeaders = sheet.getRow(5);
  summaryRowHeaders.values = summaryHeaders;
  
  summaryRowHeaders.eachCell((cell) => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF10B981' } }; // Green
    cell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FF0B291D' } },
      left: { style: 'thin', color: { argb: 'FF0B291D' } },
      bottom: { style: 'thin', color: { argb: 'FF0B291D' } },
      right: { style: 'thin', color: { argb: 'FF0B291D' } }
    };
    cell.alignment = { vertical: 'middle', horizontal: 'center' };
  });

  const summaryValues = [
    stats.totalRecords, 
    stats.avgTemp !== '--' ? `${stats.avgTemp} °C` : '--',
    stats.avgPressure !== '--' ? `${stats.avgPressure} kPa` : '--',
    energyValue,
    stats.onlineNodes
  ];
  const summaryRowValues = sheet.getRow(6);
  summaryRowValues.values = summaryValues;
  
  summaryRowValues.eachCell((cell) => {
    cell.font = { name: 'Calibri', size: 12, bold: true, color: { argb: 'FF000000' } };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FFCCCCCC' } },
      left: { style: 'thin', color: { argb: 'FFCCCCCC' } },
      bottom: { style: 'thin', color: { argb: 'FFCCCCCC' } },
      right: { style: 'thin', color: { argb: 'FFCCCCCC' } }
    };
    cell.alignment = { vertical: 'middle', horizontal: 'center' };
  });

  sheet.getRow(7).height = 15; // Spacer

  // 4. Define Data Table Headers
  const dataHeaders = [
    'Timestamp', 'Sensor Name', 'Building', 'Floor', 'Room', 
    'Attached Aircon Type', 'Aircon State', 'Temperature (°C)', 
    'Airflow Pressure (kPa)', 'Battery Level (%)', 'RSSI (dBm)', 'Status'
  ];
  
  const headerRow = sheet.getRow(8);
  headerRow.values = dataHeaders;
  
  // Style headers
  headerRow.eachCell((cell) => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF10B981' } }; // Green
    cell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FF0B291D' } },
      left: { style: 'thin', color: { argb: 'FF0B291D' } },
      bottom: { style: 'thin', color: { argb: 'FF0B291D' } },
      right: { style: 'thin', color: { argb: 'FF0B291D' } }
    };
    cell.alignment = { vertical: 'middle', horizontal: 'center' };
  });

  // 5. Add Data Rows
  filtered.forEach((log) => {
    const loc = locationMap[log.nodeId] || { buildingName: 'Unknown', floorName: 'Unknown', roomName: 'Unknown' };
    const sName = sensorNameMap[log.nodeId] || log.nodeId;
    const acType = globalAirconMap[log.nodeId] || 'Split Type (Inverter)';
    
    const ts = new Date(log.timestamp).toLocaleString();
    let acState = 'ACTIVE COOLING';
    const temp = Number(log.temperature) || 0;
    if (temp >= 28) acState = 'OFF';
    else if (temp >= 26) acState = 'FAN ONLY';
    if (String(log.status).toLowerCase() !== 'online') acState = 'OFF';

    const row = sheet.addRow([
      ts, sName, loc.buildingName, loc.floorName, loc.roomName,
      acType, acState, log.temperature, log.pressure, log.battery, log.rssi, log.status.toUpperCase()
    ]);
    
    // Style Data Rows
    row.eachCell((cell) => {
      cell.font = { name: 'Calibri', size: 11, color: { argb: 'FF000000' } }; // Black text
      cell.border = {
        top: { style: 'thin', color: { argb: 'FFCCCCCC' } },
        left: { style: 'thin', color: { argb: 'FFCCCCCC' } },
        bottom: { style: 'thin', color: { argb: 'FFCCCCCC' } },
        right: { style: 'thin', color: { argb: 'FFCCCCCC' } }
      };
      // Center align specific columns
      if ([8, 9, 10, 11, 12].includes(cell.col)) {
        cell.alignment = { horizontal: 'center' };
      }
    });
  });

  // 6. Auto-fit columns based on text length
  sheet.columns.forEach((column, i) => {
    let maxLength = 0;
    // Skip checking title and meta rows, start from header row (row index 5 and 8)
    column.eachCell({ includeEmpty: true }, (cell, rowNumber) => {
      if (rowNumber === 5 || rowNumber === 6 || rowNumber >= 8) {
        const columnLength = cell.value ? cell.value.toString().length : 10;
        if (columnLength > maxLength) {
          maxLength = columnLength;
        }
      }
    });
    // Add padding to max length, with a maximum limit to prevent excessively wide columns
    column.width = Math.min(Math.max(maxLength + 2, 12), 40);
  });

  // Generate blob and download
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  
  const link = document.createElement('a');
  const dateRangeStr = getDateRangeText().replace(/ /g, '_').replace(/,/g, '');
  const url = URL.createObjectURL(blob);
  
  link.setAttribute('href', url);
  link.setAttribute('download', `EcoTrack_Logs_${dateRangeStr}.xlsx`);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

async function exportLogs() {
  const filtered = getFilteredLogs();

  if (filtered.length === 0) {
    alert('No data to export');
    return;
  }

  try {
    // ── DESIGN CONSTANTS ──────────────────────────────────────────────
    const DARK_GREEN  = [11, 41, 29];
    const ACCENT      = [16, 185, 129];
    const WHITE       = [255, 255, 255];
    const LIGHT_GRAY  = [249, 250, 251];
    const DARK_TEXT   = [24, 57, 43];
    const MARGIN      = 14;

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    const pageW = doc.internal.pageSize.getWidth();
    const pageH = doc.internal.pageSize.getHeight();
    const generatedAt = new Date();
    const generatedStr = generatedAt.toLocaleString('en-US', {
      year: 'numeric', month: 'long', day: 'numeric',
      hour: '2-digit', minute: '2-digit', second: '2-digit'
    });
    const dateRangeText = getDateRangeText();
    const periodLabel = currentPeriod.charAt(0).toUpperCase() + currentPeriod.slice(1);
    const sensorFilterLabel = currentNodeFilter
      ? (sensorNameMap[currentNodeFilter] || currentNodeFilter)
      : 'All Sensors';

    // ── HELPER: Compute log row values ────────────────────────────────
    const logRow = (log) => {
      const ts = new Date(log.timestamp).toLocaleString();
      const loc = locationMap[log.nodeId] || { roomName: 'Unknown', floorName: 'Unknown', buildingName: 'Unknown' };
      const name = sensorNameMap[log.nodeId] || log.nodeId;
      const acType = globalAirconMap[log.nodeId] || 'Split Type (Inverter)';
      const temp = Number(log.temperature) || 0;
      const pres = Number(log.pressure) || 0;
      const batV = parseFloat(log.battery);
      const batP = Math.max(0, Math.min(100, ((batV - 3.0) / (4.7 - 3.0)) * 100));
      const rssiV = parseInt(log.rssi);
      const rssiP = Math.min(100, Math.max(0, ((rssiV + 120) / 120) * 100));
      let ac = 'ACTIVE COOLING';
      if (temp >= 28) ac = 'OFF';
      else if (temp >= 26) ac = 'FAN ONLY';
      if (log.status !== 'online') ac = 'OFF';
      const status = log.status.charAt(0).toUpperCase() + log.status.slice(1);
      return { ts, name, building: loc.buildingName, floor: loc.floorName,
               room: loc.roomName, type: acType, ac, temp, pres, batP, rssiP, status };
    };

    // ── HELPER: Add header & footer on EVERY page ─────────────────────
    function addHeaderFooter() {
      const totalPages = doc.internal.getNumberOfPages();
      for (let i = 1; i <= totalPages; i++) {
        doc.setPage(i);
        // Header
        doc.setDrawColor(...ACCENT);
        doc.setLineWidth(0.7);
        doc.line(MARGIN, 10, pageW - MARGIN, 10);
        doc.setFontSize(8);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(...DARK_TEXT);
        doc.text('EcoTrack Sensor Log Monitoring Report', MARGIN, 8);
        doc.text(generatedStr, pageW - MARGIN, 8, { align: 'right' });
        // Footer
        doc.line(MARGIN, pageH - 10, pageW - MARGIN, pageH - 10);
        doc.text('Generated by EcoTrack Monitoring System', MARGIN, pageH - 6);
        doc.text(`Page ${i} of ${totalPages}`, pageW - MARGIN, pageH - 6, { align: 'right' });
      }
    }

    // ── HELPER: Add table explanation note ─────────────────────────────
    function addTableExplanation(explanation, yPos) {
      if (!yPos && doc.lastAutoTable) yPos = doc.lastAutoTable.finalY;
      if (!yPos) return 0;
      doc.setFontSize(8);
      doc.setFont('helvetica', 'italic');
      doc.setTextColor(100, 100, 100);
      const splitText = doc.splitTextToSize('Note: ' + explanation, pageW - MARGIN * 2);
      doc.text(splitText, MARGIN, yPos + 5);
      return yPos + 5 + (splitText.length * 4);
    }

    // ── HELPER: Draw KPI card ─────────────────────────────────────────
    function drawKpiCard(x, y, w, h, label, value, topColor) {
      doc.setFillColor(...WHITE);
      doc.roundedRect(x, y, w, h, 2, 2, 'F');
      doc.setDrawColor(220, 220, 220);
      doc.roundedRect(x, y, w, h, 2, 2, 'S');
      // colored top bar
      doc.setFillColor(...topColor);
      doc.rect(x, y, w, 3, 'F');
      // value
      doc.setFontSize(16);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(...DARK_TEXT);
      doc.text(String(value), x + w / 2, y + 16, { align: 'center' });
      // label
      doc.setFontSize(8);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(120, 120, 120);
      doc.text(label, x + w / 2, y + 23, { align: 'center' });
    }

    // ── HELPER: Section title ─────────────────────────────────────────
    function sectionTitle(baseText, y) {
      const text = currentNodeFilter ? `${baseText} — ${sensorFilterLabel}` : baseText;
      doc.setFontSize(14);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(...DARK_TEXT);
      doc.text(text, MARGIN, y);
      doc.setDrawColor(...ACCENT);
      doc.setLineWidth(0.5);
      const textWidth = doc.getTextWidth(text);
      doc.line(MARGIN, y + 2, MARGIN + textWidth, y + 2);
      return y + 8;
    }

    // ── HELPER: Render Chart.js to data URL ───────────────────────────
    function renderChart(config, width, height) {
      return new Promise((resolve) => {
        const canvas = document.createElement('canvas');
        canvas.width = width || 700;
        canvas.height = height || 350;
        canvas.style.position = 'fixed';
        canvas.style.left = '-9999px';
        document.body.appendChild(canvas);
        const ctx = canvas.getContext('2d');
        config.options = config.options || {};
        config.options.animation = false;
        config.options.responsive = false;
        config.options.devicePixelRatio = 2;
        const chart = new Chart(ctx, config);
        setTimeout(() => {
          const dataUrl = canvas.toDataURL('image/png');
          chart.destroy();
          document.body.removeChild(canvas);
          resolve(dataUrl);
        }, 150);
      });
    }

    // ── Pre-compute common data ───────────────────────────────────────
    const stats = calculateStats();
    const { acOnRatio, hoursUsed } = getAcStateFeatures(filtered);
    const temps = filtered.map(l => Number(l.temperature) || 0);
    const pressures = filtered.map(l => Number(l.pressure) || 0);
    const batteries = filtered.map(l => {
      const v = parseFloat(l.battery);
      return Math.max(0, Math.min(100, ((v - 3.0) / (4.7 - 3.0)) * 100));
    });
    const rssis = filtered.map(l => {
      const v = parseInt(l.rssi);
      return Math.min(100, Math.max(0, ((v + 120) / 120) * 100));
    });

    let acActive = 0, acFan = 0, acOff = 0, onlineCount = 0, offlineCount = 0;
    filtered.forEach(l => {
      const t = Number(l.temperature) || 0;
      let ac = 'ACTIVE COOLING';
      if (t >= 28) ac = 'OFF';
      else if (t >= 26) ac = 'FAN ONLY';
      if (l.status !== 'online') ac = 'OFF';
      if (ac === 'ACTIVE COOLING') acActive++;
      else if (ac === 'FAN ONLY') acFan++;
      else acOff++;
      if (l.status === 'online') onlineCount++;
      else offlineCount++;
    });

    const uniqueNodes = new Set(filtered.map(l => l.nodeId));
    const onlineNodes = new Set(filtered.filter(l => l.status === 'online').map(l => l.nodeId));
    const offlineNodes = new Set([...uniqueNodes].filter(n => !onlineNodes.has(n)));

    const avgBat = batteries.length ? (batteries.reduce((a, b) => a + b, 0) / batteries.length) : 0;
    const avgRssi = rssis.length ? (rssis.reduce((a, b) => a + b, 0) / rssis.length) : 0;

    // ══════════════════════════════════════════════════════════════════
    // PAGE 1 — COVER PAGE
    // ══════════════════════════════════════════════════════════════════
    // Green accent band at top
    doc.setFillColor(...DARK_GREEN);
    doc.rect(0, 0, pageW, 4, 'F');
    doc.setFillColor(...ACCENT);
    doc.rect(0, 4, pageW, 2, 'F');

    // Title block
    doc.setFontSize(32);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...DARK_TEXT);
    doc.text('EcoTrack Sensor Log', pageW / 2, 55, { align: 'center' });
    doc.text('Monitoring Report', pageW / 2, 68, { align: 'center' });

    doc.setFontSize(11);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 100, 100);
    const subtitleLines = doc.splitTextToSize(
      'This report provides a comprehensive summary of sensor telemetry data collected by the EcoTrack Monitoring System, including environmental readings, energy predictions, and visual analytics for the selected monitoring period.',
      pageW - 80
    );
    doc.text(subtitleLines, pageW / 2, 82, { align: 'center' });

    // Report information table
    doc.autoTable({
      startY: 105,
      margin: { left: 70, right: 70 },
      theme: 'plain',
      styles: { fontSize: 10, cellPadding: 5, textColor: DARK_TEXT },
      headStyles: { fillColor: DARK_GREEN, textColor: WHITE, fontStyle: 'bold', fontSize: 10 },
      body: [
        ['Report Generated', generatedStr],
        ['Monitoring Period', dateRangeText],
        ['Report Type', periodLabel],
        ['Selected Sensor Filter', sensorFilterLabel],
        ['Generated By', 'EcoTrack Monitoring System']
      ],
      head: [['Field', 'Details']],
      columnStyles: { 0: { fontStyle: 'bold', cellWidth: 60 } }
    });
    addTableExplanation('This table provides an overview of the report parameters including the monitoring period, report type, and sensor filter applied during generation.');

    // ══════════════════════════════════════════════════════════════════
    // PAGE 2 — SENSOR LOCATION DETAILS
    // ══════════════════════════════════════════════════════════════════
    doc.addPage();
    let curY = sectionTitle('Sensor Location Details', 20);

    const sensorRows = [];
    uniqueNodes.forEach(nid => {
      const loc = locationMap[nid] || { buildingName: 'Unknown', floorName: 'Unknown', roomName: 'Unknown' };
      const lastLog = filtered.filter(l => l.nodeId === nid).sort((a, b) => b.timestamp - a.timestamp)[0];
      const monitorStatus = lastLog ? (lastLog.status === 'online' ? 'Active' : 'Inactive') : 'Unknown';
      const sensorStatus = lastLog ? (lastLog.status.charAt(0).toUpperCase() + lastLog.status.slice(1)) : 'Unknown';
      sensorRows.push([
        sensorNameMap[nid] || nid,
        nid,
        loc.buildingName,
        loc.floorName,
        loc.roomName,
        globalAirconMap[nid] || 'Split Type (Inverter)',
        monitorStatus,
        sensorStatus
      ]);
    });

    doc.autoTable({
      startY: curY,
      margin: { left: MARGIN, right: MARGIN },
      head: [['Sensor Name', 'Sensor ID', 'Building', 'Floor', 'Room', 'Attached Aircon Type', 'Monitoring Status', 'Sensor Status']],
      body: sensorRows,
      theme: 'plain',
      styles: { fontSize: 9, cellPadding: 4, textColor: DARK_TEXT, lineColor: ACCENT, lineWidth: 0.1 },
      headStyles: { fillColor: DARK_GREEN, textColor: WHITE, fontStyle: 'bold', fontSize: 9, cellPadding: 5 },
      alternateRowStyles: { fillColor: LIGHT_GRAY },
      didParseCell: function(data) {
        if (data.section === 'body' && data.column.index === 6) {
          data.cell.styles.textColor = data.cell.raw === 'Online' ? ACCENT : [239, 68, 68];
          data.cell.styles.fontStyle = 'bold';
        }
      }
    });
    addTableExplanation('This table outlines the physical installation locations, attached aircon type, and current operational status for all tracked sensors in the system.');

    // ══════════════════════════════════════════════════════════════════
    // PAGE 3 — MONITORING SUMMARY (KPI CARDS)
    // ══════════════════════════════════════════════════════════════════
    doc.addPage();
    curY = sectionTitle('Monitoring Summary', 20);

    const energyText = document.getElementById('energyConsumption')?.textContent || '-- kWh';
    const activeCoolHrs = filtered.length > 0
      ? ((acActive / filtered.length) * hoursUsed).toFixed(1)
      : '0.0';

    const cardW = 60; const cardH = 30; const gap = 7;
    const startX = MARGIN;

    // Row 1 — 4 cards
    const row1 = [
      { label: 'Total Records', value: stats.totalRecords, color: ACCENT },
      { label: 'Avg Temperature', value: stats.avgTemp === '--' ? '--' : stats.avgTemp + '°C', color: ACCENT },
      { label: 'Avg Airflow Pressure', value: stats.avgPressure === '--' ? '--' : stats.avgPressure + ' kPa', color: ACCENT },
      { label: 'Energy Consumption', value: energyText, color: [234, 179, 8] }
    ];
    row1.forEach((c, i) => drawKpiCard(startX + i * (cardW + gap), curY, cardW, cardH, c.label, c.value, c.color));
    curY += cardH + gap;

    // Row 2 — 4 cards
    const row2 = [
      { label: 'Online Sensors', value: onlineNodes.size, color: ACCENT },
      { label: 'Offline Sensors', value: offlineNodes.size, color: [239, 68, 68] },
      { label: 'Avg Battery %', value: avgBat.toFixed(1) + '%', color: ACCENT },
      { label: 'Avg RSSI %', value: avgRssi.toFixed(1) + '%', color: ACCENT }
    ];
    row2.forEach((c, i) => drawKpiCard(startX + i * (cardW + gap), curY, cardW, cardH, c.label, c.value, c.color));
    curY += cardH + gap;

    // Row 3 — 2 cards
    const row3 = [
      { label: 'Active Cooling Duration', value: activeCoolHrs + ' hrs', color: [59, 130, 246] },
      { label: 'Total Runtime Hours', value: hoursUsed.toFixed(1) + ' hrs', color: DARK_GREEN }
    ];
    row3.forEach((c, i) => drawKpiCard(startX + i * (cardW + gap), curY, cardW, cardH, c.label, c.value, c.color));

    // ══════════════════════════════════════════════════════════════════
    // PAGE 4 — INITIAL & FINAL SENSOR READINGS
    // ══════════════════════════════════════════════════════════════════
    doc.addPage();
    curY = sectionTitle('Initial & Final Sensor Readings', 20);

    const sorted = [...filtered].sort((a, b) => a.timestamp - b.timestamp);
    const firstLog = sorted[0];
    const lastLog = sorted[sorted.length - 1];

    function readingTable(log, title, startY) {
      const r = logRow(log);
      doc.setFontSize(11);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(...DARK_TEXT);
      doc.text(title, MARGIN, startY);
      doc.autoTable({
        startY: startY + 3,
        margin: { left: MARGIN, right: MARGIN },
        theme: 'plain',
        styles: { fontSize: 9, cellPadding: 4, textColor: DARK_TEXT, lineColor: ACCENT, lineWidth: 0.1 },
        headStyles: { fillColor: DARK_GREEN, textColor: WHITE, fontStyle: 'bold' },
        head: [['Timestamp', 'Sensor', 'Building', 'Floor', 'Room', 'Attached Aircon Type', 'AC State', 'Temp', 'Pressure', 'Battery', 'RSSI', 'Status']],
        body: [[r.ts, r.name, r.building, r.floor, r.room, r.type, r.ac,
                r.temp.toFixed(1) + '°C', r.pres.toFixed(1) + ' kPa',
                r.batP.toFixed(0) + '%', r.rssiP.toFixed(0) + '%', r.status]]
      });
      const noteY = addTableExplanation('This table displays a snapshot of sensor telemetry at the specified timestamp, including environmental conditions, attached aircon type, AC state, and sensor health metrics.');
      return noteY + 5;
    }

    curY = readingTable(firstLog, 'First Recorded Reading', curY);
    readingTable(lastLog, 'Last Recorded Reading', curY);

    // ══════════════════════════════════════════════════════════════════
    // PAGE 5 — SENSOR AGGREGATION SUMMARY
    // ══════════════════════════════════════════════════════════════════
    doc.addPage();
    let curY5 = sectionTitle('Sensor Aggregation Summary', 20);

    const sensorAggMap = {};
    filtered.forEach(log => {
      const sName = sensorNameMap[log.nodeId] || log.nodeId;
      if (!sensorAggMap[sName]) {
        sensorAggMap[sName] = { name: sName, temps: [], press: [], acOn: 0, count: 0 };
      }
      sensorAggMap[sName].temps.push(log.temperature);
      sensorAggMap[sName].press.push(log.pressure);
      if (log.acState === 'ACTIVE COOLING') sensorAggMap[sName].acOn++;
      sensorAggMap[sName].count++;
    });

    const summaryBody = Object.values(sensorAggMap).map(s => {
      const avgTemp = s.temps.reduce((a, b) => a + b, 0) / s.temps.length;
      const maxTemp = Math.max(...s.temps);
      const avgPres = s.press.reduce((a, b) => a + b, 0) / s.press.length;
      const acRatio = (s.acOn / s.count) * 100;
      return [
        s.name,
        avgTemp.toFixed(1) + '°C',
        maxTemp.toFixed(1) + '°C',
        avgPres.toFixed(1) + ' kPa',
        acRatio.toFixed(0) + '%',
        s.count.toString()
      ];
    });

    doc.autoTable({
      startY: curY5,
      margin: { left: MARGIN, right: MARGIN },
      head: [['Sensor Name', 'Average Temp', 'Peak Temp', 'Average Pressure', 'AC Active (%)', 'Total Readings']],
      body: summaryBody,
      theme: 'plain',
      styles: { fontSize: 9, cellPadding: 4, textColor: DARK_TEXT, lineColor: ACCENT, lineWidth: 0.1 },
      headStyles: { fillColor: DARK_GREEN, textColor: WHITE, fontStyle: 'bold', fontSize: 9, cellPadding: 5 },
      alternateRowStyles: { fillColor: LIGHT_GRAY }
    });
    addTableExplanation('This table provides an aggregated summary of environmental metrics and AC utilization for each individual sensor over the selected period. Raw granular data is available via the Excel export function.');

    // ══════════════════════════════════════════════════════════════════
    // NEXT PAGE — ENVIRONMENTAL ANALYSIS
    // ══════════════════════════════════════════════════════════════════
    doc.addPage();
    curY = sectionTitle('Environmental Analysis', 20);

    const minTemp = Math.min(...temps);
    const maxTemp = Math.max(...temps);
    const avgTempVal = temps.reduce((a, b) => a + b, 0) / temps.length;
    const minPres = Math.min(...pressures);
    const maxPres = Math.max(...pressures);
    const avgPresVal = pressures.reduce((a, b) => a + b, 0) / pressures.length;

    // Temperature Analysis
    doc.autoTable({
      startY: curY,
      margin: { left: MARGIN, right: pageW / 2 + 5 },
      head: [['Temperature Analysis', 'Value']],
      body: [
        ['Average Temperature', avgTempVal.toFixed(1) + '°C'],
        ['Minimum Temperature', minTemp.toFixed(1) + '°C'],
        ['Maximum Temperature', maxTemp.toFixed(1) + '°C']
      ],
      theme: 'plain',
      styles: { fontSize: 9, cellPadding: 4, textColor: DARK_TEXT, lineColor: ACCENT, lineWidth: 0.1 },
      headStyles: { fillColor: DARK_GREEN, textColor: WHITE, fontStyle: 'bold' },
      alternateRowStyles: { fillColor: LIGHT_GRAY }
    });
    addTableExplanation('This table summarizes the minimum, maximum, and average recorded temperatures during the selected monitoring period.');

    // Airflow Pressure Analysis
    doc.autoTable({
      startY: curY,
      margin: { left: pageW / 2 + 5, right: MARGIN },
      head: [['Airflow Pressure Analysis', 'Value']],
      body: [
        ['Average Pressure', avgPresVal.toFixed(1) + ' kPa'],
        ['Minimum Pressure', minPres.toFixed(1) + ' kPa'],
        ['Maximum Pressure', maxPres.toFixed(1) + ' kPa']
      ],
      theme: 'plain',
      styles: { fontSize: 9, cellPadding: 4, textColor: DARK_TEXT, lineColor: ACCENT, lineWidth: 0.1 },
      headStyles: { fillColor: DARK_GREEN, textColor: WHITE, fontStyle: 'bold' },
      alternateRowStyles: { fillColor: LIGHT_GRAY }
    });
    addTableExplanation('This table summarizes the airflow pressure extremes and average for the selected monitoring period.');

    const envTableEnd = Math.max(doc.lastAutoTable.finalY, doc.previousAutoTable ? doc.previousAutoTable.finalY : 0) + 10;

    // Operational Analysis
    doc.autoTable({
      startY: envTableEnd,
      margin: { left: MARGIN, right: MARGIN },
      head: [['Operational Analysis', 'Count']],
      body: [
        ['Active Cooling Events', acActive],
        ['Fan Only Events', acFan],
        ['AC Off Events', acOff],
        ['Online Events', onlineCount],
        ['Offline Events', offlineCount]
      ],
      theme: 'plain',
      styles: { fontSize: 9, cellPadding: 4, textColor: DARK_TEXT, lineColor: ACCENT, lineWidth: 0.1 },
      headStyles: { fillColor: DARK_GREEN, textColor: WHITE, fontStyle: 'bold' },
      alternateRowStyles: { fillColor: LIGHT_GRAY }
    });
    addTableExplanation('This table quantifies the number of events recorded in each operational state: Active Cooling, Fan Only, AC Off, Online, and Offline.');

    let afterOps = doc.lastAutoTable.finalY + 8;
    doc.setFontSize(9);
    doc.setFont('helvetica', 'italic');
    doc.setTextColor(100, 100, 100);
    const interpText = `Temperature ranged from ${minTemp.toFixed(1)}°C to ${maxTemp.toFixed(1)}°C (avg ${avgTempVal.toFixed(1)}°C). ` +
      `Airflow pressure ranged from ${minPres.toFixed(1)} kPa to ${maxPres.toFixed(1)} kPa. ` +
      `Active cooling was engaged for ${acActive} out of ${filtered.length} events (${((acActive / filtered.length) * 100).toFixed(1)}%).`;
    const interpLines = doc.splitTextToSize(interpText, pageW - MARGIN * 2);
    doc.text(interpLines, MARGIN, afterOps);

    // ══════════════════════════════════════════════════════════════════
    // NEXT PAGES — VISUAL ANALYTICS (Charts)
    // ══════════════════════════════════════════════════════════════════
    const chartLabels = filtered.map((l, i) => {
      if (filtered.length <= 30) {
        return l.timestamp.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
      }
      // sample labels for readability
      return i % Math.ceil(filtered.length / 20) === 0
        ? l.timestamp.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit' })
        : '';
    });

    const lineOpts = (label, data, color) => ({
      type: 'line',
      data: {
        labels: chartLabels,
        datasets: [{
          label, data, borderColor: color, backgroundColor: color + '33',
          fill: true, tension: 0.3, pointRadius: filtered.length > 50 ? 0 : 2, borderWidth: 2
        }]
      },
      options: {
        plugins: { legend: { display: true }, title: { display: true, text: label, font: { size: 16 } } },
        scales: { x: { ticks: { maxRotation: 45, autoSkip: true, maxTicksLimit: 15 } } }
      }
    });

    const doughnutOpts = (label, labels, data, colors) => ({
      type: 'doughnut',
      data: { labels, datasets: [{ data, backgroundColor: colors, borderWidth: 2, borderColor: '#fff' }] },
      options: {
        plugins: {
          legend: { display: true, position: 'bottom' },
          title: { display: true, text: label, font: { size: 16 } }
        }
      }
    });

    const getDynLabel = (lbl) => currentNodeFilter ? `${lbl} — ${sensorFilterLabel}` : lbl;

    // Render all 6 charts
    const [tempChart, presChart, batChart, rssiChart, acChart, statusChart] = await Promise.all([
      renderChart(lineOpts(getDynLabel('Temperature Trend Over Time (°C)'), temps, '#10b981'), 700, 350),
      renderChart(lineOpts(getDynLabel('Airflow Pressure Trend Over Time (kPa)'), pressures, '#3b82f6'), 700, 350),
      renderChart(lineOpts(getDynLabel('Battery Level Trend (%)'), batteries, '#f59e0b'), 700, 350),
      renderChart(lineOpts(getDynLabel('RSSI Signal Strength Trend (%)'), rssis, '#8b5cf6'), 700, 350),
      renderChart(doughnutOpts(getDynLabel('Aircon State Distribution'),
        ['Active Cooling', 'Fan Only', 'Off'], [acActive, acFan, acOff],
        ['#10b981', '#f59e0b', '#ef4444']), 500, 400),
      renderChart(doughnutOpts(getDynLabel('Sensor Status Distribution'),
        ['Online', 'Offline'], [onlineCount, offlineCount],
        ['#10b981', '#ef4444']), 500, 400)
    ]);

    // Charts page 1 — line charts (2 per page)
    const chartPairs = [
      [{ img: tempChart, title: getDynLabel('Temperature Trend Over Time') }, { img: presChart, title: getDynLabel('Airflow Pressure Trend Over Time') }],
      [{ img: batChart, title: getDynLabel('Battery Level Trend') }, { img: rssiChart, title: getDynLabel('RSSI Signal Strength Trend') }]
    ];

    for (const pair of chartPairs) {
      doc.addPage();
      sectionTitle('Visual Analytics', 20);
      const chartW = (pageW - MARGIN * 2 - 10) / 2;
      const chartH = chartW * 0.55;
      pair.forEach((ch, idx) => {
        const x = MARGIN + idx * (chartW + 10);
        doc.setFontSize(9);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(...DARK_TEXT);
        doc.text(ch.title, x + chartW / 2, 30, { align: 'center' });
        doc.addImage(ch.img, 'PNG', x, 33, chartW, chartH);
      });
    }

    // Charts page 3 — doughnut charts
    doc.addPage();
    sectionTitle('Visual Analytics — Distribution', 20);
    const doughW = (pageW - MARGIN * 2 - 10) / 2;
    const doughH = doughW * 0.65;
    doc.addImage(acChart, 'PNG', MARGIN, 32, doughW, doughH);
    doc.addImage(statusChart, 'PNG', MARGIN + doughW + 10, 32, doughW, doughH);

    // ══════════════════════════════════════════════════════════════════
    // NEXT PAGE — PREDICTIVE ANALYTICS
    // ══════════════════════════════════════════════════════════════════
    doc.addPage();
    curY = sectionTitle('Predictive Analytics', 20);

    let predKwh = 'Unavailable';
    let predRate = 'Unavailable';
    let predModel = (ALGO_TO_MODEL[selectedAlgorithm] || 'random_forest').replace(/_/g, ' ');
    predModel = predModel.charAt(0).toUpperCase() + predModel.slice(1);

    try {
      const avgT = parseFloat(stats.avgTemp);
      const avgP = parseFloat(stats.avgPressure);
      if (!isNaN(avgT) && !isNaN(avgP)) {
        const res = await fetch(`${BACKEND_URL}/api/predict-energy`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: ALGO_TO_MODEL[selectedAlgorithm] || 'random_forest',
            avg_temp: avgT,
            avg_pressure: avgP,
            period: currentPeriod,
            ac_on_ratio: acOnRatio,
            hours_used: hoursUsed
          })
        });
        if (res.ok) {
          const data = await res.json();
          predKwh = data.kwh + ' kWh';
          predRate = hoursUsed > 0 ? (data.kwh / hoursUsed).toFixed(2) + ' kW/h' : 'N/A';
        }
      }
    } catch (_) { /* prediction unavailable */ }

    doc.autoTable({
      startY: curY,
      margin: { left: MARGIN, right: MARGIN },
      head: [['Metric', 'Value']],
      body: [
        ['Prediction Model', predModel],
        ['Predicted Energy Consumption', predKwh],
        ['Estimated Consumption Rate', predRate]
      ],
      theme: 'plain',
      styles: { fontSize: 10, cellPadding: 5, textColor: DARK_TEXT, lineColor: ACCENT, lineWidth: 0.1 },
      headStyles: { fillColor: DARK_GREEN, textColor: WHITE, fontStyle: 'bold' },
      alternateRowStyles: { fillColor: LIGHT_GRAY },
      columnStyles: { 0: { fontStyle: 'bold', cellWidth: 80 } }
    });
    addTableExplanation('This table displays AI-driven energy consumption predictions based on historical sensor patterns including temperature, pressure, AC on-ratio, and runtime hours.');

    let predEndY = doc.lastAutoTable.finalY + 8;
    doc.setFontSize(9);
    doc.setFont('helvetica', 'italic');
    doc.setTextColor(100, 100, 100);
    const predInterp = predKwh !== 'Unavailable'
      ? `The ${predModel} model estimates an energy consumption of ${predKwh} for the current monitoring period (${dateRangeText}), translating to a rate of approximately ${predRate}. This prediction accounts for average temperature, pressure, AC on-ratio, and runtime hours.`
      : 'Prediction is currently unavailable. Ensure the Flask backend prediction API is running and accessible.';
    doc.text(doc.splitTextToSize(predInterp, pageW - MARGIN * 2), MARGIN, predEndY);

    // ══════════════════════════════════════════════════════════════════
    // EXTRA SECTIONS (Installation, Rules Compliance, Energy Ranking)
    // ══════════════════════════════════════════════════════════════════
    await addExtraPdfSections(doc, filtered, locationMap, sensorNameMap, globalAirconMap, globalInstallDateMap, pageW, MARGIN, addHeaderFooter, sectionTitle, addTableExplanation, DARK_GREEN, ACCENT, WHITE, LIGHT_GRAY, DARK_TEXT, currentPeriod, ALGO_TO_MODEL, selectedAlgorithm);

    // ══════════════════════════════════════════════════════════════════
    // LAST PAGE — EXECUTIVE SUMMARY
    // ══════════════════════════════════════════════════════════════════
    doc.addPage();
    curY = sectionTitle('Executive Summary', 20);

    const totalSensors = uniqueNodes.size;
    const onlinePct = totalSensors > 0 ? ((onlineNodes.size / totalSensors) * 100).toFixed(0) : 0;
    const tempStability = (maxTemp - minTemp) <= 5 ? 'stable' : 'showing significant variation';
    const presStability = (maxPres - minPres) <= 20 ? 'within normal range' : 'showing notable fluctuations';
    const acEfficiency = acActive > acOff ? 'predominantly in active cooling mode' : 'mostly in standby/off mode';
    const batteryHealth = avgBat >= 60 ? 'healthy' : avgBat >= 30 ? (currentNodeFilter ? 'moderate — consider replacement soon' : 'moderate — consider replacements soon') : 'critically low — immediate attention needed';
    const signalQuality = avgRssi >= 60 ? 'strong' : avgRssi >= 30 ? 'acceptable but could be improved' : (currentNodeFilter ? 'poor — consider repositioning the sensor' : 'poor — consider repositioning sensors');

    const perfText = currentNodeFilter
      ? `The sensor ${sensorFilterLabel} was monitored during the ${periodLabel.toLowerCase()} period (${dateRangeText}). It was ${onlineNodes.size > 0 ? 'online' : 'offline'} at its most recent reading, producing ${filtered.length} total telemetry records.`
      : `A total of ${totalSensors} sensor(s) were monitored during the ${periodLabel.toLowerCase()} period (${dateRangeText}). Of these, ${onlineNodes.size} (${onlinePct}%) were online at their most recent reading, producing ${filtered.length} total telemetry records.`;

    const acText = currentNodeFilter
      ? `The air conditioning unit was ${acEfficiency}, with ${acActive} active cooling events, ${acFan} fan-only events, and ${acOff} off events across the period. Active cooling accounted for ${((acActive / filtered.length) * 100).toFixed(1)}% of total events.`
      : `Air conditioning systems were ${acEfficiency}, with ${acActive} active cooling events, ${acFan} fan-only events, and ${acOff} off events across the period. Active cooling accounted for ${((acActive / filtered.length) * 100).toFixed(1)}% of total events.`;

    const batText = currentNodeFilter
      ? `The battery level for this sensor averages ${avgBat.toFixed(1)}% — assessed as ${batteryHealth}. The RSSI signal strength averages ${avgRssi.toFixed(1)}% — assessed as ${signalQuality}. ${offlineCount} offline event(s) were recorded.`
      : `Average battery level across all sensors is ${avgBat.toFixed(1)}% — assessed as ${batteryHealth}. Average RSSI signal strength is ${avgRssi.toFixed(1)}% — assessed as ${signalQuality}. ${offlineCount} offline event(s) were recorded.`;

    const execLines = [
      `OVERALL SENSOR PERFORMANCE`,
      perfText,
      ``,
      `ENVIRONMENTAL STABILITY`,
      `Temperature readings were ${tempStability}, ranging from ${minTemp.toFixed(1)}°C to ${maxTemp.toFixed(1)}°C with an average of ${avgTempVal.toFixed(1)}°C. Airflow pressure readings were ${presStability}, averaging ${avgPresVal.toFixed(1)} kPa.`,
      ``,
      `AC OPERATIONAL BEHAVIOR`,
      acText,
      ``,
      `SENSOR RELIABILITY`,
      batText
    ];

    doc.setFontSize(9.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...DARK_TEXT);
    const fullExecText = execLines.join('\n');
    const wrappedExec = doc.splitTextToSize(fullExecText, pageW - MARGIN * 2);
    wrappedExec.forEach((line, idx) => {
      // Bold section headers
      if (['OVERALL SENSOR PERFORMANCE', 'ENVIRONMENTAL STABILITY', 'AC OPERATIONAL BEHAVIOR',
           'SENSOR RELIABILITY'].includes(line.trim())) {
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(...ACCENT);
      } else {
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(...DARK_TEXT);
      }
      doc.text(line, MARGIN, curY + idx * 5.5);
    });

    // ── Apply headers & footers to all pages ──────────────────────────
    addHeaderFooter();

    // ── Save ──────────────────────────────────────────────────────────
    const dateStr = selectedDateKey || generatedAt.toISOString().split('T')[0];
    doc.save(`EcoTrack_SensorLog_Report_${currentPeriod}_${dateStr}.pdf`);

  } catch (error) {
    console.error('Could not export PDF:', error);
    alert('Failed to export PDF. See console for details.');
  }
}

// ── EXTRA PDF SECTIONS (Installation, Rules Compliance, Energy Ranking) ──
async function addExtraPdfSections(doc, filtered, locationMap, sensorNameMap, airconMap, installDateMap, pageW, MARGIN, addHeaderFooter, sectionTitle, addTableExplanation, DARK_GREEN, ACCENT, WHITE, LIGHT_GRAY, DARK_TEXT, currentPeriod, ALGO_TO_MODEL, selectedAlgorithm) {
  // 1. SENSOR INSTALLATION DIRECTORY
  doc.addPage();
  let curY = sectionTitle('Sensor Installation Directory', 20);
  
  const uniqueNodesMap = new Map();
  filtered.forEach(log => {
    if (!uniqueNodesMap.has(log.nodeId)) {
      const loc = locationMap[log.nodeId] || { buildingName: 'Unknown', floorName: 'Unknown', roomName: 'Unknown' };
      uniqueNodesMap.set(log.nodeId, {
        id: log.nodeId,
        name: sensorNameMap[log.nodeId] || log.nodeId,
        building: loc.buildingName,
        floor: loc.floorName,
        room: loc.roomName,
        acType: airconMap[log.nodeId] || 'Split Type (Inverter)',
        installDate: installDateMap[log.nodeId] || '-',
        status: log.status
      });
    }
  });

  const installationData = Array.from(uniqueNodesMap.values()).map(n => [
    n.building, n.floor, n.room, n.name, n.acType, n.installDate, n.status.toUpperCase()
  ]);

  installationData.sort((a, b) => {
    if (a[0] !== b[0]) return a[0].localeCompare(b[0]);
    if (a[1] !== b[1]) return a[1].localeCompare(b[1]);
    return a[2].localeCompare(b[2]);
  });

  doc.autoTable({
    startY: curY,
    margin: { left: MARGIN, right: MARGIN },
    head: [['Building', 'Floor', 'Room', 'Sensor Name', 'Attached Aircon Type', 'Install Date', 'Status']],
    body: installationData.length > 0 ? installationData : [['-', '-', '-', '-', '-', '-', '-']],
    theme: 'plain',
    styles: { fontSize: 8, cellPadding: 3, textColor: DARK_TEXT, lineColor: ACCENT, lineWidth: 0.1 },
    headStyles: { fillColor: DARK_GREEN, textColor: WHITE, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: LIGHT_GRAY },
    didParseCell: function(data) {
      if (data.section === 'body' && data.column.index === 6) {
        data.cell.styles.textColor = data.cell.raw === 'ONLINE' ? ACCENT : [239, 68, 68];
        data.cell.styles.fontStyle = 'bold';
      }
    }
  });
  addTableExplanation('This directory categorizes all sensors by their specific building, floor, and room assignments along with their attached aircon type and current online/offline status.');
  
  addHeaderFooter();

  // 2. RULE VIOLATION REPORT
  doc.addPage();
  curY = sectionTitle('Rule Violation Report', 20);
  
  let violationData = [];
  try {
    const notifs = await pb.collection('notifications').getFullList({ sort: '-created' });
    
    // Determine the time range for the current report to filter notifications
    let minT = 0, maxT = Date.now();
    if (filtered.length > 0) {
      const timestamps = filtered.map(l => l.timestamp.getTime());
      minT = Math.min(...timestamps);
      maxT = Math.max(...timestamps);
    }
    
    notifs.forEach(n => {
      // Basic time filtering based on the logs in the report
      let notifTime = Date.now();
      try {
        notifTime = new Date(`${n.date} ${n.time}`).getTime();
      } catch (e) {
        notifTime = new Date(n.created).getTime();
      }
      
      // If we have logs, only show notifications from the same time window
      if (filtered.length > 0 && (notifTime < minT || notifTime > maxT)) {
        return; 
      }
      
      let hardwareId = 'Unknown Sensor';
      let reason = n.content || '';
      
      // Parse the notification content which is usually "HardwareID|||Message"
      if (reason.includes('|||')) {
        const parts = reason.split('|||');
        hardwareId = parts[0];
        reason = parts.slice(1).join('|||'); // Join back in case message had |||
      } else if (sensorNameMap[n.room_id]) {
        // Fallback
        hardwareId = sensorNameMap[n.room_id];
      }
      
      // Map hardwareId to location using locationMap (which now has node.name mapped)
      const loc = locationMap[hardwareId] || { buildingName: 'Unknown', floorName: 'Unknown', roomName: 'Unknown' };
      
      // Apply the active sensor filter (currentNodeFilter stores the PocketBase ID)
      if (currentNodeFilter) {
        const expectedHardwareId = sensorNameMap[currentNodeFilter] || currentNodeFilter;
        if (hardwareId !== expectedHardwareId) {
          return; // Skip this notification since it doesn't match the selected sensor
        }
      }

      violationData.push([
        loc.buildingName, 
        loc.floorName, 
        loc.roomName, 
        hardwareId, 
        reason,
        `${n.date} ${n.time}`
      ]);
    });
  } catch (err) {
    console.warn('Failed to load notifications for PDF:', err);
  }

  // Sort chronologically (newest first)
  violationData.sort((a, b) => new Date(b[5]) - new Date(a[5]));

  if (violationData.length === 0) violationData = [['-', '-', '-', '-', 'No violations recorded during this period', '-']];

  doc.autoTable({
    startY: curY,
    margin: { left: MARGIN, right: MARGIN },
    head: [['Building', 'Floor', 'Room', 'Sensor', 'Violation Details', 'Date/Time']],
    body: violationData,
    theme: 'plain',
    styles: { fontSize: 8, cellPadding: 3, textColor: DARK_TEXT, lineColor: ACCENT, lineWidth: 0.1 },
    headStyles: { fillColor: DARK_GREEN, textColor: WHITE, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: LIGHT_GRAY },
    columnStyles: { 4: { cellWidth: 100 } } // Give the violation reason more space
  });
  addTableExplanation('This report outlines all rule violations and anomalies recorded during the monitoring period, pinpointing the specific sensor location and the exact conditions that triggered the alert.');

  addHeaderFooter();

  // 3. ENERGY CONSUMPTION RANKING
  doc.addPage();
  curY = sectionTitle('Energy Consumption Ranking', 20);

  const logsByRoomLoc = {};
  filtered.forEach(t => {
    const loc = locationMap[t.nodeId] || { buildingName: 'Unknown', floorName: 'Unknown', roomName: 'Unknown' };
    const roomKey = `${loc.buildingName}|||${loc.floorName}|||${loc.roomName}`;
    if (!logsByRoomLoc[roomKey]) logsByRoomLoc[roomKey] = [];
    logsByRoomLoc[roomKey].push(t);
  });

  const energyRankings = [];
  
  // Need to process sequentially to avoid overwhelming Flask backend if there are many rooms
  for (const roomKey in logsByRoomLoc) {
     const recs = logsByRoomLoc[roomKey];
     if (!recs || recs.length === 0) continue;
     
     let sumTemp = 0, sumPres = 0, acOnCount = 0;
     recs.forEach(r => {
        sumTemp += Number(r.temperature) || 0;
        sumPres += Number(r.pressure) || 0;
        let ac = 'ACTIVE COOLING';
        if (Number(r.temperature) >= 28) ac = 'OFF';
        if (r.status !== 'online') ac = 'OFF';
        if (ac !== 'OFF') acOnCount++;
     });
     
     const avgT = sumTemp / recs.length;
     const avgP = sumPres / recs.length;
     const acOnRatio = acOnCount / recs.length;
     
     const timestamps = recs.map(r => new Date(r.timestamp).getTime());
     const minT = Math.min(...timestamps);
     const maxT = Math.max(...timestamps);
     let hoursUsed = (maxT - minT) / (1000 * 60 * 60);
     if (hoursUsed === 0) hoursUsed = 1;
     
     let kwh = 0;
     try {
       const res = await fetch(`${BACKEND_URL}/api/predict-energy`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: ALGO_TO_MODEL[selectedAlgorithm] || 'random_forest',
            avg_temp: avgT,
            avg_pressure: avgP,
            period: currentPeriod,
            ac_on_ratio: acOnRatio,
            hours_used: hoursUsed
          })
       });
       if (res.ok) {
         const data = await res.json();
         kwh = data.kwh || 0;
       }
     } catch (e) { /* ignore */ }
     
     const parts = roomKey.split('|||');
     energyRankings.push({
       building: parts[0],
       floor: parts[1],
       room: parts[2],
       kwh: kwh
     });
  }

  energyRankings.sort((a, b) => b.kwh - a.kwh);
  
  let rankingBody = energyRankings.map((r, i) => [
     (i + 1).toString(), r.building, r.floor, r.room, r.kwh.toFixed(2) + ' kWh'
  ]);
  
  if (rankingBody.length === 0) rankingBody = [['-', '-', '-', '-', 'N/A']];

  doc.autoTable({
    startY: curY,
    margin: { left: MARGIN, right: MARGIN },
    head: [['Rank', 'Building', 'Floor', 'Room', 'Predicted kWh']],
    body: rankingBody,
    theme: 'plain',
    styles: { fontSize: 8, cellPadding: 3, textColor: DARK_TEXT, lineColor: ACCENT, lineWidth: 0.1 },
    headStyles: { fillColor: DARK_GREEN, textColor: WHITE, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: LIGHT_GRAY },
    columnStyles: { 0: { fontStyle: 'bold', textColor: ACCENT, halign: 'center' } }
  });
  addTableExplanation('This ranking orders rooms from highest to lowest predicted energy consumption (kWh) to help identify areas with the greatest potential for energy optimization.');

  addHeaderFooter();
}
