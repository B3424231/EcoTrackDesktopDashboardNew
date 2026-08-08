// ===== RULES ENGINE LOGIC =====

// Initialize PocketBase
const pb = new PocketBase('http://127.0.0.1:8090');

let rules = [];
let editingRuleId = null;
let rooms = {};
let nodes = {};
let buildings = {};
let floors = {};
let currentFilter = 'all';
let notifications = [];
let pendingDeleteRuleId = null;
let pendingDeleteAllRules = false;
let pendingDeleteNotificationId = null;
let pendingDeleteAllNotifications = false;
let isRulesNotifying = false;
let notifyTimerId = null;
const triggeredNotificationKeys = new Set();

document.addEventListener('DOMContentLoaded', async () => {
  await initializeRulesPage();
});

window.addEventListener('page:init', async () => {
  if (document.getElementById('notifyToggleBtn')) {
    await initializeRulesPage();
  }
});

function formatTime12h(timeStr) {
  if (!timeStr) return '';
  const parts = timeStr.split(':');
  if (parts.length < 2) return timeStr;
  let hour = parseInt(parts[0], 10);
  const minute = parts[1];
  const ampm = hour >= 12 ? 'PM' : 'AM';
  hour = hour % 12;
  hour = hour ? hour : 12;
  return `${String(hour).padStart(2, '0')}:${minute} ${ampm}`;
}

async function initializeRulesPage() {
  // Load rooms and nodes
  await loadRoomsAndNodes();
  
  // Setup event listeners
  document.getElementById('addRuleBtn').addEventListener('click', openRuleModal);
  document.getElementById('closeRuleModal').addEventListener('click', closeRuleModal);
  document.getElementById('closeRuleModalBtn').addEventListener('click', closeRuleModal);
  document.getElementById('saveRuleBtn').addEventListener('click', saveRule);
  document.getElementById('ruleType').addEventListener('change', onRuleTypeChange);
  document.getElementById('ruleBuilding').addEventListener('change', onBuildingSelected);
  document.getElementById('ruleFloor').addEventListener('change', onFloorSelected);
  document.getElementById('ruleRoom').addEventListener('change', onRoomSelected);
  
  const notifyBtn = document.getElementById('notifyToggleBtn');
  if (notifyBtn) {
    notifyBtn.addEventListener('click', toggleRuleNotifications);
    
    // Restore state from sessionStorage
    const isNotifying = sessionStorage.getItem('isRulesNotifying') === 'true';
    if (isNotifying) {
      isRulesNotifying = true;
      notifyBtn.className = 'mt-4 w-full px-4 py-2.5 bg-[#18392B] border-2 border-[#18392B] text-white rounded-[20px] text-sm font-bold transition-colors flex items-center justify-center gap-2 hover:bg-[#0b291d]';
      notifyBtn.innerHTML = `
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
        </svg>Notifying
      `;
      if (!notifyTimerId) {
        notifyTimerId = setInterval(() => syncTriggeredNotifications(true, true), 8000);
      }
    } else {
      isRulesNotifying = false;
    }
  }

  const clearRulesBtn = document.getElementById('clearRulesBtn');
  if (clearRulesBtn) clearRulesBtn.addEventListener('click', requestClearAllRules);
  
  // Filter buttons
  document.querySelectorAll('.ruleFilterBtn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      document.querySelectorAll('.ruleFilterBtn').forEach(b => {
        b.classList.remove('bg-cyan-600', 'text-white', 'btn-accent');
        b.classList.add('bg-white/5', 'hover:bg-white/10');
      });
      e.target.classList.remove('bg-white/5', 'hover:bg-white/10');
      e.target.classList.add('bg-cyan-600', 'text-white', 'btn-accent');
      currentFilter = e.target.dataset.filter;
      displayRules();
    });
  });
  
  // Close modal when clicking outside
  document.getElementById('ruleModal').addEventListener('click', (e) => {
    if (e.target.id === 'ruleModal') {
      closeRuleModal();
    }
  });
  
  // Setup confirmation modal listeners
  document.getElementById('confirmDeleteBtn').addEventListener('click', confirmDelete);
  document.getElementById('cancelDeleteBtn').addEventListener('click', cancelDelete);
  
  // Close confirmation modal when clicking outside
  document.getElementById('confirmDeleteModal').addEventListener('click', (e) => {
    if (e.target.id === 'confirmDeleteModal') {
      cancelDelete();
    }
  });  const clearAllAlertsBtn = document.getElementById('clearAllAlertsBtn');
  if (clearAllAlertsBtn) {
    clearAllAlertsBtn.addEventListener('click', () => {
      if (notifications.length === 0) return;
      pendingDeleteAllNotifications = true;
      pendingDeleteNotificationId = null;
      pendingDeleteRuleId = null;
      pendingDeleteAllRules = false;
      setDeleteModalText('Confirm Clear All', 'Are you sure you want to clear all alerts? This action cannot be undone.', 'Clear All');
      showDeleteConfirmModal();
    });
  }

  const notificationDetailModal = document.getElementById('notificationDetailModal');
  if (notificationDetailModal) {
    notificationDetailModal.addEventListener('click', (e) => {
      if (e.target.id === 'notificationDetailModal') {
        closeNotificationDetailModal();
      }
    });
  }

  const closeNotificationDetailBtn = document.getElementById('closeNotificationDetailBtn');
  const closeNotificationDetailBtnAlt = document.getElementById('closeNotificationDetailBtnAlt');
  if (closeNotificationDetailBtn) closeNotificationDetailBtn.addEventListener('click', closeNotificationDetailModal);
  if (closeNotificationDetailBtnAlt) closeNotificationDetailBtnAlt.addEventListener('click', closeNotificationDetailModal);

  // Close action menus when clicking outside
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.action-menu') && !e.target.closest('.actionDropdownBtn')) {
      document.querySelectorAll('.action-menu').forEach(menu => {
        menu.classList.add('hidden');
      });
    }
  });

  // Load rules from DB instead of storage
  await loadRulesFromDB();
  displayRules();
  // Build 'Added Notifications' directly from Active Rules
  notifications = [...rules].reverse().slice(0, 10).map(rule => {
    return {
      id: rule.id || Date.now(),
      time: new Date(rule.created || Date.now()).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
      type: rule.type || 'temperature',
      message: rule.message,
      roomName: rule.roomName || 'Unknown Room',
      ruleData: rule
    };
  });

  syncTriggeredNotifications();
  displayNotifications();
}

function toggleRuleNotifications() {
  const btn = document.getElementById('notifyToggleBtn');
  isRulesNotifying = !isRulesNotifying;
  sessionStorage.setItem('isRulesNotifying', isRulesNotifying);

  if (isRulesNotifying) {
    btn.className = 'mt-4 w-full px-4 py-2.5 bg-[#18392B] border-2 border-[#18392B] text-white rounded-[20px] text-sm font-bold transition-colors flex items-center justify-center gap-2 hover:bg-[#0b291d]';
    btn.innerHTML = `
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
        <path d="M13.73 21a2 2 0 0 1-3.46 0" />
      </svg>Notifying
    `;
    syncTriggeredNotifications(true, true);
    if (notifyTimerId) clearInterval(notifyTimerId);
    notifyTimerId = setInterval(() => syncTriggeredNotifications(true, true), 8000);
  } else {
    btn.className = 'mt-4 w-full px-4 py-2.5 bg-white border-2 border-[#10b981] text-[#18392B] rounded-[20px] text-sm font-bold transition-colors flex items-center justify-center gap-2 hover:bg-gray-50';
    btn.innerHTML = `
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
        <path d="M13.73 21a2 2 0 0 1-3.46 0" />
      </svg>Notify me
    `;
    if (notifyTimerId) {
      clearInterval(notifyTimerId);
      notifyTimerId = null;
    }
  }
}

async function syncTriggeredNotifications(sendBrowser = false, ignoreTime = false) {
  if (!isRulesNotifying) return;
  
  let violations = [];
  const now = new Date();
  
  try {
    const telemetryRecords = await pb.collection('telemetry').getList(1, 200, { sort: '-created' });
    const telemetryByNode = {};
    telemetryRecords.items.forEach(t => {
      if (!telemetryByNode[t.node_id]) telemetryByNode[t.node_id] = [];
      telemetryByNode[t.node_id].push(t);
    });

    rules.filter(r => r.enabled !== false).forEach(rule => {
      const durationMs = (rule.duration || 0) * 60000;
      
      if (rule.type === 'temperature') {
        const targetNodes = rule.nodes || (rule.nodes ? JSON.parse(rule.nodes) : []);
        targetNodes.forEach(nodeId => {
          const pbNodeId = (typeof nodes !== 'undefined' && nodes[nodeId]?.pb_id) ? nodes[nodeId].pb_id : nodeId;
          const records = telemetryByNode[pbNodeId];
          if (!records || records.length === 0) return;
          
          let oldestConsecutive = null;
          const val = Number(rule.value);
          
          for (const r of records) {
            let recordViolated = false;
            if (rule.condition === 'above' && r.temperature > val) recordViolated = true;
            if (rule.condition === 'below' && r.temperature < val) recordViolated = true;
            if (rule.condition === 'equals' && r.temperature === val) recordViolated = true;
            
            if (recordViolated) {
              oldestConsecutive = r;
            } else {
              break; // Stop at the first non-violating record
            }
          }
          
          let violated = false;
          let violationReason = '';

          if (oldestConsecutive) {
            const createdTime = new Date(oldestConsecutive.created).getTime();
            if (!isNaN(createdTime) && oldestConsecutive.created) {
              const timeInViolation = now.getTime() - createdTime;
              if (timeInViolation >= durationMs) {
                violated = true;
              }
            } else {
              // FALLBACK: Use memory tracking because PocketBase hides the 'created' field
              const cacheKey = `${rule.id}_${nodeId}`;
              if (!window.violationTracking) window.violationTracking = {};
              
              if (!window.violationTracking[cacheKey]) {
                  window.violationTracking[cacheKey] = now.getTime();
              }
              
              const timeInViolation = now.getTime() - window.violationTracking[cacheKey];
              if (timeInViolation >= durationMs) {
                  violated = true;
              }
            }
          } else {
            const cacheKey = `${rule.id}_${nodeId}`;
            if (window.violationTracking && window.violationTracking[cacheKey]) {
                delete window.violationTracking[cacheKey];
            }
          }
          
          if (violated) {
            const unit = rule.unit || '°C';
            if (rule.condition === 'above') violationReason = `Temperature went above ${val}${unit} (was ${oldestConsecutive.temperature}${unit})`;
            else if (rule.condition === 'below') violationReason = `Temperature went below ${val}${unit} (was ${oldestConsecutive.temperature}${unit})`;
            else if (rule.condition === 'equals') violationReason = `Temperature equals ${val}${unit}`;

            violations.push({ ruleId: rule.id, nodeId: nodeId, message: rule.message, type: rule.type, room: rule.room, reason: violationReason });
          }
        });
      } else if (rule.type === 'battery') {
        const nodeId = rule.node;
        const pbNodeId = (typeof nodes !== 'undefined' && nodes[nodeId]?.pb_id) ? nodes[nodeId].pb_id : nodeId;
        const records = telemetryByNode[pbNodeId];
        if (!records || records.length === 0) return;
        
        const t = records[0];
        let violated = false;
        let violationReason = '';
        const val = Number(rule.value);
        
        if (rule.condition === 'below' && t.battery < val) {
          violated = true;
          violationReason = `Battery went below ${val}% (was ${t.battery}%)`;
        }
        else if (rule.condition === 'equals' && t.battery === val) {
          violated = true;
          violationReason = `Battery equals ${val}%`;
        }
        
        if (violated) {
          violations.push({ ruleId: rule.id, nodeId: nodeId, message: rule.message, type: rule.type, room: rule.room, reason: violationReason });
        }
      }
    });
  } catch (err) {
    console.warn('Failed to evaluate telemetry:', err);
    return;
  }

  if (violations.length === 0) return;

  const dateStr = now.toISOString().split('T')[0];
  const timeStr = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });

  for (const v of violations) {
    const key = ignoreTime
      ? `${v.ruleId}:${v.nodeId || 'node'}:${timeStr}`
      : `${v.ruleId}:${v.nodeId || 'node'}:${dateStr}`;
      
    if (triggeredNotificationKeys.has(key)) continue;
    triggeredNotificationKeys.add(key);

    const message = v.message || 'Rule triggered';
    const reasonText = v.reason ? `${v.reason}. Comment: ` : '';
    const contentToSave = v.nodeId ? `${v.nodeId}|||${reasonText}${message}` : `${reasonText}${message}`;

    let notifId = null;
    try {
      const newNotif = await pb.collection('notifications').create({
        room_id: v.room || '',
        content: contentToSave,
        time: timeStr,
        date: dateStr,
        triggered: true
      });
      notifId = newNotif.id;
      
      const roomNameStr = (typeof rooms !== 'undefined' && rooms[v.room]?.name) ? rooms[v.room].name : (v.room || 'Unknown Room');
      const matchedRule = rules.find(r => r.id === v.ruleId) || v;
      
      // Remove any existing notification for the same rule to prevent duplicates
      const existingIdx = notifications.findIndex(n => 
        n.ruleData && (n.ruleData.id === v.ruleId || n.id === v.ruleId)
      );
      if (existingIdx !== -1) {
        notifications.splice(existingIdx, 1);
      }
      
      notifications.unshift({
        id: notifId,
        time: timeStr,
        type: v.type || 'temperature',
        message: message,
        roomName: roomNameStr,
        ruleData: matchedRule
      });
      if (notifications.length > 20) notifications.pop();
    } catch (err) {
      console.warn('Failed to save triggered notification to DB:', err);
    }

    if (sendBrowser && typeof sendBrowserNotification === 'function') {
      const roomName = (typeof rooms !== 'undefined' && rooms[v.room]?.name) ? rooms[v.room].name : (v.room || 'Unknown Room');
      sendBrowserNotification(v.type || 'temperature', message, roomName, v.room, notifId);
    }
  }

  displayNotifications();
}

function sendBrowserNotification(type, message, roomName, roomId, notifId) {
  const title = `${type === 'temperature' ? '🌡️' : '🔋'} ${type.charAt(0).toUpperCase() + type.slice(1)} Rule Alert`;
  const options = {
    body: `${message}\n${roomName}`,
    icon: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="cyan" stroke-width="2"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>'
  };

  const createNotification = () => {
    const n = new Notification(title, options);
    n.onclick = function() {
      window.focus();
      if (roomId && notifId) {
        sessionStorage.setItem('pendingNav', JSON.stringify({ room: roomId, highlight: notifId }));
        window.location.href = 'Notification.html';
      }
    };
  };

  if (Notification.permission === 'granted') {
    createNotification();
  } else if (Notification.permission !== 'denied') {
    Notification.requestPermission().then(permission => {
      if (permission === 'granted') {
        createNotification();
      }
    });
  }
}

async function loadRoomsAndNodes() {
  try {
    const roomRecords = await pb.collection('rooms').getFullList({ sort: '-created' });
    const floorRecords = await pb.collection('floors').getFullList({ sort: 'created' });
    const buildingRecords = await pb.collection('buildings').getFullList({ sort: 'created' });
    const nodeRecords = await pb.collection('nodes').getFullList();
    
    rooms = {};
    nodes = {};
    buildings = {};
    floors = {};
    
    buildingRecords.forEach(b => {
      buildings[b.id] = { id: b.id, name: b.name };
    });
    
    floorRecords.forEach(f => {
      floors[f.id] = { id: f.id, name: f.name, building_id: f.building_id };
    });
    
    roomRecords.forEach(record => {
      const roomNodes = nodeRecords
        .filter(n => n.room_id === record.id)
        .map(n => ({
          id: n.name, // Hardware ID
          pb_id: n.id,
          name: n.name,
          room: record.id,
          roomName: record.name
        }));
      
      let floorName = 'N/A';
      let buildingName = 'N/A';
      let floorId = record.floor_id || '';
      let buildingId = '';
      
      if (floorId && floors[floorId]) {
        floorName = floors[floorId].name;
        buildingId = floors[floorId].building_id || '';
        if (buildingId && buildings[buildingId]) {
          buildingName = buildings[buildingId].name;
        }
      }
        
      rooms[record.id] = {
        id: record.id,
        name: record.name,
        floor_id: floorId,
        floorName: floorName,
        building_id: buildingId,
        buildingName: buildingName,
        nodes: roomNodes
      };
      
      roomNodes.forEach(node => {
          nodes[node.id] = {
            ...node,
            floorId: floorId,
            floorName: floorName,
            buildingId: buildingId,
            buildingName: buildingName
          };
      });
    });
  } catch (error) {
    console.warn('PocketBase load error (rooms/nodes):', error);
  }
  
  // Populate building select
  const buildingSelect = document.getElementById('ruleBuilding');
  buildingSelect.innerHTML = '<option value="">Choose a building...</option>';
  for (const bId in buildings) {
    const option = document.createElement('option');
    option.value = bId;
    option.textContent = buildings[bId].name;
    buildingSelect.appendChild(option);
  }
  
  // Clear others initially
  document.getElementById('ruleFloor').innerHTML = '<option value="">Choose a floor...</option>';
  document.getElementById('ruleRoom').innerHTML = '<option value="">Choose a room...</option>';
}

async function loadRulesFromDB() {
  try {
    const rulesRecords = await pb.collection('rules').getFullList({ sort: '-created' });
    let ruleNodesRecords = [];
    try {
      ruleNodesRecords = await pb.collection('rule_nodes').getFullList({ expand: 'node_id' });
    } catch (e) {
      console.warn('rule_nodes collection might be empty', e);
    }
    
    rules = rulesRecords.map(r => {
      // Find nodes for this rule
      const nodesForRule = ruleNodesRecords
          .filter(rn => rn.rule_id === r.id && rn.expand && rn.expand.node_id)
          .map(rn => rn.expand.node_id.name); // we use hardware id (name) in memory
      
      const ruleObj = {
        ...r,
        id: r.id,
        pbId: r.id,
        nodes: nodesForRule,
        enabled: r.enabled !== false,
        room: r.room_id || ''
      };

      if (ruleObj.room && rooms[ruleObj.room]) {
          ruleObj.roomName = rooms[ruleObj.room].name;
          ruleObj.buildingName = rooms[ruleObj.room].buildingName || 'N/A';
          ruleObj.floorName = rooms[ruleObj.room].floorName || 'N/A';
      } else {
          ruleObj.buildingName = 'N/A';
          ruleObj.floorName = 'N/A';
      }
      if (ruleObj.type === 'battery' && ruleObj.nodes.length > 0) {
          ruleObj.node = ruleObj.nodes[0];
          if (nodes[ruleObj.node]) {
              ruleObj.nodeName = nodes[ruleObj.node].name;
              ruleObj.roomName = nodes[ruleObj.node].roomName;
              ruleObj.buildingName = nodes[ruleObj.node].buildingName || 'N/A';
              ruleObj.floorName = nodes[ruleObj.node].floorName || 'N/A';
          }
      } else if (ruleObj.type === 'temperature') {
          ruleObj.nodeNames = ruleObj.nodes.map(nodeId => {
              return nodes[nodeId] ? nodes[nodeId].name : nodeId;
          });
      }

      return ruleObj;
    });
  } catch (error) {
    console.warn('PocketBase load error (rules):', error);
    rules = [];
  }
}

function onRuleTypeChange(e) {
  const type = e.target.value;
  const unitSelect = document.getElementById('ruleUnit');
  
  // Show/hide relevant sections
  document.getElementById('locationSelection').classList.toggle('hidden', !type);
  document.getElementById('roomNodesSelection').classList.toggle('hidden', type !== 'temperature');
  document.getElementById('nodeSelection').classList.toggle('hidden', type !== 'battery');
  document.getElementById('durationSection').classList.toggle('hidden', type !== 'temperature');
  
  // Update condition options
  const conditionSelect = document.getElementById('ruleCondition');
  
  // Update unit options based on type
  if (type === 'temperature') {
    conditionSelect.innerHTML = `
      <option value="">Select condition...</option>
      <option value="above">Above</option>
      <option value="below">Below</option>
    `;
    unitSelect.innerHTML = `
      <option value="">Select unit...</option>
      <option value="°C">Celsius (°C)</option>
      <option value="°F">Fahrenheit (°F)</option>
    `;
  } else if (type === 'battery') {
    conditionSelect.innerHTML = `
      <option value="">Select condition...</option>
      <option value="below">Below</option>
      <option value="equals">Equals</option>
    `;
    unitSelect.innerHTML = `
      <option value="">Select unit...</option>
      <option value="%">Percentage (%)</option>
    `;
  } else {
    conditionSelect.innerHTML = '<option value="">Select condition...</option>';
    unitSelect.innerHTML = '<option value="">Select unit...</option>';
  }
}

function onBuildingSelected() {
  const buildingId = document.getElementById('ruleBuilding').value;
  const floorSelect = document.getElementById('ruleFloor');
  const roomSelect = document.getElementById('ruleRoom');
  const roomNodeSelect = document.getElementById('ruleRoomNode');
  const nodeSelect = document.getElementById('ruleNode');
  
  floorSelect.innerHTML = '<option value="">Choose a floor...</option>';
  roomSelect.innerHTML = '<option value="">Choose a room...</option>';
  if (roomNodeSelect) roomNodeSelect.innerHTML = '<option value="">Choose node(s)...</option>';
  if (nodeSelect) nodeSelect.innerHTML = '<option value="">Choose an AC sensor...</option>';
  
  if (!buildingId) return;
  
  for (const floorId in floors) {
    const floor = floors[floorId];
    if (floor.building_id === buildingId) {
      const option = document.createElement('option');
      option.value = floorId;
      option.textContent = floor.name;
      floorSelect.appendChild(option);
    }
  }
}

function onFloorSelected() {
  const floorId = document.getElementById('ruleFloor').value;
  const roomSelect = document.getElementById('ruleRoom');
  const roomNodeSelect = document.getElementById('ruleRoomNode');
  const nodeSelect = document.getElementById('ruleNode');
  
  roomSelect.innerHTML = '<option value="">Choose a room...</option>';
  if (roomNodeSelect) roomNodeSelect.innerHTML = '<option value="">Choose node(s)...</option>';
  if (nodeSelect) nodeSelect.innerHTML = '<option value="">Choose an AC sensor...</option>';
  
  if (!floorId) return;
  
  for (const roomId in rooms) {
    const room = rooms[roomId];
    if (room.floor_id === floorId) {
      const option = document.createElement('option');
      option.value = roomId;
      option.textContent = room.name;
      roomSelect.appendChild(option);
    }
  }
}

function onRoomSelected(e) {
  const roomId = e.target.value;
  const roomNodeSelect = document.getElementById('ruleRoomNode');
  const batteryNodeSelect = document.getElementById('ruleNode');
  
  if (roomNodeSelect) roomNodeSelect.innerHTML = '<option value="">Choose node(s)...</option>';
  if (batteryNodeSelect) batteryNodeSelect.innerHTML = '<option value="">Choose an AC sensor...</option>';
  
  if (!roomId) {
    return;
  }
  
  const room = rooms[roomId];
  if (room && room.nodes) {
    room.nodes.forEach(node => {
      if (roomNodeSelect) {
        const option = document.createElement('option');
        option.value = node.id;
        option.textContent = node.name;
        roomNodeSelect.appendChild(option);
      }
      if (batteryNodeSelect) {
        const option = document.createElement('option');
        option.value = node.id;
        option.textContent = node.name;
        batteryNodeSelect.appendChild(option);
      }
    });
  }
}

function updateRoomNodesSelection() {
  const roomId = document.getElementById('ruleRoom').value;
  onRoomSelected({ target: { value: roomId } });
}

function openRuleModal() {
  editingRuleId = null;
  document.getElementById('modalTitle').textContent = 'Add New Rule';
  document.getElementById('ruleType').value = '';
  document.getElementById('ruleBuilding').value = '';
  document.getElementById('ruleFloor').value = '';
  document.getElementById('ruleRoom').value = '';
  document.getElementById('ruleRoomNode').value = '';
  document.getElementById('ruleNode').value = '';
  document.getElementById('ruleCondition').value = '';
  document.getElementById('ruleValue').value = '';
  document.getElementById('ruleUnit').value = '';
  document.getElementById('ruleDuration').value = '5';
  document.getElementById('ruleMessage').value = '';
  document.getElementById('ruleEnabled').checked = true;
  
  // Populate building select
  const buildingSelect = document.getElementById('ruleBuilding');
  buildingSelect.innerHTML = '<option value="">Choose a building...</option>';
  for (const bId in buildings) {
    const option = document.createElement('option');
    option.value = bId;
    option.textContent = buildings[bId].name;
    buildingSelect.appendChild(option);
  }
  document.getElementById('ruleFloor').innerHTML = '<option value="">Choose a floor...</option>';
  document.getElementById('ruleRoom').innerHTML = '<option value="">Choose a room...</option>';
  
  document.getElementById('locationSelection').classList.add('hidden');
  document.getElementById('roomNodesSelection').classList.add('hidden');
  document.getElementById('nodeSelection').classList.add('hidden');
  document.getElementById('durationSection').classList.add('hidden');
  
  document.getElementById('ruleModal').style.display = 'flex';
}

function closeRuleModal() {
  document.getElementById('ruleModal').style.display = 'none';
  editingRuleId = null;
  document.getElementById('modalTitle').textContent = 'Add New Rule';
  document.getElementById('ruleType').value = '';
  document.getElementById('ruleBuilding').value = '';
  document.getElementById('ruleFloor').value = '';
  document.getElementById('ruleRoom').value = '';
  document.getElementById('ruleRoomNode').value = '';
  document.getElementById('ruleNode').value = '';
  document.getElementById('ruleCondition').value = '';
  document.getElementById('ruleValue').value = '';
  document.getElementById('ruleUnit').value = '';
  document.getElementById('ruleDuration').value = '5';
  document.getElementById('ruleMessage').value = '';
  document.getElementById('ruleStartDate').value = '';
  document.getElementById('ruleStartTime').value = '';
  document.getElementById('ruleEndDate').value = '';
  document.getElementById('ruleEndTime').value = '';
  document.getElementById('ruleEnabled').checked = true;
}

function saveRule() {
  const type = document.getElementById('ruleType').value;
  const condition = document.getElementById('ruleCondition').value;
  const value = parseFloat(document.getElementById('ruleValue').value);
  const unit = document.getElementById('ruleUnit').value;
  const enabled = document.getElementById('ruleEnabled').checked;
  const message = document.getElementById('ruleMessage').value;
  
  // Validation
  if (!type || !condition || !value || !unit || isNaN(value)) {
    showNotification('⚠️ Please fill all required fields');
    return;
  }
  
  let ruleData = {
    id: editingRuleId || Date.now(),
    type: type,
    condition: condition,
    value: value,
    unit: unit,
    enabled: enabled,
    message: message || getDefaultMessage(type, condition, value),
    // Optional scheduling fields
    startDate: document.getElementById('ruleStartDate').value || null,
    startTime: document.getElementById('ruleStartTime').value || null,
    endDate: document.getElementById('ruleEndDate').value || null,
    endTime: document.getElementById('ruleEndTime').value || null
  };
  
  if (type === 'temperature') {
    const room = document.getElementById('ruleRoom').value;
    if (!room) {
      showNotification('⚠️ Please select a room');
      return;
    }
    const roomNodeSelect = document.getElementById('ruleRoomNode');
    const selectedNodes = Array.from(roomNodeSelect.selectedOptions).map(opt => opt.value).filter(v => v);
    if (selectedNodes.length === 0) {
      showNotification('⚠️ Please select at least one node');
      return;
    }
    ruleData.room = room;
    ruleData.roomName = rooms[room].name;
    ruleData.buildingName = rooms[room].buildingName || 'N/A';
    ruleData.floorName = rooms[room].floorName || 'N/A';
    const durationVal = parseInt(document.getElementById('ruleDuration').value) || 5;
    if (durationVal > 1440) {
      showNotification('⚠️ Trigger delay cannot exceed 1440 mins (24 hours)');
      return;
    }
    if (durationVal < 0) {
      showNotification('⚠️ Trigger delay cannot be negative');
      return;
    }
    ruleData.duration = durationVal;
    ruleData.nodes = selectedNodes;
    ruleData.nodeNames = selectedNodes.map(nodeId => rooms[room].nodes.find(n => n.id === nodeId)?.name).filter(Boolean);
  } else if (type === 'battery') {
    const node = document.getElementById('ruleNode').value;
    if (!node) {
      showNotification('⚠️ Please select a node');
      return;
    }
    ruleData.node = node;
    ruleData.nodeName = nodes[node].name;
    ruleData.roomName = nodes[node].roomName;
    ruleData.buildingName = nodes[node].buildingName || 'N/A';
    ruleData.floorName = nodes[node].floorName || 'N/A';
  }
  // Duplicate Validation
  const isDuplicate = rules.some(r => {
    if (editingRuleId && r.id === editingRuleId) return false;
    if (r.type !== ruleData.type || r.condition !== ruleData.condition || r.value !== ruleData.value) return false;
    
    if (ruleData.type === 'temperature') {
      if (r.room !== ruleData.room) return false;
      const rNodes = Array.isArray(r.nodes) ? r.nodes : [];
      const dNodes = Array.isArray(ruleData.nodes) ? ruleData.nodes : [];
      if (rNodes.length !== dNodes.length) return false;
      const rSorted = [...rNodes].sort();
      const dSorted = [...dNodes].sort();
      return rSorted.every((val, idx) => val === dSorted[idx]);
    } else if (ruleData.type === 'battery') {
      return r.node === ruleData.node;
    }
    return false;
  });

  if (isDuplicate) {
    showNotification('⚠️ A rule with these exact settings already exists');
    return;
  }
  
  // Save to PocketBase
  saveRuleToDB(ruleData);
}

async function saveRuleToDB(ruleData) {
  // Capture the ID locally to prevent race conditions during async operations
  const currentEditingId = editingRuleId;
  
  try {
    const pbData = { ...ruleData };
    delete pbData.id;
    delete pbData.pbId;
    delete pbData.startDate;
    delete pbData.startTime;
    delete pbData.endDate;
    delete pbData.endTime;
    
    // Clean up memory-only fields not in DB
    delete pbData.room;
    delete pbData.roomName;
    delete pbData.nodes;
    delete pbData.nodeNames;
    delete pbData.node;
    delete pbData.nodeName;
    
    pbData.room_id = ruleData.room || null;

    let ruleId;
    if (currentEditingId) {
      const ruleToEdit = rules.find(r => r.id === currentEditingId);
      if (ruleToEdit && ruleToEdit.pbId) {
        await pb.collection('rules').update(ruleToEdit.pbId, pbData);
        ruleId = ruleToEdit.pbId;
        ruleData.pbId = ruleId; // Preserve pbId for subsequent edits
      } else {
        const newRecord = await pb.collection('rules').create(pbData);
        ruleId = newRecord.id;
        ruleData.pbId = ruleId;
      }
    } else {
      const newRecord = await pb.collection('rules').create(pbData);
      ruleId = newRecord.id;
      ruleData.pbId = ruleId;
    }
    
    // Handle rule_nodes junction table
    // 1. Delete existing rule_nodes for this rule
    try {
      const existingRuleNodes = await pb.collection('rule_nodes').getFullList({ filter: `rule_id='${ruleId}'` });
      for (const rn of existingRuleNodes) {
          await pb.collection('rule_nodes').delete(rn.id);
      }
    } catch (e) { console.warn("Failed to delete old rule_nodes", e); }
    
    // 2. Create new rule_nodes
    let targetNodes = [];
    if (ruleData.type === 'temperature' && ruleData.nodes) {
        targetNodes = ruleData.nodes;
    } else if (ruleData.type === 'battery' && ruleData.node) {
        targetNodes = [ruleData.node];
    }
    
    for (const hwNodeId of targetNodes) {
        const nodeObj = nodes[hwNodeId];
        if (nodeObj && nodeObj.pb_id) {
            await pb.collection('rule_nodes').create({
                rule_id: ruleId,
                node_id: nodeObj.pb_id
            });
        }
    }

    if (currentEditingId) {
      const index = rules.findIndex(r => r.id === currentEditingId);
      if (index !== -1) {
        rules[index] = ruleData;
      }
      showNotification('Rule updated successfully');
    } else {
      rules.push(ruleData);
      showNotification('Rule added successfully');
    }
    
    closeRuleModal();
    displayRules();
    displayNotifications();
    if (!currentEditingId && typeof addRuleNotification === 'function') {
        addRuleNotification(ruleData);
    }
  } catch (error) {
    console.error('Failed to save rule to PB:', error);
    showNotification('Error saving rule to database');
  }
}
function editRule(ruleId) {
  const rule = rules.find(r => r.id === ruleId);
  if (!rule) return;
  
  editingRuleId = ruleId;
  
  // Set modal title
  document.getElementById('modalTitle').textContent = 'Edit Rule';
  
  // Populate form with rule data
  onRuleTypeChange({ target: { value: rule.type } });
  document.getElementById('ruleType').value = rule.type;
  document.getElementById('ruleCondition').value = rule.condition;
  document.getElementById('ruleValue').value = rule.value;
  document.getElementById('ruleUnit').value = rule.unit || '';
  document.getElementById('ruleDuration').value = rule.duration || 5;
  document.getElementById('ruleMessage').value = rule.message || '';
  
  // Populate optional date/time fields
  document.getElementById('ruleStartDate').value = rule.startDate || '';
  document.getElementById('ruleStartTime').value = rule.startTime || '';
  document.getElementById('ruleEndDate').value = rule.endDate || '';
  document.getElementById('ruleEndTime').value = rule.endTime || '';
  
  // Handle Room/AC Sensor selection based on rule type
  if (rule.type === 'temperature') {
    document.getElementById('locationSelection').classList.remove('hidden');
    document.getElementById('roomNodesSelection').classList.remove('hidden');
    document.getElementById('nodeSelection').classList.add('hidden');
    
    // Find and set the building for this rule's room
    const roomData = rule.room ? rooms[rule.room] : null;
    if (roomData) {
      // Set building dropdown
      const buildingSelect = document.getElementById('ruleBuilding');
      buildingSelect.innerHTML = '<option value="">Choose a building...</option>';
      for (const bId in buildings) {
        const option = document.createElement('option');
        option.value = bId;
        option.textContent = buildings[bId].name;
        buildingSelect.appendChild(option);
      }
      const buildingId = roomData.building_id || '';
      buildingSelect.value = buildingId;
      
      // Populate and set floor dropdown
      if (buildingId) {
        onBuildingSelected();
        const floorId = roomData.floor_id || '';
        document.getElementById('ruleFloor').value = floorId;
        
        // Populate and set room dropdown
        if (floorId) {
          onFloorSelected();
          document.getElementById('ruleRoom').value = rule.room;
          
          // Populate nodes for this room
          onRoomSelected({ target: { value: rule.room } });
        }
      }
    } else {
      document.getElementById('ruleRoom').value = rule.room || '';
      updateRoomNodesSelection();
    }
    
    // Select the nodes associated with this rule after DOM updates
    setTimeout(() => {
      const ruleNodeSelect = document.getElementById('ruleRoomNode');
      if (ruleNodeSelect) {
        Array.from(ruleNodeSelect.options).forEach(option => {
          option.selected = rule.nodes && rule.nodes.includes(option.value);
        });
      }
    }, 10);
  } else if (rule.type === 'battery') {
    document.getElementById('nodeSelection').classList.remove('hidden');
    document.getElementById('locationSelection').classList.remove('hidden');
    document.getElementById('roomNodesSelection').classList.add('hidden');
    
    // Find node's room to set building/floor/room
    const nodeData = rule.node ? nodes[rule.node] : null;
    if (nodeData && nodeData.room) {
      const roomData = rooms[nodeData.room];
      if (roomData) {
        const buildingSelect = document.getElementById('ruleBuilding');
        buildingSelect.innerHTML = '<option value="">Choose a building...</option>';
        for (const bId in buildings) {
          const option = document.createElement('option');
          option.value = bId;
          option.textContent = buildings[bId].name;
          buildingSelect.appendChild(option);
        }
        const buildingId = roomData.building_id || '';
        buildingSelect.value = buildingId;
        
        if (buildingId) {
          onBuildingSelected();
          const floorId = roomData.floor_id || '';
          document.getElementById('ruleFloor').value = floorId;
          
          if (floorId) {
            onFloorSelected();
            document.getElementById('ruleRoom').value = nodeData.room;
            onRoomSelected({ target: { value: nodeData.room } });
          }
        }
      }
    }
    
    // Set the specific node after dropdowns are populated
    setTimeout(() => {
      document.getElementById('ruleNode').value = rule.node || '';
    }, 10);
  }
  
  // Show modal
  document.getElementById('ruleModal').style.display = 'flex';
}

function deleteRule(ruleId) {
  pendingDeleteRuleId = ruleId;
  pendingDeleteAllRules = false;
  setDeleteModalText('Confirm Deletion', 'Are you sure you want to delete this rule? This action cannot be undone.', 'Delete Rule');
  showDeleteConfirmModal();
}

function requestClearAllRules() {
  if (!rules.length) {
    showNotification('No rules to clear');
    return;
  }
  pendingDeleteAllRules = true;
  pendingDeleteRuleId = null;
  setDeleteModalText('Clear All Rules', 'Are you sure you want to clear all active rules? This action cannot be undone.', 'Clear All');
  showDeleteConfirmModal();
}

function setDeleteModalText(title, message, confirmText) {
  const titleEl = document.querySelector('#confirmDeleteModal h3');
  const messageEl = document.getElementById('deleteConfirmMessage');
  const confirmBtn = document.getElementById('confirmDeleteBtn');
  if (titleEl) titleEl.textContent = title;
  if (messageEl) messageEl.textContent = message;
  if (confirmBtn) confirmBtn.textContent = confirmText;
}

function showDeleteConfirmModal() {
  const modal = document.getElementById('confirmDeleteModal');
  modal.classList.remove('hidden');
  // Trigger animation
  setTimeout(() => {
    modal.classList.add('opacity-100');
  }, 10);
}

function hideDeleteConfirmModal() {
  const modal = document.getElementById('confirmDeleteModal');
  modal.classList.add('hidden');
  modal.classList.remove('opacity-100');
}

async function confirmDelete() {
  if (pendingDeleteAllRules) {
    const pbIds = rules.map(r => r.pbId).filter(Boolean);
    if (pbIds.length) {
      try {
        const allRuleNodes = await pb.collection('rule_nodes').getFullList();
        const nodesToDelete = allRuleNodes.filter(rn => pbIds.includes(rn.rule_id));
        await Promise.all(nodesToDelete.map(rn => pb.collection('rule_nodes').delete(rn.id)));
      } catch(e) {
        console.warn('Failed to clear rule_nodes:', e);
      }
      await Promise.all(pbIds.map(id => pb.collection('rules').delete(id).catch(err => {
        console.warn('Failed to delete rule from PB:', err);
      })));
    }
    rules = [];
    displayRules();
    displayNotifications();
    showNotification('All rules cleared');
    pendingDeleteAllRules = false;
    setDeleteModalText('Confirm Deletion', 'Are you sure you want to delete this rule? This action cannot be undone.', 'Delete Rule');
    hideDeleteConfirmModal();
    return;
  }

  if (pendingDeleteRuleId) {
    const target = rules.find(r => r.id === pendingDeleteRuleId);
    if (target?.pbId) {
      // First delete associated rule_nodes to prevent foreign key constraint errors
      pb.collection('rule_nodes').getFullList({ filter: `rule_id='${target.pbId}'` })
        .then(existingNodes => {
          return Promise.all(existingNodes.map(rn => pb.collection('rule_nodes').delete(rn.id)));
        })
        .then(() => {
          // Then delete the actual rule
          return pb.collection('rules').delete(target.pbId);
        })
        .catch(err => {
          console.warn('Failed to delete rule or its relations from PB:', err);
        });
    }
    rules = rules.filter(r => r.id !== pendingDeleteRuleId);
    displayRules();
    displayNotifications();
    showNotification('Rule deleted');
    pendingDeleteRuleId = null;
  } else if (pendingDeleteNotificationId) {
    notifications = notifications.filter(n => n.id !== pendingDeleteNotificationId);
    displayNotifications();
    showNotification('Notification deleted');
    pendingDeleteNotificationId = null;
  } else if (pendingDeleteAllNotifications) {
    notifications = [];
    displayNotifications();
    showNotification('All alerts cleared');
    pendingDeleteAllNotifications = false;
  }
  setDeleteModalText('Confirm Deletion', 'Are you sure you want to delete this rule? This action cannot be undone.', 'Delete Rule');
  hideDeleteConfirmModal();
}

function cancelDelete() {
  pendingDeleteRuleId = null;
  pendingDeleteNotificationId = null;
  pendingDeleteAllRules = false;
  pendingDeleteAllNotifications = false;
  setDeleteModalText('Confirm Deletion', 'Are you sure you want to delete this rule? This action cannot be undone.', 'Delete Rule');
  hideDeleteConfirmModal();
}

function toggleRuleEnabled(ruleId) {
  const rule = rules.find(r => r.id === ruleId);
  if (rule) {
    rule.enabled = !rule.enabled;
    if (rule.pbId) {
      pb.collection('rules').update(rule.pbId, { enabled: rule.enabled }).catch(err => {
        console.warn('Failed to update rule in PB:', err);
      });
    }
    displayRules();
    displayNotifications();
  }
}

function displayRules() {
  const tbody = document.getElementById('rulesTableBody');
  
  // Filter rules
  let filteredRules = rules;
  if (currentFilter === 'all') {
    filteredRules = rules;
  } else if (currentFilter === 'disabled') {
    filteredRules = rules.filter(r => !r.enabled);
  } else {
    filteredRules = rules.filter(r => r.type === currentFilter);
  }
  
  if (filteredRules.length === 0) {
    tbody.innerHTML = '<tr class="text-center"><td colspan="11" class="px-4 py-8 text-gray-500 text-sm">No rules to display</td></tr>';
    return;
  }
  
  tbody.innerHTML = '';
  filteredRules.forEach((rule, index) => {
    const row = document.createElement('tr');
    row.className = 'rule-table-row text-sm transition-colors';
    
    const typeIcon = rule.type === 'temperature' ? '🌡️' : '🔋';
    const typeLabel = rule.type === 'temperature' ? 'Temperature' : 'Battery';
    let roomLabel = '';
    let nodeLabel = '';
    
    if (rule.type === 'temperature') {
      let friendlyNodeNames = '';
      if (Array.isArray(rule.nodeNames) && rule.nodeNames.length) {
        const cleanNames = rule.nodeNames.filter(n => !n.startsWith('nd_'));
        friendlyNodeNames = cleanNames.length ? cleanNames.join(', ') : rule.nodeNames.join(', ');
      } else if (rule.nodes && Array.isArray(rule.nodes)) {
        const cleanNames = rule.nodes.filter(n => !n.startsWith('nd_'));
        friendlyNodeNames = cleanNames.length ? cleanNames.join(', ') : rule.nodes.join(', ');
      }
      
      let friendlyRoomName = 'Unknown Room';
      if (rule.room && typeof rooms !== 'undefined' && rooms[rule.room]) {
        friendlyRoomName = rooms[rule.room].name;
      } else if (rule.roomName && typeof rooms !== 'undefined') {
        if (rooms[rule.roomName]) {
          friendlyRoomName = rooms[rule.roomName].name;
        } else if (!rule.roomName.startsWith('rm_')) {
          friendlyRoomName = rule.roomName;
        }
      }

      roomLabel = friendlyRoomName;
      nodeLabel = friendlyNodeNames || 'All ACs';
    } else {
      let friendlyRoomName = 'Unknown Room';
      if (rule.room && typeof rooms !== 'undefined' && rooms[rule.room]) {
        friendlyRoomName = rooms[rule.room].name;
      } else if (rule.roomName && typeof rooms !== 'undefined') {
        if (rooms[rule.roomName]) {
          friendlyRoomName = rooms[rule.roomName].name;
        } else if (!rule.roomName.startsWith('rm_')) {
          friendlyRoomName = rule.roomName;
        }
      }
      
      let friendlyNodeName = 'Unknown Sensor';
      if (rule.nodeName && !rule.nodeName.startsWith('nd_')) {
        friendlyNodeName = rule.nodeName;
      }

      roomLabel = friendlyRoomName;
      nodeLabel = friendlyNodeName;
    }
    
    const conditionText = {
      'above': 'Above',
      'below': 'Below',
      'equals': 'Equals'
    }[rule.condition] || rule.condition;
    
    const statusBadge = rule.enabled 
      ? '<span class="px-3 py-1 bg-green-100 text-green-700 rounded-lg text-xs font-bold border border-green-200">Active</span>'
      : '<span class="px-3 py-1 bg-gray-100 text-gray-500 rounded-lg text-xs font-bold border border-gray-200">Disabled</span>';
    
    // Condition pills
    let conditionPill = '';
    if (rule.condition === 'above') {
        conditionPill = '<span class="px-3 py-1 bg-green-50 text-green-700 rounded-lg text-xs font-bold border border-green-200">Above</span>';
    } else if (rule.condition === 'below') {
        conditionPill = '<span class="px-3 py-1 bg-blue-50 text-blue-700 rounded-lg text-xs font-bold border border-blue-200">Below</span>';
    } else {
        conditionPill = `<span class="px-3 py-1 bg-gray-50 text-gray-700 rounded-lg text-xs font-bold border border-gray-200">${conditionText}</span>`;
    }

    // Resolve building/floor labels
    let buildingLabel = rule.buildingName || 'N/A';
    let floorLabel = rule.floorName || 'N/A';
    if (rule.room && rooms[rule.room]) {
      buildingLabel = rooms[rule.room].buildingName || buildingLabel;
      floorLabel = rooms[rule.room].floorName || floorLabel;
    }

    row.innerHTML = `
      <td class="px-5 py-5 align-top text-center font-bold text-gray-400">${index + 1}</td>
      <td class="px-5 py-5 align-top">
        <div class="flex items-center gap-3">
          <div class="w-10 h-10 rounded-xl bg-[#18392B] text-[#10b981] flex items-center justify-center shrink-0 shadow-sm border border-[#0d2119]">
            ${rule.type === 'temperature' ? '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 14.76V3.5a2.5 2.5 0 0 0-5 0v11.26a4.5 4.5 0 1 0 5 0z"/><path d="M11.5 7v4"/></svg>' : '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><rect x="1" y="6" width="18" height="12" rx="2" ry="2"/><line x1="23" y1="13" x2="23" y2="11"/></svg>'}
          </div>
          <div>
            <div class="font-bold text-[#18392B] dark:text-cyan-400 text-sm">${typeLabel}</div>
            <div class="text-[11px] text-gray-400 font-medium">${rule.type === 'temperature' ? 'Threshold alert' : 'Battery warning'}</div>
          </div>
        </div>
      </td>
      <td class="px-5 py-5 align-top">
        <div class="font-medium text-[#334155] dark:text-gray-200 text-sm">${buildingLabel}</div>
      </td>
      <td class="px-5 py-5 align-top">
        <div class="font-medium text-[#334155] dark:text-gray-200 text-sm">${floorLabel}</div>
      </td>
      <td class="px-5 py-5 align-top">
        <div class="font-medium text-[#334155] dark:text-gray-200 text-sm">${roomLabel}</div>
      </td>
      <td class="px-5 py-5 align-top">
        <div class="font-medium text-gray-400 text-[13px]">${nodeLabel}</div>
      </td>
      <td class="px-5 py-5 align-top">
        ${conditionPill}
      </td>
      <td class="px-5 py-5 align-top">
        <div class="font-bold text-[#18392B] dark:text-cyan-400 text-base">${rule.value} ${rule.unit}</div>
      </td>
      <td class="px-5 py-5 align-top">
        ${(function() {
          if (rule.type === 'temperature' && rule.duration) {
            return `<div class="font-bold text-[#10b981] text-sm">${rule.duration} min</div>
                    <div class="text-[11px] text-gray-400 font-medium">trigger delay</div>`;
          } else if (rule.type === 'battery') {
            return `<div class="font-bold text-[#10b981] text-sm">Instant</div>
                    <div class="text-[11px] text-gray-400 font-medium">no delay</div>`;
          }
          return '<span class="text-gray-400">—</span>';
        })()}
      </td>
      <td class="px-5 py-5 align-top">
        ${statusBadge}
      </td>
      <td class="px-5 py-5 align-top text-right relative">
        <button class="actionDropdownBtn p-2 text-[#18392B] dark:text-emerald-400 hover:text-[#10b981] hover:bg-gray-50 dark:hover:bg-slate-800 rounded-lg transition-colors" data-id="${rule.id}">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="1.5"></circle>
            <circle cx="12" cy="5" r="1.5"></circle>
            <circle cx="12" cy="19" r="1.5"></circle>
          </svg>
        </button>
        
        <div id="actionMenu-${rule.id}" class="action-menu hidden absolute right-8 top-10 w-36 bg-white border border-gray-200 rounded-xl z-50 overflow-hidden text-left">
          <button class="editRuleBtn w-full px-4 py-2 text-sm text-[#334155] dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-slate-800 hover:text-[#18392B] dark:hover:text-[#10b981] font-medium text-left transition-colors flex items-center gap-2" data-id="${rule.id}">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
            Edit
          </button>
          <button class="toggleRuleBtn w-full px-4 py-2 text-sm text-[#334155] dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-slate-800 hover:text-[#18392B] dark:hover:text-[#10b981] font-medium text-left transition-colors flex items-center gap-2" data-id="${rule.id}">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M18.36 6.64a9 9 0 1 1-12.73 0"></path><line x1="12" y1="2" x2="12" y2="12"></line></svg>
            ${rule.enabled ? 'Disable' : 'Enable'}
          </button>
          <div class="h-px bg-gray-100 dark:bg-slate-800 my-1"></div>
          <button class="deleteRuleBtn w-full px-4 py-2 text-sm text-red-500 hover:bg-red-50 hover:text-red-600 font-medium text-left transition-colors flex items-center gap-2" data-id="${rule.id}">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
            Delete
          </button>
        </div>
      </td>
    `;
    
    row.querySelector('.editRuleBtn').addEventListener('click', () => {
      document.getElementById(`actionMenu-${rule.id}`).classList.add('hidden');
      editRule(rule.id);
    });
    row.querySelector('.toggleRuleBtn').addEventListener('click', () => {
      document.getElementById(`actionMenu-${rule.id}`).classList.add('hidden');
      toggleRuleEnabled(rule.id);
    });
    row.querySelector('.deleteRuleBtn').addEventListener('click', () => {
      document.getElementById(`actionMenu-${rule.id}`).classList.add('hidden');
      deleteRule(rule.id);
    });
    row.querySelector('.actionDropdownBtn').addEventListener('click', (e) => {
      e.stopPropagation();
      document.querySelectorAll('.action-menu').forEach(menu => {
        if (menu.id !== `actionMenu-${rule.id}`) menu.classList.add('hidden');
      });
      document.getElementById(`actionMenu-${rule.id}`).classList.toggle('hidden');
    });
    tbody.appendChild(row);
  });
}

function getDefaultMessage(type, condition, value) {
  if (type === 'temperature') {
    return `Alert: Temperature {condition} {value}°C for {duration} minutes in {room}`;
  } else if (type === 'battery') {
    return `Alert: Battery level {condition} {value}% for {node}`;
  }
  return 'Notification triggered';
}

function saveRulesToStorage() {
  localStorage.setItem('ecoTrackRules', JSON.stringify(rules));
}

function loadRulesFromStorage() {
  const stored = localStorage.getItem('ecoTrackRules');
  rules = stored ? JSON.parse(stored) : [];
}

function showNotification(message, duration = 3000) {
  const notification = document.createElement('div');
  notification.style.cssText = `
    position: fixed;
    top: 20px;
    right: 20px;
    background-color: rgba(15, 23, 42, 0.95);
    border: 2px solid rgb(34, 211, 238);
    color: white;
    padding: 15px 20px;
    border-radius: 8px;
    font-size: 14px;
    z-index: 100;
    animation: slideIn 0.3s ease-in-out;
  `;
  notification.textContent = message;
  document.body.appendChild(notification);
  
  setTimeout(() => {
    notification.style.animation = 'slideOut 0.3s ease-in-out';
    setTimeout(() => notification.remove(), 300);
  }, duration);
}

function addRuleNotification(ruleData) {
  let nodeInfo = '';
  if (ruleData.type === 'temperature' && ruleData.nodeNames) {
    nodeInfo = ` (${ruleData.nodeNames.join(', ')})`;
  }
  
  const notification = {
    id: Date.now(),
    time: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
    type: ruleData.type,
    message: ruleData.message,
    roomName: ruleData.roomName ? `${ruleData.roomName}${nodeInfo}` : 'N/A',
    ruleData: JSON.parse(JSON.stringify(ruleData))
  };
  
  notifications.unshift(notification);
  
  // Keep only last 10 notifications
  if (notifications.length > 10) {
    notifications.pop();
  }
  
  displayNotifications();
}

function displayNotifications() {
  const placeholder = document.getElementById('notificationsPlaceholder');
  const content = document.getElementById('notificationsContent');
  const list = document.getElementById('notificationsList');
  
  if (notifications.length === 0) {
    placeholder.classList.remove('hidden');
    content.classList.add('hidden');
    list.innerHTML = '<p class="text-xs text-gray-500 text-center">No rules added yet</p>';
    return;
  }
  
  placeholder.classList.add('hidden');
  content.classList.remove('hidden');
  
  list.innerHTML = '';
  notifications.forEach(rule => {
    const item = document.createElement('div');
    const typeIcon = rule.type === 'temperature' ? '🌡️' : (rule.type === 'battery' ? '🔋' : '🔔');
    const typeName = rule.type === 'temperature' ? 'Temperature Alert' : (rule.type === 'battery' ? 'Battery Alert' : 'System Alert');
    const accentClass = rule.type === 'temperature' ? 'rule-notif-temp' : (rule.type === 'battery' ? 'rule-notif-battery' : '');
    item.className = `rule-notification-card ${accentClass}`;
    item.setAttribute('role', 'button');
    item.setAttribute('tabindex', '0');
    item.setAttribute('aria-label', `View ${typeName} details`);
    
    let nodeInfo = '';
    if (rule.type === 'temperature' && rule.nodeNames) {
      nodeInfo = ` (${rule.nodeNames.join(', ')})`;
    } else if (rule.type === 'battery' && rule.nodeName) {
      nodeInfo = ` (${rule.nodeName})`;
    }
    const roomNameStr = rule.roomName ? `${rule.roomName}${nodeInfo}` : 'N/A';
    
    
    const borderColor = rule.type === 'temperature' ? 'border-blue-500' : 'border-red-500';
    const dotColor = rule.type === 'temperature' ? 'bg-blue-500' : 'bg-red-500';

    item.innerHTML = `
      <div class="bg-white dark:bg-slate-900 border-2 border-[#10b981] dark:border-[#10b981]/25 rounded-2xl p-4 transition-all hover:shadow-lg hover:border-[#059669] dark:hover:border-emerald-500 mb-3 cursor-pointer">
        <div class="flex gap-4">
          <!-- Icon -->
          <div class="w-10 h-10 rounded-[10px] bg-[#18392B] text-[#10b981] flex items-center justify-center shrink-0">
             ${rule.type === 'temperature' ? '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 14.76V3.5a2.5 2.5 0 0 0-5 0v11.26a4.5 4.5 0 1 0 5 0z"/><path d="M11.5 7v4"/></svg>' : '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><rect x="1" y="6" width="18" height="12" rx="2" ry="2"/><line x1="23" y1="13" x2="23" y2="11"/></svg>'}
          </div>
          
          <!-- Content -->
          <div class="flex-1 min-w-0">
             <div class="font-bold text-[#10b981] text-sm mb-1">${typeName}</div>
             <div class="text-xs text-[#334155] dark:text-gray-300 font-medium leading-relaxed">${rule.message}</div>
          </div>
        </div>
      </div>
    `;


    item.addEventListener('click', () => openNotificationDetail(rule.id, rule.ruleData || rule));
    item.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openNotificationDetail(rule.id, rule.ruleData || rule);
      }
    });
    
    list.appendChild(item);
  });
}

function openNotificationDetail(ruleId, fallbackRuleData = null) {
  const rule = rules.find(r => r.id === ruleId) || fallbackRuleData;
  if (!rule) return;

  const modal = document.getElementById('notificationDetailModal');
  if (!modal) return;

  const typeLabel = document.getElementById('notificationDetailType');
  const title = document.getElementById('notificationDetailTitle');
  const meta = document.getElementById('notificationDetailMeta');
  const message = document.getElementById('notificationDetailMessage');
  const fields = document.getElementById('notificationDetailFields');
  const cleanValue = (value, fallback = '—') => {
    if (value === null || value === undefined || value === '') return fallback;
    return value;
  };

  // Resolve friendly room name from the rooms lookup
  let friendlyRoomName = 'N/A';
  if (rule.room && typeof rooms !== 'undefined' && rooms[rule.room]) {
    friendlyRoomName = rooms[rule.room].name;
  } else if (rule.roomName && typeof rooms !== 'undefined') {
    // Check if roomName is actually a room ID
    if (rooms[rule.roomName]) {
      friendlyRoomName = rooms[rule.roomName].name;
    } else if (!rule.roomName.startsWith('rm_')) {
      friendlyRoomName = rule.roomName;
    }
  }

  // Resolve friendly node names
  let friendlyNodeNames = 'N/A';
  if (Array.isArray(rule.nodeNames) && rule.nodeNames.length) {
    const cleanNames = rule.nodeNames.filter(n => !n.startsWith('nd_'));
    friendlyNodeNames = cleanNames.length ? cleanNames.join(', ') : rule.nodeNames.join(', ');
  } else if (rule.nodeName && !rule.nodeName.startsWith('nd_')) {
    friendlyNodeNames = rule.nodeName;
  }

  const scheduleText = [rule.startDate, rule.startTime, rule.endDate, rule.endTime].some(Boolean)
    ? `${rule.startDate || 'Any date'} ${rule.startTime ? formatTime12h(rule.startTime) : 'Any time'} → ${rule.endDate || 'Any date'} ${rule.endTime ? formatTime12h(rule.endTime) : 'Any time'}`
    : 'Always active';

  const typeName = rule.type === 'temperature' ? 'Temperature Alert' : (rule.type === 'battery' ? 'Battery Alert' : 'System Alert');

  if (typeLabel) typeLabel.textContent = rule.type === 'temperature' ? 'Temperature Rule' : 'Battery Rule';
  if (title) {
    title.textContent = typeName;
  }
  // Hide meta (no raw IDs)
  if (meta) meta.textContent = '';
  if (meta) meta.style.display = 'none';
  
  if (message) {
    message.textContent = rule.message || 'No message provided';
  }
  if (fields) {
    fields.innerHTML = `
      <div class="p-3 bg-gray-50 border-2 border-[#10b981] rounded-xl">
        <span class="block text-[10px] font-bold text-[#10b981] uppercase tracking-widest mb-1">Condition</span>
        <strong class="block text-sm font-bold text-black">${cleanValue(rule.condition)}</strong>
      </div>
      <div class="p-3 bg-gray-50 border-2 border-[#10b981] rounded-xl">
        <span class="block text-[10px] font-bold text-[#10b981] uppercase tracking-widest mb-1">Value</span>
        <strong class="block text-sm font-bold text-black">${cleanValue(rule.value)} ${cleanValue(rule.unit, '')}</strong>
      </div>
      <div class="p-3 bg-gray-50 border-2 border-[#10b981] rounded-xl">
        <span class="block text-[10px] font-bold text-[#10b981] uppercase tracking-widest mb-1">Room</span>
        <strong class="block text-sm font-bold text-black">${friendlyRoomName}</strong>
      </div>
      <div class="p-3 bg-gray-50 border-2 border-[#10b981] rounded-xl">
        <span class="block text-[10px] font-bold text-[#10b981] uppercase tracking-widest mb-1">Nodes</span>
        <strong class="block text-sm font-bold text-black">${friendlyNodeNames}</strong>
      </div>
      <div class="p-3 bg-gray-50 border-2 border-[#10b981] rounded-xl">
        <span class="block text-[10px] font-bold text-[#10b981] uppercase tracking-widest mb-1">Schedule</span>
        <strong class="block text-sm font-bold text-black">${scheduleText}</strong>
      </div>
      <div class="p-3 bg-gray-50 border-2 border-[#10b981] rounded-xl">
        <span class="block text-[10px] font-bold text-[#10b981] uppercase tracking-widest mb-1">Status</span>
        <strong class="block text-sm font-bold text-black">${rule.enabled === false ? 'Disabled' : 'Active'}</strong>
      </div>
    `;
  }
  
  const viewModalDeleteBtn = document.getElementById('viewModalDeleteBtn');
  if (viewModalDeleteBtn) {
    viewModalDeleteBtn.onclick = () => {
      closeNotificationDetailModal();
      deleteRule(rule.id);
    };
  }

  modal.classList.remove('hidden');
  modal.classList.add('flex');
}

function closeNotificationDetailModal() {
  const modal = document.getElementById('notificationDetailModal');
  if (!modal) return;
  modal.classList.add('hidden');
  modal.classList.remove('flex');
}
function removeNotification(notifId) {
  pendingDeleteNotificationId = notifId;
  pendingDeleteRuleId = null;
  pendingDeleteAllRules = false;
  pendingDeleteAllNotifications = false;
  setDeleteModalText('Confirm Deletion', 'Are you sure you want to delete this notification? This action cannot be undone.', 'Delete Notification');
  showDeleteConfirmModal();
}

function sendNotifications() {
  if (notifications.length === 0) {
    showNotification('⚠️ No notifications to send');
    return;
  }
  
  // Send browser notifications for each rule notification
  notifications.forEach(notif => {
    const title = `${notif.type === 'temperature' ? '🌡️' : '🔋'} ${notif.type.charAt(0).toUpperCase() + notif.type.slice(1)} Rule Alert`;
    const options = {
      body: `${notif.message}\n${notif.roomName}`,
      icon: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="cyan" stroke-width="2"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>',
      badge: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="cyan"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>'
    };
    
    // Request permission if not granted
    if (Notification.permission === 'granted') {
      new Notification(title, options);
    } else if (Notification.permission !== 'denied') {
      Notification.requestPermission().then(permission => {
        if (permission === 'granted') {
          new Notification(title, options);
        }
      });
    }
  });
  
  showNotification(`✓ ${notifications.length} notification${notifications.length > 1 ? 's' : ''} sent!`);
}
