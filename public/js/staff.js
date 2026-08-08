// ===== MAINTENANCE STAFF MANAGEMENT =====
const pb = new PocketBase('http://127.0.0.1:8090');

// State
let staffList = JSON.parse(localStorage.getItem('ecoTrack_staff') || '[]');
let currentPage = 1;
const PAGE_SIZE = 10;
let pendingDeleteId = null;
let searchQuery = '';
let statusFilter = 'all';

// Seed default data if empty
if (staffList.length === 0) {
  staffList = [
    { id: 's_001', name: 'Carlos Rivera', email: 'carlos@ecotrack.local', phone: '09171234567', status: 'Active', lastActive: '2026-07-03T08:30:00Z', created: '2026-06-15T09:00:00Z' },
    { id: 's_002', name: 'Maria Santos', email: 'maria@ecotrack.local', phone: '09181234568', status: 'Active', lastActive: '2026-07-03T07:15:00Z', created: '2026-06-20T10:00:00Z' },
    { id: 's_003', name: 'Jose Reyes', email: 'jose@ecotrack.local', phone: '09191234569', status: 'Inactive', lastActive: '2026-06-28T16:00:00Z', created: '2026-06-10T08:00:00Z' },
    { id: 's_004', name: 'Ana Cruz', email: 'ana@ecotrack.local', phone: '09201234570', status: 'Active', lastActive: '2026-07-02T14:20:00Z', created: '2026-06-25T11:00:00Z' },
    { id: 's_005', name: 'Mark Villanueva', email: 'mark@ecotrack.local', phone: '09211234571', status: 'Active', lastActive: '2026-07-03T06:45:00Z', created: '2026-06-18T07:00:00Z' },
  ];
  saveStaff();
}

function saveStaff() {
  localStorage.setItem('ecoTrack_staff', JSON.stringify(staffList));
}

// Format date helpers
function formatDateTime(dateStr) {
  if (!dateStr) return 'Never';
  const d = new Date(dateStr);
  const options = { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' };
  return d.toLocaleDateString('en-US', options);
}

function formatDateShort(dateStr) {
  if (!dateStr) return 'Never';
  const d = new Date(dateStr);
  const now = new Date();
  const diff = now - d;
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);

  if (minutes < 1) return 'Just now';
  if (minutes < 60) return minutes + 'm ago';
  if (hours < 24) return hours + 'h ago';
  if (days < 7) return days + 'd ago';

  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

// Get filtered list
function getFilteredStaff() {
  let list = [...staffList];

  if (statusFilter !== 'all') {
    list = list.filter(s => s.status === statusFilter);
  }

  if (searchQuery) {
    const q = searchQuery.toLowerCase();
    list = list.filter(s =>
      s.name.toLowerCase().includes(q) ||
      s.email.toLowerCase().includes(q)
    );
  }

  return list;
}

// Render table
function renderTable() {
  const tbody = document.getElementById('staffTableBody');
  const filtered = getFilteredStaff();
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));

  if (currentPage > totalPages) currentPage = totalPages;

  const start = (currentPage - 1) * PAGE_SIZE;
  const end = start + PAGE_SIZE;
  const pageItems = filtered.slice(start, end);

  if (filtered.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="7" class="px-6 py-16 text-center">
          <div class="flex flex-col items-center gap-3">
            <svg viewBox="0 0 24 24" width="48" height="48" fill="none" stroke="currentColor" stroke-width="1" class="text-gray-300 dark:text-gray-600">
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
              <path d="M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
            <p class="text-sm font-bold text-gray-400 dark:text-gray-500">No maintenance staff found</p>
            <p class="text-xs text-gray-400 dark:text-gray-500">Click "Register Staff" to add a new technician.</p>
          </div>
        </td>
      </tr>`;
  } else {
    tbody.innerHTML = pageItems.map(staff => {
      const isActive = staff.status === 'Active';
      const statusBadge = isActive
        ? `<span class="px-3 py-1 bg-emerald-50 dark:bg-emerald-950/20 text-[#10b981] dark:text-[#64f0b6] text-xs font-bold rounded-full border border-emerald-200 dark:border-emerald-800/40">Active</span>`
        : `<span class="px-3 py-1 bg-red-50 dark:bg-red-950/20 text-red-500 dark:text-rose-400 text-xs font-bold rounded-full border border-red-200 dark:border-red-800/40">Inactive</span>`;

      return `
        <tr class="hover:bg-gray-50/80 dark:hover:bg-slate-900 transition-colors text-sm text-gray-800 dark:text-gray-200 cursor-pointer" onclick="showStaffDetails(event, '${staff.id}')">
          <td class="px-6 py-4">
            <div class="flex items-center gap-3">
              <div class="w-8 h-8 rounded-full ${isActive ? 'bg-emerald-100 dark:bg-emerald-950/40 text-[#10b981] dark:text-[#64f0b6]' : 'bg-gray-100 dark:bg-slate-800 text-gray-400 dark:text-gray-500'} flex items-center justify-center font-bold text-xs shrink-0">
                ${staff.name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)}
              </div>
              <span class="font-bold text-[#18392B] dark:text-cyan-400">${staff.name}</span>
            </div>
          </td>
          <td class="px-6 py-4 text-gray-600 dark:text-gray-300 font-medium">${staff.email}</td>
          <td class="px-6 py-4 text-gray-600 dark:text-gray-300 font-medium">${staff.phone || '—'}</td>
          <td class="px-6 py-4">${statusBadge}</td>
          <td class="px-6 py-4 text-gray-500 dark:text-gray-400 font-medium text-xs whitespace-nowrap" title="${formatDateTime(staff.created)}">${formatDateTime(staff.created)}</td>
          <td class="px-6 py-4 text-gray-500 dark:text-gray-400 font-medium text-xs whitespace-nowrap" title="${formatDateTime(staff.lastActive)}">${formatDateShort(staff.lastActive)}</td>
          <td class="px-6 py-4">
            <div class="flex items-center justify-center gap-1">
              <button onclick="toggleStaffStatus('${staff.id}')" title="${isActive ? 'Deactivate' : 'Activate'}"
                class="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-800 transition-colors ${isActive ? 'text-amber-500' : 'text-[#10b981]' } border-0 bg-transparent cursor-pointer">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2">
                  ${isActive
                    ? '<path d="M18.36 6.64a9 9 0 1 1-12.73 0"/><line x1="12" y1="2" x2="12" y2="12"/>'
                    : '<polygon points="5 3 19 12 5 21 5 3"/>'
                  }
                </svg>
              </button>
              <button onclick="requestDeleteStaff('${staff.id}')" title="Remove"
                class="p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/20 text-red-400 hover:text-red-600 transition-colors border-0 bg-transparent cursor-pointer">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2">
                  <polyline points="3 6 5 6 21 6" />
                  <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                </svg>
              </button>
            </div>
          </td>
        </tr>`;
    }).join('');
  }

  // Pagination info
  const pageInfo = document.getElementById('staffPageInfo');
  pageInfo.textContent = filtered.length === 0
    ? 'Showing 0 of 0'
    : `Showing ${start + 1}–${Math.min(end, filtered.length)} of ${filtered.length}`;

  document.getElementById('staffPrevBtn').disabled = currentPage <= 1;
  document.getElementById('staffNextBtn').disabled = currentPage >= totalPages;

  updateStats();
}

// Update stats
function updateStats() {
  const active = staffList.filter(s => s.status === 'Active').length;
  const inactive = staffList.filter(s => s.status === 'Inactive').length;

  document.getElementById('staffCount').textContent = staffList.length;
  document.getElementById('activeCount').textContent = active;
  document.getElementById('inactiveCount').textContent = inactive;
}

// ===== REGISTER MODAL =====
function openRegisterModal() {
  document.getElementById('staffName').value = '';
  document.getElementById('staffEmail').value = '';
  document.getElementById('staffPhone').value = '';
  document.getElementById('staffPassword').value = '';
  document.getElementById('staffPasswordConfirm').value = '';
  document.getElementById('registerStaffModal').classList.remove('hidden');
}

function closeRegisterModal() {
  document.getElementById('registerStaffModal').classList.add('hidden');
}

// Add staff
function addStaff() {
  const name = document.getElementById('staffName').value.trim();
  const email = document.getElementById('staffEmail').value.trim();
  const phone = document.getElementById('staffPhone').value.trim();
  const password = document.getElementById('staffPassword').value;
  const confirmPassword = document.getElementById('staffPasswordConfirm').value;

  if (!name) { alert('Please enter the staff\'s full name.'); return; }
  if (!email) { alert('Please enter the staff\'s email address.'); return; }
  if (!password) { alert('Please enter a password.'); return; }
  if (password.length < 6) { alert('Password must be at least 6 characters.'); return; }
  if (password !== confirmPassword) { alert('Passwords do not match.'); return; }

  // Check duplicate email
  if (staffList.some(s => s.email.toLowerCase() === email.toLowerCase())) {
    alert('A staff member with this email already exists.');
    return;
  }

  const newStaff = {
    id: 's_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6),
    name,
    email,
    phone,
    status: 'Active',
    lastActive: new Date().toISOString(),
    created: new Date().toISOString()
  };

  staffList.push(newStaff);
  saveStaff();

  closeRegisterModal();
  renderTable();
  alert(`${name} has been registered successfully!`);
}

// Toggle status
function toggleStaffStatus(id) {
  const staff = staffList.find(s => s.id === id);
  if (!staff) return;
  staff.status = staff.status === 'Active' ? 'Inactive' : 'Active';
  if (staff.status === 'Active') {
    staff.lastActive = new Date().toISOString();
  }
  saveStaff();
  renderTable();
}

// Delete staff
function requestDeleteStaff(id) {
  const staff = staffList.find(s => s.id === id);
  if (!staff) return;
  pendingDeleteId = id;
  document.getElementById('deleteStaffName').textContent = staff.name;
  document.getElementById('deleteStaffModal').classList.remove('hidden');
}

function confirmDeleteStaff() {
  if (!pendingDeleteId) return;
  staffList = staffList.filter(s => s.id !== pendingDeleteId);
  saveStaff();
  pendingDeleteId = null;
  document.getElementById('deleteStaffModal').classList.add('hidden');
  renderTable();
}

function closeDeleteModal() {
  pendingDeleteId = null;
  document.getElementById('deleteStaffModal').classList.add('hidden');
}

// Initialize
document.addEventListener('DOMContentLoaded', () => {
  renderTable();

  // Register modal
  document.getElementById('openRegisterModalBtn').addEventListener('click', openRegisterModal);
  document.getElementById('closeRegisterModalBtn').addEventListener('click', closeRegisterModal);
  document.getElementById('cancelRegisterBtn').addEventListener('click', closeRegisterModal);
  document.getElementById('registerStaffModal').addEventListener('click', (e) => {
    if (e.target.id === 'registerStaffModal') closeRegisterModal();
  });

  // Add staff
  document.getElementById('addStaffBtn').addEventListener('click', addStaff);

  // Search
  document.getElementById('staffSearch').addEventListener('input', (e) => {
    searchQuery = e.target.value;
    currentPage = 1;
    renderTable();
  });

  // Status filter
  document.getElementById('staffStatusFilter').addEventListener('change', (e) => {
    statusFilter = e.target.value;
    currentPage = 1;
    renderTable();
  });

  // Pagination
  document.getElementById('staffPrevBtn').addEventListener('click', () => {
    if (currentPage > 1) { currentPage--; renderTable(); }
  });
  document.getElementById('staffNextBtn').addEventListener('click', () => {
    const totalPages = Math.ceil(getFilteredStaff().length / PAGE_SIZE);
    if (currentPage < totalPages) { currentPage++; renderTable(); }
  });

  // Delete modal
  document.getElementById('confirmDeleteBtn').addEventListener('click', confirmDeleteStaff);
  document.getElementById('cancelDeleteBtn').addEventListener('click', closeDeleteModal);
  document.getElementById('deleteStaffModal').addEventListener('click', (e) => {
    if (e.target.id === 'deleteStaffModal') closeDeleteModal();
  });

  // Detail modal listeners
  const closeDetailBtn2 = document.getElementById('closeDetailModalBtn2');
  const detailModal = document.getElementById('staffDetailModal');
  
  if (closeDetailBtn2) {
    closeDetailBtn2.addEventListener('click', () => {
      detailModal.classList.add('hidden');
    });
  }
  if (detailModal) {
    detailModal.addEventListener('click', (e) => {
      if (e.target === detailModal) {
        detailModal.classList.add('hidden');
      }
    });
  }
});

// View staff details in modal
function showStaffDetails(event, staffId) {
  // If clicked target is an action button, or inside the Actions column, don't trigger the modal
  if (event) {
    const closestTd = event.target.closest('td');
    if (closestTd && (closestTd.cellIndex === 6 || event.target.closest('button'))) {
      return;
    }
  }

  const staff = staffList.find(s => s.id === staffId);
  if (!staff) return;

  const modal = document.getElementById('staffDetailModal');
  const avatar = document.getElementById('detailAvatar');
  const name = document.getElementById('detailName');
  const email = document.getElementById('detailEmail');
  const phone = document.getElementById('detailPhone');
  const status = document.getElementById('detailStatus');
  const created = document.getElementById('detailCreated');
  const lastActive = document.getElementById('detailLastActive');
  const onlineDot = document.getElementById('detailOnlineDot');

  if (!modal) return;

  // Set avatar initials
  const initials = staff.name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  avatar.textContent = initials;
  
  const isActive = staff.status === 'Active';

  // Online indicator dot
  if (onlineDot) {
    if (isActive) {
      onlineDot.className = 'absolute bottom-1 right-1 w-3.5 h-3.5 rounded-full bg-[#10b981] border-2 border-[#0c1328]';
    } else {
      onlineDot.className = 'absolute bottom-1 right-1 w-3.5 h-3.5 rounded-full bg-gray-500 border-2 border-[#0c1328]';
    }
  }

  // Set data
  name.textContent = staff.name;
  email.textContent = staff.email;
  phone.textContent = staff.phone || '—';
  
  // Status with badge styling
  status.textContent = staff.status;
  status.className = `block text-sm font-semibold ${isActive ? 'text-[#10b981]' : 'text-red-500'}`;

  created.textContent = formatDateShort(staff.created);
  lastActive.textContent = formatDateTime(staff.lastActive);

  modal.classList.remove('hidden');
}

