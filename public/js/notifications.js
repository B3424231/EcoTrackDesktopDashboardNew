// ===== NOTIFICATIONS PAGE LOGIC =====

const pb = new PocketBase('http://127.0.0.1:8090');
const notificationReadStateKey = 'ecoTrackNotificationReadState';

let selectedRoomId = null;
let messages = [];
let isNotifying = false;
let lastTriggeredIds = new Set();
let buildings = {};
let floors = {};
let rooms = {};
let currentViewMessageId = null;
let currentNotificationFilter = 'all';
let pendingDeleteMessageId = null;
let isInitializing = false;

async function setupNotificationsPage() {
  if (isInitializing) return;
  isInitializing = true;
  try {
    await initializeNotifications();
    if (typeof resetNotificationCount === 'function') {
      resetNotificationCount();
    }
  } finally {
    isInitializing = false;
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', setupNotificationsPage);
} else {
  // Use a microtask so the DOM is fully ready even if readyState is 'interactive'
  Promise.resolve().then(setupNotificationsPage);
}

window.addEventListener('page:init', () => {
  if (window.location.pathname.includes('notifications.html') || window.location.hash.includes('notifications')) {
    setupNotificationsPage();
  }
});

async function initializeNotifications() {
  // Load rooms from PocketBase first
  await loadRooms();

  // Load messages from PocketBase/mock fallback
  await loadMockMessages();

  // Auto-select the room with unread notifications, or the first room
  const roomWithUnread = Object.values(rooms).find(r => 
    messages.some(m => m.room === r.id && !m.read && m.triggered)
  );

  if (roomWithUnread) {
    selectRoom(roomWithUnread);
  } else if (Object.keys(rooms).length > 0) {
    selectRoom(Object.values(rooms)[0]);
  }
  
  // Setup event listeners
  const refreshBtn = document.getElementById('refreshBtn');
  if (refreshBtn) refreshBtn.addEventListener('click', refreshMessages);
  const addBtn = document.getElementById('addMessageBtn');
  if (addBtn) addBtn.addEventListener('click', openMessageModal);
  document.getElementById('closeMessageModal').addEventListener('click', closeMessageModal);
  document.getElementById('closeMessageModalBtn').addEventListener('click', closeMessageModal);
  document.getElementById('autoSendBtn').addEventListener('click', addMessage);
  const notifyBtn = document.getElementById('notifyToggleBtn');
  if (notifyBtn) notifyBtn.addEventListener('click', toggleNotifications);
  const filterAllBtn = document.getElementById('notificationFilterAllBtn');
  const filterUnreadBtn = document.getElementById('notificationFilterUnreadBtn');
  const filterReadBtn = document.getElementById('notificationFilterReadBtn');
  if (filterAllBtn) filterAllBtn.addEventListener('click', () => setNotificationFilter('all'));
  if (filterUnreadBtn) filterUnreadBtn.addEventListener('click', () => setNotificationFilter('unread'));
  if (filterReadBtn) filterReadBtn.addEventListener('click', () => setNotificationFilter('read'));
  const clearAllMessagesBtn = document.getElementById('clearAllMessagesBtn');
  if (clearAllMessagesBtn) clearAllMessagesBtn.addEventListener('click', openClearAllModal);
  
  // Clear All confirmation modal listeners
  const confirmClearAllBtn = document.getElementById('confirmClearAllBtn');
  if (confirmClearAllBtn) confirmClearAllBtn.addEventListener('click', () => {
    closeClearAllModal();
    clearAllMessages();
  });
  const cancelClearAllBtn = document.getElementById('cancelClearAllBtn');
  if (cancelClearAllBtn) cancelClearAllBtn.addEventListener('click', closeClearAllModal);
  const clearAllModal = document.getElementById('clearAllModal');
  if (clearAllModal) clearAllModal.addEventListener('click', (e) => {
    if (e.target.id === 'clearAllModal') closeClearAllModal();
  });
  document.getElementById('closeViewMessageModal').addEventListener('click', closeViewMessageModal);
  document.getElementById('closeViewModalBtn').addEventListener('click', () => {
    if (currentViewMessageId) {
      deleteMessage(currentViewMessageId);
    }
  });

  const confirmDeleteBtn = document.getElementById('confirmDeleteBtn');
  if (confirmDeleteBtn) confirmDeleteBtn.addEventListener('click', confirmDeleteMessage);
  
  const cancelDeleteBtn = document.getElementById('cancelDeleteBtn');
  if (cancelDeleteBtn) cancelDeleteBtn.addEventListener('click', cancelDeleteMessage);
  
  const confirmDeleteModal = document.getElementById('confirmDeleteModal');
  if (confirmDeleteModal) confirmDeleteModal.addEventListener('click', (e) => {
    if (e.target.id === 'confirmDeleteModal') cancelDeleteMessage();
  });
  
  // Global notification dialog listeners
  if (document.getElementById('goToNotificationsBtn')) {
    document.getElementById('goToNotificationsBtn').addEventListener('click', () => {
      window.location.href = 'Notification.html';
    });
  }
  
  // Close modal when clicking outside
  document.getElementById('messageModal').addEventListener('click', (e) => {
    if (e.target.id === 'messageModal') {
      closeMessageModal();
    }
  });
  
  // Close view modal when clicking outside
  document.getElementById('viewMessageModal').addEventListener('click', (e) => {
    if (e.target.id === 'viewMessageModal') {
      closeViewMessageModal();
    }
  });
  
  // Start checking for triggered notifications
  startNotificationCheck();
  
  // Handle pending navigation from native notifications
  const pendingNavStr = sessionStorage.getItem('pendingNav');
  if (pendingNavStr) {
    try {
      const pendingNav = JSON.parse(pendingNavStr);
      sessionStorage.removeItem('pendingNav');
      if (pendingNav.room && rooms[pendingNav.room]) {
        selectRoom(rooms[pendingNav.room]);
      }
      if (pendingNav.highlight) {
        setTimeout(() => {
          const row = document.querySelector(`tr[data-id="${pendingNav.highlight}"]`);
          if (row) {
            row.classList.add('bg-cyan-900/40', 'border', 'border-cyan-500', 'shadow-[0_0_15px_rgba(34,211,238,0.5)]', 'highlighted-alert');
            row.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
        }, 150);
      }
    } catch(e) {}
  }
}

// Global click handler to dismiss alert highlight
document.addEventListener('click', (e) => {
  const row = e.target.closest('tr.highlighted-alert');
  if (row) {
    row.classList.remove('bg-cyan-900/40', 'border', 'border-cyan-500', 'shadow-[0_0_15px_rgba(34,211,238,0.5)]', 'highlighted-alert');
  }
});

async function loadRooms() {
  const roomsList = document.getElementById('roomsList');
  
  try {
    const roomRecords = await pb.collection('rooms').getFullList({ sort: 'created' });
    const floorRecords = await pb.collection('floors').getFullList({ sort: 'created' });
    const buildingRecords = await pb.collection('buildings').getFullList({ sort: 'created' });
    const nodeRecords = await pb.collection('nodes').getFullList();
    
    rooms = {};
    buildings = {};
    floors = {};
    
    buildingRecords.forEach(b => buildings[b.id] = b);
    floorRecords.forEach(f => floors[f.id] = f);
    
    roomRecords.forEach(record => {
      const roomNodes = nodeRecords
        .filter(n => n.room_id === record.id)
        .map(n => ({
          id: n.name,
          pb_id: n.id,
          name: n.name,
          aircon_type: n.aircon_type || 'Split Type (Inverter)',
          status: n.status || 'offline',
          temp: n.temp || 0,
          pressure: n.pressure || 0,
          battery: n.battery || 0,
          rssi: n.rssi || 0
        }));
      rooms[record.id] = { ...record, nodeLimit: record.node_limit || 5, nodes: roomNodes };
    });
  } catch (error) {
    console.warn('PocketBase load error (rooms):', error);
  }
  
  renderHierarchy();
}

function renderHierarchy() {
  const roomsList = document.getElementById('roomsList');
  roomsList.innerHTML = '';
  
  if (Object.keys(buildings).length === 0 && Object.keys(rooms).length === 0) {
    roomsList.innerHTML = '<div class="text-sm text-gray-500 text-center mt-4">No locations available.</div>';
    return;
  }
  
  const buildingFloors = {};
  Object.values(buildings).forEach(b => buildingFloors[b.id] = []);
  Object.values(floors).forEach(f => {
    if (buildingFloors[f.building_id]) buildingFloors[f.building_id].push(f);
  });
  
  const floorRooms = {};
  Object.values(floors).forEach(f => floorRooms[f.id] = []);
  Object.values(rooms).forEach(r => {
    if (r.floor_id && floorRooms[r.floor_id]) floorRooms[r.floor_id].push(r);
  });
  
  Object.values(buildings).forEach(building => {
    const bDiv = document.createElement('div');
    bDiv.className = 'mb-2';
    
    const bHeader = document.createElement('div');
    bHeader.className = 'flex items-center gap-2 bg-[#10b981]/10 px-3 py-2 rounded-t border-b border-[#10b981]/30 dark:border-[#10b981]/20 cursor-pointer hover:bg-[#10b981]/20 transition-colors';
    bHeader.innerHTML = `
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" class="text-[#10b981]">
        <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
        <polyline points="9 22 9 12 15 12 15 22" />
      </svg>
      <span class="font-bold text-[#18392B] dark:text-[#a7f3d0] text-sm">${building.name}</span>
    `;
    
    const floorsContainer = document.createElement('div');
    floorsContainer.className = 'bg-white dark:bg-slate-900 border-x border-b border-gray-200 dark:border-white/5 rounded-b p-2 flex flex-col gap-2';
    
    bHeader.addEventListener('click', () => {
      floorsContainer.style.display = floorsContainer.style.display === 'none' ? 'flex' : 'none';
    });
    
    const myFloors = buildingFloors[building.id] || [];
    if (myFloors.length === 0) floorsContainer.innerHTML = '<div class="text-xs text-gray-400 dark:text-gray-500 p-2 text-center">No floors</div>';
    
    myFloors.forEach(floor => {
      const fDiv = document.createElement('div');
      fDiv.className = 'border border-gray-100 dark:border-white/5 rounded bg-gray-50 dark:bg-slate-950/40';
      
      const fHeader = document.createElement('div');
      fHeader.className = 'flex items-center px-2 py-1 border-b border-gray-100 dark:border-white/5 cursor-pointer hover:bg-gray-100 dark:hover:bg-slate-800/60';
      fHeader.innerHTML = `
        <span class="text-xs font-semibold text-gray-700 dark:text-gray-200 flex items-center gap-1">
          <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" class="text-gray-400 dark:text-gray-500">
             <rect x="4" y="4" width="16" height="16" rx="2" ry="2" />
             <line x1="4" y1="12" x2="20" y2="12" />
          </svg>${floor.name}
        </span>
      `;
      
      const roomsContainer = document.createElement('div');
      roomsContainer.className = 'p-1 flex flex-col gap-1';
      
      fHeader.addEventListener('click', () => {
        roomsContainer.style.display = roomsContainer.style.display === 'none' ? 'flex' : 'none';
      });
      
      const myRooms = floorRooms[floor.id] || [];
      if (myRooms.length === 0) roomsContainer.innerHTML = '<div class="text-[10px] text-gray-400 dark:text-gray-500 p-1 text-center">No rooms</div>';
      
      myRooms.forEach(room => {
        const roomItem = document.createElement('div');
        const occupancy = room.nodeLimit > 0 ? Math.min((room.nodes.length / room.nodeLimit) * 100, 100) : 0;
        roomItem.className = 'room-item bg-white dark:bg-slate-900 border border-gray-200 dark:border-white/5 p-2 rounded cursor-pointer relative hover:border-[#10b981] transition-colors';
        roomItem.setAttribute('data-room', room.id);
        roomItem.innerHTML = `
          <span id="roomBadge-${room.id}" class="hidden absolute -top-1.5 -right-1.5 bg-red-600 text-white text-[9px] font-bold rounded-full w-4 h-4 flex items-center justify-center shadow-sm z-10">0</span>
          <div class="flex items-center gap-2 mb-1">
            <div class="min-w-0 flex-1">
              <p class="text-xs font-bold text-[#18392B] dark:text-[#a7f3d0] truncate">${room.name}</p>
            </div>
            <div class="text-right shrink-0">
              <p class="text-[8px] uppercase font-bold text-gray-400 dark:text-gray-500">Nodes</p>
              <p class="text-[10px] font-bold text-[#18392B] dark:text-emerald-400">${room.nodes.length}/${room.nodeLimit}</p>
            </div>
          </div>
          <div class="h-1.5 w-full bg-gray-100 dark:bg-slate-800 rounded-full overflow-hidden">
            <div class="h-full bg-[#10b981] rounded-full" style="width: ${occupancy}%;"></div>
          </div>
        `;
        roomItem.addEventListener('click', (e) => {
          e.stopPropagation();
          selectRoom(room);
        });
        roomsContainer.appendChild(roomItem);
      });
      
      fDiv.appendChild(fHeader);
      fDiv.appendChild(roomsContainer);
      floorsContainer.appendChild(fDiv);
    });
    
    bDiv.appendChild(bHeader);
    bDiv.appendChild(floorsContainer);
    roomsList.appendChild(bDiv);
  });
}

function selectRoom(room) {
  if (!room) return;
  const resolvedRoom = typeof room === 'string' ? (rooms[room] || { id: room }) : (rooms[room.id] || room);
  selectedRoomId = String(resolvedRoom.id || '').trim();
  
  // Update selection styling
  document.querySelectorAll('.room-item').forEach(item => {
    item.classList.remove('border-[#18392B]', 'bg-green-50', 'shadow-md', 'dark:border-[#10b981]', 'dark:bg-emerald-950/20');
    item.classList.add('border-[#10b981]', 'bg-white', 'dark:border-white/10', 'dark:bg-slate-900/60');
    item.setAttribute('aria-selected', 'false');
  });
  
  const roomEl = document.querySelector(`[data-room="${resolvedRoom.id}"]`);
  if (roomEl) {
    roomEl.classList.remove('border-[#10b981]', 'bg-white', 'dark:border-white/10', 'dark:bg-slate-900/60');
    roomEl.classList.add('border-[#18392B]', 'bg-green-50', 'shadow-md', 'dark:border-[#10b981]', 'dark:bg-emerald-950/20');
    roomEl.setAttribute('aria-selected', 'true');
  }
  
  // Display nodes for selected room
  displayRoomNodes(resolvedRoom);
  
  // Show messages table when room is selected
  const tableContainer = document.getElementById('messagesTableContainer');
  if (tableContainer) {
    tableContainer.classList.remove('hidden');
  }

  // Render what we already have immediately so the table is never blank
  updateMessagesTable();

  // Then silently refresh from PocketBase in the background to catch any new records
  pb.collection('notifications').getFullList({ sort: '-created' })
    .then(records => {
      const readState = loadReadStateMap();
      const freshMessages = records.map(r => {
        let roomId = String(r.room_id || r.roomId || r.room || '').trim();
        if (!roomId || !rooms[roomId]) {
          const firstRoomId = Object.keys(rooms)[0];
          if (firstRoomId) roomId = firstRoomId;
        }
        return {
          pbId: r.id,
          id: r.id,
          time: r.time,
          date: r.date,
          content: r.content,
          room: roomId,
          triggered: r.triggered,
          read: Boolean(readState[r.id] || readState[r.pbId] || readState[String(r.pbId || r.id_internal || r.id || '')]),
        };
      });
      // Only update if something changed so we don't flicker unnecessarily
      if (JSON.stringify(freshMessages.map(m => m.id + m.triggered + m.read))
          !== JSON.stringify(messages.map(m => m.id + m.triggered + m.read))) {
        messages = freshMessages;
        updateMessagesTable();
      }
    })
    .catch(err => console.warn('Background notification refresh failed:', err));
}

async function loadMockMessages() {
  const readState = loadReadStateMap();

  // Load messages from PocketBase strictly without mock data
  try {
    const records = await pb.collection('notifications').getFullList({ sort: '-created' });
    messages = records.map(r => {
      let roomId = String(r.room_id || r.roomId || r.room || '').trim();
      if (!roomId || !rooms[roomId]) {
        const firstRoomId = Object.keys(rooms)[0];
        if (firstRoomId) roomId = firstRoomId;
      }
      return {
        pbId: r.id,
        id: r.id,
        time: r.time,
        date: r.date,
        content: r.content,
        room: roomId,
        triggered: r.triggered,
        read: Boolean(readState[r.id] || readState[r.pbId] || readState[String(r.pbId || r.id_internal || r.id || '')]),
      };
    });
  } catch (error) {
    console.warn('PocketBase load error (notifications):', error);
    messages = [];
  }
  
  // Always re-render so the table reflects the latest state
  updateMessagesTable();
}

function loadReadStateMap() {
  try {
    return JSON.parse(localStorage.getItem(notificationReadStateKey) || '{}') || {};
  } catch (error) {
    return {};
  }
}

function saveReadStateMap(stateMap) {
  localStorage.setItem(notificationReadStateKey, JSON.stringify(stateMap));
  if (typeof window.syncNotificationBadges === 'function') window.syncNotificationBadges();
}

function getNotificationStateKey(message) {
  return String(message?.pbId || message?.id_internal || message?.id || '');
}

function markMessageAsRead(messageId) {
  const message = messages.find(item => item.id === messageId);
  if (!message || message.read) return;

  message.read = true;
  const stateMap = loadReadStateMap();
  stateMap[getNotificationStateKey(message)] = true;
  saveReadStateMap(stateMap);
  updateMessagesTable();
}

function setNotificationFilter(filter) {
  currentNotificationFilter = filter;

  document.querySelectorAll('.notification-filter-btn').forEach(button => {
    const isActive = button.dataset.filter === filter;
    if (isActive) {
      button.classList.remove('bg-white', 'text-gray-700', 'border', 'border-[#10b981]');
      button.classList.add('bg-[#0b291d]', 'text-white');
    } else {
      button.classList.remove('bg-[#0b291d]', 'text-white');
      button.classList.add('bg-white', 'text-gray-700', 'border', 'border-[#10b981]');
    }
  });

  updateMessagesTable();
}

function _isMessageDue(message) {
  if (!message?.date || !message?.time) return false;
  const now = new Date();
  const today = now.toISOString().split('T')[0];
  if (message.date < today) return true;
  if (message.date > today) return false;

  const nowTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  return message.time <= nowTime;
}


async function displayRoomNodes(room) {
  const nodesDisplay = document.querySelector('#nodesDisplay .flex');
  if (!nodesDisplay) return;
  nodesDisplay.innerHTML = '';
  let roomNodes = Array.isArray(room.nodes) ? room.nodes : [];
  if (roomNodes.length === 0 && typeof EcoTrackDataLayer?.getAllRooms === 'function') {
    const fallbackRoom = EcoTrackDataLayer.getAllRooms().find(r => r.id === room.id);
    if (fallbackRoom && Array.isArray(fallbackRoom.nodes)) {
      roomNodes = fallbackRoom.nodes;
    }
  }
  
  if (roomNodes.length === 0) {
    nodesDisplay.innerHTML = '<p class="text-gray-500 text-sm">No nodes in this room</p>';
    return;
  }

  const allNodes = typeof EcoTrackDataLayer?.getAllNodes === 'function'
    ? EcoTrackDataLayer.getAllNodes()
    : [];
  
  for (const nodeEntry of roomNodes) {
    let node = typeof nodeEntry === 'string'
      ? allNodes.find(n => n.id === nodeEntry) || { id: nodeEntry, name: nodeEntry }
      : { ...nodeEntry };
      
    // Fetch live data from PocketBase if available
    if (typeof pb !== 'undefined') {
      try {
        const telem = await pb.collection('telemetry').getFirstListItem(`node_id.name='${node.id}'`, { sort: '-created' });
        node.temp = telem.temperature;
        node.pressure = telem.pressure;
        node.battery = telem.battery;
        node.rssi = telem.rssi;
        node.status = telem.status;
      } catch (e) {
        // Fallback to nodes config if no telemetry exists
        try {
          const nodeRecord = await pb.collection('nodes').getFirstListItem(`name='${node.id}'`);
          if (!node.status) node.status = nodeRecord.status;
        } catch (err) {}
      }
    }

    const temp = Number(node.temp ?? node.temperature ?? 0);
    const pressure = Number(node.pressure ?? 0);
    const battery = Number(node.battery ?? 0);
    const signal = Number(node.rssi ?? node.signal ?? 0);
    const isOnline = String(node.status ?? '').toLowerCase() === 'online';
    const batteryPercent = Math.round((battery / 4.2) * 100);
    const signalBars = (signal > -60) ? 4 : (signal > -70) ? 3 : (signal > -80) ? 2 : 1;

    let batteryColor = '#34d399';
    if (batteryPercent < 20) batteryColor = '#f87171';
    else if (batteryPercent < 50) batteryColor = '#fbbf24';
    
    let signalColorClass = 'text-rose-400';
    if (signalBars >= 4) signalColorClass = 'text-emerald-400';
    else if (signalBars >= 3) signalColorClass = 'text-emerald-400';
    else if (signalBars >= 2) signalColorClass = 'text-amber-400';

    const snowflakeSvg = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" class="mb-0.5"><line x1="12" y1="2" x2="12" y2="22"/><path d="M20 12H4"/><path d="m6 8 6 4-6 4"/><path d="m18 8-6 4 6 4"/><path d="m8 4 4 4 4-4"/><path d="m8 20 4-4 4 4"/></svg>`;
    const fanSvg = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" class="mb-0.5"><path d="M10.827 16.379a6.082 6.082 0 0 1-8.618-7.002l5.412 1.45a6.082 6.082 0 0 1 7.002-8.618l-1.45 5.412a6.082 6.082 0 0 1 8.618 7.002l-5.412-1.45a6.082 6.082 0 0 1-7.002 8.618l1.45-5.412Z"/><path d="M12 12v.01"/></svg>`;
    const powerSvg = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" class="mb-0.5"><path d="M18.36 6.64a9 9 0 1 1-12.73 0"/><line x1="12" y1="2" x2="12" y2="12"/></svg>`;

    let acState = 'ACTIVE COOLING';
    let activeIconSvg = snowflakeSvg;
    
    if (temp >= 28) {
      acState = 'OFF';
      activeIconSvg = powerSvg;
    } else if (temp >= 26) {
      acState = 'FAN ONLY';
      activeIconSvg = fanSvg;
    } else {
      acState = 'ACTIVE COOLING';
      activeIconSvg = snowflakeSvg;
    }

    if (!isOnline) { 
      acState = 'OFF'; 
      activeIconSvg = powerSvg;
    }

    const thermSvg = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" class="mb-0.5"><path d="M14 14.76V3.5a2.5 2.5 0 0 0-5 0v11.26a4.5 4.5 0 1 0 5 0z"/></svg>`;
    const gaugeSvg = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" class="mb-0.5"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>`;

    const nodeCard = document.createElement('div');
    nodeCard.className = 'selected-node-card bg-white dark:bg-slate-900 rounded-2xl p-4 flex-shrink-0 w-[20rem] border-[2px] border-[#10b981] dark:border-[#10b981]/25 shadow-sm';
    let signalColorClassUpdated = signalBars >= 3 ? 'text-gray-800 dark:text-gray-200' : 'text-gray-500 dark:text-gray-500';
    nodeCard.innerHTML = `
      <div class="flex items-center justify-between mb-1">
        <div class="text-[10px] uppercase tracking-widest text-[#10b981] font-bold">Selected Sensor</div>
        <div class="flex items-center gap-3">
          <div class="flex items-center gap-1.5">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" class="${signalColorClassUpdated}">
              <rect x="2" y="16" width="4" height="6" rx="1" fill="currentColor" opacity="${signalBars >= 1 ? 1 : 0.25}"/>
              <rect x="8" y="11" width="4" height="11" rx="1" fill="currentColor" opacity="${signalBars >= 2 ? 1 : 0.25}"/>
              <rect x="14" y="6" width="4" height="16" rx="1" fill="currentColor" opacity="${signalBars >= 3 ? 1 : 0.25}"/>
              <rect x="20" y="1" width="4" height="21" rx="1" fill="currentColor" opacity="${signalBars >= 4 ? 1 : 0.25}"/>
            </svg>
          </div>
          <div class="flex items-center gap-1">
            <svg viewBox="0 0 24 16" width="20" height="13" fill="none">
              <rect x="0.5" y="1" width="20" height="14" rx="2.5" stroke="#10b981" stroke-width="1.5"/>
              <rect x="21" y="5" width="2.5" height="6" rx="1" fill="#10b981"/>
              <rect x="2.5" y="3" width="${Math.min(batteryPercent, 100) * 0.16}" height="10" rx="1.5" fill="#10b981"/>
            </svg>
            <span class="text-[11px] text-gray-700 dark:text-gray-200 font-bold">${batteryPercent.toFixed(0)}%</span>
          </div>
        </div>
      </div>
      <div class="flex items-center justify-between gap-3 mb-4 mt-1">
        <h4 class="text-[#18392B] dark:text-[#a7f3d0] font-bold text-lg leading-tight truncate">${node.name || node.id}</h4>
        <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[9px] font-bold tracking-widest uppercase whitespace-nowrap ${isOnline ? 'bg-green-100 dark:bg-emerald-950/20 text-[#10b981] dark:text-emerald-400' : 'bg-red-100 dark:bg-rose-950/20 text-red-500 dark:text-rose-400'}">
          <span class="w-1.5 h-1.5 rounded-full ${isOnline ? 'bg-[#10b981]' : 'bg-red-500'}"></span>
          ${isOnline ? 'Online' : 'Offline'}
        </span>
      </div>
      <div class="grid grid-cols-3 gap-2 text-sm">
        <div class="rounded-lg bg-gray-50 dark:bg-slate-950/40 border-[2px] border-[#10b981] dark:border-[#10b981]/20 p-2 flex flex-col items-center justify-center text-center">
          <div class="text-[#10b981] mb-1">${thermSvg}</div>
          <div class="uppercase tracking-widest text-[#18392B] dark:text-cyan-400 text-[8px] font-bold mb-1 whitespace-nowrap">Temp</div>
          <div class="text-[#18392B] dark:text-[#a7f3d0] font-bold text-[0.95rem] leading-none">${temp.toFixed(1)}<span class="text-[0.55rem] text-gray-500 dark:text-gray-400 ml-0.5">°C</span></div>
        </div>
        <div class="rounded-lg bg-gray-50 dark:bg-slate-950/40 border-[2px] border-[#10b981] dark:border-[#10b981]/20 p-2 flex flex-col items-center justify-center text-center">
          <div class="text-[#18392B] dark:text-[#10b981] mb-1">${gaugeSvg}</div>
          <div class="uppercase tracking-widest text-[#18392B] dark:text-cyan-400 text-[8px] font-bold mb-1 whitespace-nowrap">Air Press</div>
          <div class="text-[#18392B] dark:text-[#a7f3d0] font-bold text-[0.95rem] leading-none">${pressure.toFixed(1)}<span class="text-[0.55rem] text-gray-500 dark:text-gray-400 ml-0.5">kPa</span></div>
        </div>
        <div class="rounded-lg bg-gray-50 dark:bg-slate-950/40 border-[2px] border-[#10b981] dark:border-[#10b981]/20 p-2 flex flex-col items-center justify-center text-center">
          <div class="text-[#10b981] mb-1">${activeIconSvg}</div>
          <div class="uppercase tracking-widest text-[#18392B] dark:text-cyan-400 text-[8px] font-bold mb-1 whitespace-nowrap">AC State</div>
          <div class="text-[#18392B] dark:text-[#a7f3d0] font-bold text-[0.6rem] leading-tight uppercase tracking-tighter">${acState}</div>
        </div>
      </div>
    `;
    nodesDisplay.appendChild(nodeCard);
  }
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

// ===== MESSAGES & NOTIFICATIONS =====
function openMessageModal() {
  document.getElementById('messageModal').style.display = 'flex';
  document.getElementById('composerMessageInput').focus();
}

function closeMessageModal() {
  document.getElementById('messageModal').style.display = 'none';
  document.getElementById('composerMessageInput').value = '';
  document.getElementById('messageTime').value = '';
  document.getElementById('messageDate').value = '';
}

async function addMessage() {
  const messageText = document.getElementById('composerMessageInput').value.trim();
  const time = document.getElementById('messageTime').value;
  const date = document.getElementById('messageDate').value;
  
  if (!messageText) {
    showNotification('⚠️ Please enter a message');
    return;
  }
  
  if (!time) {
    showNotification('⚠️ Please set a send time');
    return;
  }
  
  if (!date) {
    showNotification('⚠️ Please set a send date');
    return;
  }
  
  if (!selectedRoomId) {
    showNotification('⚠️ Please select a room first');
    return;
  }
  
  // Add message to array
  const messageData = {
    time: time,
    date: date,
    content: messageText,
    room_id: selectedRoomId,
    triggered: false
  };
  
  try {
    const newRecord = await pb.collection('notifications').create(messageData);
    messageData.pbId = newRecord.id;
    messageData.id = newRecord.id;
    messageData.room = selectedRoomId;
    messages.push(messageData);
    updateMessagesTable();
    closeMessageModal();
    showNotification(`✓ Message scheduled for ${time}`);
  } catch (error) {
    console.error('Error saving notification to DB', error);
    showNotification('⚠️ Error saving to database');
  }
}

function updateRoomBadges() {
  Object.keys(rooms).forEach(roomId => {
    // Count unread triggered messages for this room
    const unreadCount = messages.filter(m => m.room === roomId && !m.read && m.triggered).length;
    const badgeEl = document.getElementById(`roomBadge-${roomId}`);
    if (badgeEl) {
      if (unreadCount > 0) {
        badgeEl.textContent = unreadCount;
        badgeEl.classList.remove('hidden');
      } else {
        badgeEl.classList.add('hidden');
      }
    }
  });
}

function updateMessagesTable() {
  updateRoomBadges();
  
  const tbody = document.getElementById('messagesTableBody');
  const dot = document.getElementById('unreadFilterDot');

  if (!selectedRoomId) {
    tbody.innerHTML = '<tr class="text-sm text-gray-500"><td colspan="7" class="px-4 py-8 text-center">Select a room to view notifications</td></tr>';
    if (dot) dot.classList.add('hidden');
    return;
  }

  // Dynamically show/hide the Unread filter indicator dot
  const roomUnreadCount = messages.filter(m => m.room === selectedRoomId && !m.read && m.triggered).length;
  if (dot) {
    if (roomUnreadCount > 0) {
      dot.classList.remove('hidden');
    } else {
      dot.classList.add('hidden');
    }
  }

  console.log('UpdateMessagesTable - all messages:', messages.length, messages);
  console.log('UpdateMessagesTable - selectedRoomId:', selectedRoomId);
  const filtered = messages.filter(msg => {
    if (msg.room !== selectedRoomId) return false;
    if (currentNotificationFilter === 'read') return Boolean(msg.read);
    if (currentNotificationFilter === 'unread') return !msg.read;
    return true;
  });
  if (filtered.length === 0) {
    const emptyText = currentNotificationFilter === 'read'
      ? 'No read messages in this room'
      : currentNotificationFilter === 'unread'
        ? 'No unread messages in this room'
        : 'No messages scheduled for this room';
    tbody.innerHTML = `<tr class="text-sm text-gray-500"><td colspan="7" class="px-4 py-8 text-center">${emptyText}</td></tr>`;
    return;
  }
  
  tbody.innerHTML = '';
  filtered.forEach(msg => {
    const room = rooms[msg.room];
    let actualContent = msg.content;
    let specificNodeId = null;
    
    if (actualContent && actualContent.includes('|||')) {
      const parts = actualContent.split('|||');
      specificNodeId = parts[0];
      actualContent = parts.slice(1).join('|||');
    }
    
    let nodeNames = [];
    if (specificNodeId && Array.isArray(room?.nodes)) {
       const nodeObj = room.nodes.find(n => (typeof n === 'string' ? n === specificNodeId : n.id === specificNodeId));
       if (nodeObj) {
         nodeNames = [typeof nodeObj === 'string' ? nodeObj : nodeObj.name || nodeObj.id];
       } else {
         nodeNames = [specificNodeId];
       }
    } else {
      nodeNames = Array.isArray(room?.nodes)
        ? room.nodes.map(n => (typeof n === 'string' ? n : n.name || n.id)).filter(Boolean)
        : [];
    }
    
    let acType = 'Mixed/Various';
    if (specificNodeId) {
      // Find node globally to get its aircon_type
      for (const r of Object.values(rooms)) {
        const found = r.nodes?.find(n => n.id === specificNodeId || n.pb_id === specificNodeId);
        if (found) { acType = found.aircon_type; break; }
      }
    } else if (msg.room_id && rooms[msg.room_id] && rooms[msg.room_id].nodes && rooms[msg.room_id].nodes.length === 1) {
      acType = rooms[msg.room_id].nodes[0].aircon_type;
    } else {
      acType = 'Split Type (Inverter)';
    }
    
    const nodeLabel = nodeNames.length ? nodeNames.join(', ') : '—';
    const row = document.createElement('tr');
    row.className = `bg-white border-b-[2px] border-[#10b981] hover:bg-green-50 text-sm transition-colors cursor-pointer`;
    row.setAttribute('data-id', msg.id);
    row.innerHTML = `
      <td class="px-6 py-4 align-middle">
        <div class="flex flex-col gap-1.5">
          <span class="font-bold text-[#18392B] text-sm">${msg.time}</span>
          <span class="inline-flex items-center px-2 py-0.5 rounded-full text-[9px] font-bold tracking-widest uppercase bg-green-100 text-[#10b981] w-fit">
            ${msg.triggered ? 'Triggered' : 'Scheduled'}
          </span>
        </div>
      </td>
      <td class="px-6 py-4 align-middle">
        <div class="flex items-center gap-2 text-gray-500 font-medium text-sm">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2">
            <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/>
            <line x1="16" y1="2" x2="16" y2="6"/>
            <line x1="8" y1="2" x2="8" y2="6"/>
            <line x1="3" y1="10" x2="21" y2="10"/>
          </svg>
          ${msg.date}
        </div>
      </td>
      <td class="px-6 py-4 align-middle">
        <div class="flex flex-col">
          <div class="font-bold text-[#18392B] text-sm">${nodeLabel}</div>
          <div class="text-gray-400 text-xs mt-0.5">${nodeNames.length ? `${nodeNames.length} node${nodeNames.length > 1 ? 's' : ''}` : 'Room-wide broadcast'}</div>
        </div>
      </td>
      <td class="px-6 py-4 align-middle text-[#18392B] text-sm font-bold whitespace-nowrap">
        ${acType}
      </td>
      <td class="px-6 py-4 align-middle">
        <div class="text-[#18392B] text-sm font-medium">
          ${actualContent.substring(0, 96)}${actualContent.length > 96 ? '...' : ''}
        </div>
      </td>
      <td class="px-6 py-4 align-middle text-center">
        <span class="inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-bold tracking-wider uppercase ${msg.read ? 'bg-gray-100 text-gray-500' : 'bg-red-100 text-red-600'}">
          ${msg.read ? 'Read' : 'Unread'}
        </span>
      </td>
      <td class="px-6 py-4 align-middle">
        <button class="deleteTableBtn flex items-center gap-2 px-4 py-1.5 bg-white border border-red-200 text-red-500 rounded-lg text-xs font-bold hover:bg-red-50 transition-colors" data-id="${msg.id}">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M3 6h18" />
            <path d="M8 6V4h8v2" />
            <path d="M6 6l1 14h10l1-14" />
          </svg>
          Remove
        </button>
      </td>
    `;
    
    // Make row clickable to view details
    row.addEventListener('click', (e) => {
      // Don't open modal if clicking the delete button
      if (e.target.classList.contains('deleteTableBtn')) {
        return;
      }
      markMessageAsRead(msg.id);
      openViewMessageModal(msg);
    });
    
    row.querySelector('.deleteTableBtn').addEventListener('click', () => deleteMessage(msg.id));
    tbody.appendChild(row);
  });
}

function refreshMessages() {
  const refreshBtn = document.getElementById('refreshBtn');
  const icon = refreshBtn.querySelector('svg');
  
  // Add spin animation
  icon.classList.add('spin-icon');
  
  // Remove animation class after it completes
  setTimeout(() => {
    icon.classList.remove('spin-icon');
  }, 1000);
  
  updateMessagesTable();
  showNotification('✓ Messages refreshed');
}

function deleteMessage(id) {
  pendingDeleteMessageId = id;
  const modal = document.getElementById('confirmDeleteModal');
  if (modal) {
    modal.classList.remove('hidden');
    setTimeout(() => {
      modal.querySelector('div').classList.remove('scale-100', 'scale-95');
      modal.querySelector('div').classList.add('scale-100');
    }, 10);
  }
}

async function confirmDeleteMessage() {
  if (!pendingDeleteMessageId) return;
  const id = pendingDeleteMessageId;
  const msgToDelete = messages.find(m => m.id === id);
  if (msgToDelete && msgToDelete.pbId) {
    try {
      await pb.collection('notifications').delete(msgToDelete.pbId);
    } catch(e) {
      console.warn('Failed to delete from PB:', e);
    }
  }

  const stateMap = loadReadStateMap();
  const stateKey = getNotificationStateKey(msgToDelete);
  if (stateKey && stateMap[stateKey]) {
    delete stateMap[stateKey];
    saveReadStateMap(stateMap);
  }
  
  messages = messages.filter(m => m.id !== id);
  
  // Update global badge
  if (typeof resetNotificationCount === 'function') {
    resetNotificationCount();
  }
  // Update the view
  updateMessagesTable();
  if (document.getElementById('viewMessageModal').style.display !== 'none') {
    closeViewMessageModal();
  }
  
  showNotification('Message deleted');
  cancelDeleteMessage();
}

function cancelDeleteMessage() {
  pendingDeleteMessageId = null;
  const modal = document.getElementById('confirmDeleteModal');
  if (modal) {
    modal.querySelector('div').classList.remove('scale-100');
    modal.querySelector('div').classList.add('scale-95');
    setTimeout(() => {
      modal.classList.add('hidden');
    }, 200);
  }
}

function openClearAllModal() {
  if (!selectedRoomId) return;
  const roomMessages = messages.filter(m => m.room === selectedRoomId);
  if (roomMessages.length === 0) {
    showNotification('No notifications to clear');
    return;
  }
  const modal = document.getElementById('clearAllModal');
  if (modal) modal.classList.remove('hidden');
}

function closeClearAllModal() {
  const modal = document.getElementById('clearAllModal');
  if (modal) modal.classList.add('hidden');
}

async function clearAllMessages() {
  if (!selectedRoomId) return;

  const roomMessages = messages.filter(message => message.room === selectedRoomId);
  if (roomMessages.length === 0) return;

  await Promise.all(roomMessages.map(async (message) => {
    if (message.pbId) {
      try {
        await pb.collection('notifications').delete(message.pbId);
      } catch (error) {
        console.warn('Failed to delete notification during clear all:', error);
      }
    }
  }));

  const removedTriggeredCount = roomMessages.filter(message => message.triggered).length;
  const stateMap = loadReadStateMap();
  roomMessages.forEach(message => {
    const stateKey = getNotificationStateKey(message);
    if (stateKey && stateMap[stateKey]) {
      delete stateMap[stateKey];
    }
  });
  saveReadStateMap(stateMap);
  messages = messages.filter(message => message.room !== selectedRoomId);

  if (typeof resetNotificationCount === 'function') {
    resetNotificationCount();
  }

  updateMessagesTable();
  showNotification('Notifications cleared');
}

// ===== VIEW MESSAGE MODAL =====
function openViewMessageModal(message) {
  markMessageAsRead(message.id);
  let actualContent = message.content;
  let specificNodeId = null;
  if (actualContent && actualContent.includes('|||')) {
    const parts = actualContent.split('|||');
    specificNodeId = parts[0];
    actualContent = parts.slice(1).join('|||');
  }
  
  const roomRef = rooms[message.room] || rooms[selectedRoomId];
  const roomLabel = roomRef?.name || rooms[message.room]?.name || message.room || 'Unassigned';
  
  let nodeNames = [];
  if (specificNodeId && Array.isArray(roomRef?.nodes)) {
     const nodeObj = roomRef.nodes.find(n => (typeof n === 'string' ? n === specificNodeId : n.id === specificNodeId));
     if (nodeObj) {
       nodeNames = [typeof nodeObj === 'string' ? nodeObj : nodeObj.name || nodeObj.id];
     } else {
       nodeNames = [specificNodeId];
     }
  } else {
    nodeNames = Array.isArray(roomRef?.nodes)
      ? roomRef.nodes.map(n => (typeof n === 'string' ? n : n.name || n.id)).filter(Boolean)
      : [];
  }
  
  const sensorsText = nodeNames.length ? nodeNames.join(', ') : '—';
  
  const formattedHtml = `
    <div class="bg-gray-50/50 rounded-2xl p-6 border border-gray-100">
      <div class="flex flex-col gap-4 mb-6 pb-6 border-b border-gray-200 text-sm text-gray-500">
        <div class="flex items-center gap-4">
          <div class="p-2.5 rounded-xl bg-white shadow-sm border border-gray-100 text-[#10b981]">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" /></svg>
          </div>
          <span class="font-medium">Room: <span class="text-[#18392B] font-bold ml-1">${roomLabel}</span></span>
        </div>
        <div class="flex items-center gap-4">
          <div class="p-2.5 rounded-xl bg-white shadow-sm border border-gray-100 text-[#10b981]">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2L2 7v10c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V7l-10-5z" /><path d="M12 12l-8-4.3 8-4.3 8 4.3" /></svg>
          </div>
          <span class="font-medium">Sensors: <span class="text-[#18392B] font-bold ml-1">${sensorsText}</span></span>
        </div>
        <div class="flex items-center gap-4">
          <div class="p-2.5 rounded-xl bg-white shadow-sm border border-gray-100 text-[#10b981]">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></svg>
          </div>
          <span class="font-medium">Scheduled: <span class="text-[#18392B] font-bold ml-1">${message.date} at ${message.time}</span></span>
        </div>
      </div>
      
      <div class="bg-white rounded-xl p-5 border border-gray-100 shadow-sm relative overflow-hidden">
        <div class="absolute top-0 left-0 w-1 h-full bg-[#10b981]"></div>
        <h4 class="text-[10px] uppercase font-bold tracking-widest text-[#10b981] mb-2">Message Content</h4>
        <p class="text-[#18392B] text-sm leading-relaxed whitespace-pre-wrap">${actualContent || 'No message content'}</p>
      </div>
    </div>
  `;
  
  document.getElementById('viewMessageCombined').innerHTML = formattedHtml;
  currentViewMessageId = message.id;
  document.getElementById('viewMessageModal').style.display = 'flex';
}

function closeViewMessageModal() {
  document.getElementById('viewMessageModal').style.display = 'none';
  currentViewMessageId = null;
}

function toggleNotifications() {
  const btn = document.getElementById('notifyToggleBtn');
  isNotifying = !isNotifying;
  
  if (isNotifying) {
    btn.classList.remove('bg-red-600', 'hover:bg-red-700');
    btn.classList.add('bg-green-600', 'hover:bg-green-700');
    btn.innerHTML = `
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>Stop Notifying
    `;
    showNotification('✓ Notifications activated');
  } else {
    btn.classList.remove('bg-green-600', 'hover:bg-green-700');
    btn.classList.add('bg-red-600', 'hover:bg-red-700');
    btn.innerHTML = `
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>Notify me
    `;
    showNotification('⊗ Notifications deactivated');
  }
}

// ===== GLOBAL NOTIFICATION SYSTEM =====
function startNotificationCheck() {
  setInterval(async () => {
    if (!isNotifying) return;

    await loadMockMessages();

    let tableNeedsUpdate = false;
    messages.forEach(msg => {
      if (_isMessageDue(msg) && !msg.triggered) {
        msg.triggered = true;
        tableNeedsUpdate = true;
      }
      if (!msg.triggered || lastTriggeredIds.has(msg.id)) return;
      lastTriggeredIds.add(msg.id);
      triggerGlobalNotification(msg.content);
    });

    // Re-render the table if any message changed trigger state
    if (tableNeedsUpdate) {
      updateMessagesTable();
    }
  }, 10000);
}

function showGlobalNotification(message) {
  const dialog = document.getElementById('globalNotificationDialog');
  const messageEl = document.getElementById('globalNotificationMessage');
  
  if (dialog && messageEl) {
    messageEl.textContent = message;
    dialog.style.display = 'flex';
  }
}

function updateNotificationBadge() {
  const badge = document.getElementById('notificationBadge');
  
  if (badge) {
    const count = getTriggeredNotificationCount();
    if (count > 0) {
      badge.classList.remove('hidden');
      badge.textContent = count;
    } else {
      badge.classList.add('hidden');
    }
  }
}
