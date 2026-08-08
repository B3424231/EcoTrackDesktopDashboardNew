document.addEventListener('DOMContentLoaded', () => {
  const pb = new PocketBase('http://127.0.0.1:8090');
  
  // Load profile merging localStorage and authStore
  const localUser = JSON.parse(localStorage.getItem('ecoTrack_profile_user') || '{}');
  const user = {
    id: pb.authStore.model?.id || 'mock-user',
    username: pb.authStore.model?.username || localUser.username || 'admin',
    email: pb.authStore.model?.email || localUser.email || 'admin@ecotrack.local',
    role: pb.authStore.model?.role || localUser.role || 'admin',
    location: localUser.location || 'Philippines',
    avatar: localStorage.getItem('ecoTrack_avatar') || '',
    created: pb.authStore.model?.created || localUser.created || '2026-07-03T00:00:00Z',
    last_login: localUser.last_login || '2026-07-03T08:00:00Z',
    is_active: localUser.is_active !== undefined ? localUser.is_active : true,
    session_timeout: localUser.session_timeout || '30 minutes'
  };

  // Format Date Function
  const formatDate = (dateStr) => {
    if (!dateStr) return 'N/A';
    const options = { year: 'numeric', month: 'long', day: 'numeric' };
    return new Date(dateStr).toLocaleDateString('en-US', options);
  };

  const formatDateTime = (dateStr) => {
    if (!dateStr) return 'N/A';
    const options = { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' };
    return new Date(dateStr).toLocaleDateString('en-US', options);
  };

  // Populate UI Fields
  const roleDisplay = user.role === 'admin' ? 'Administrator' : (user.role || 'User');
  const roleTitle = user.role === 'admin' ? 'System Administrator' : 'System User';
  const name = user.username || 'Administrator';
  
  const profileNameEl = document.getElementById('profile-name');
  if (profileNameEl) profileNameEl.textContent = name;
  
  const roleBadgeEl = document.getElementById('profile-role-badge');
  if (roleBadgeEl) roleBadgeEl.textContent = roleTitle;
  
  const profileEmailEl = document.getElementById('profile-email');
  if (profileEmailEl) profileEmailEl.textContent = user.email;
  
  const profileJoinedEl = document.getElementById('profile-joined');
  if (profileJoinedEl) profileJoinedEl.textContent = formatDate(user.created);

  const profileLocationEl = document.getElementById('profile-location');
  if (profileLocationEl) profileLocationEl.textContent = user.location;

  // Bind avatar
  const profileAvatarImg = document.getElementById('profileAvatarImg');
  const profileAvatarSvg = document.getElementById('profileAvatarSvg');
  if (user.avatar && profileAvatarImg && profileAvatarSvg) {
    profileAvatarImg.src = user.avatar;
    profileAvatarImg.classList.remove('hidden');
    profileAvatarSvg.classList.add('hidden');
  }
  
  const profileRoleTextEl = document.getElementById('profile-role-text');
  if (profileRoleTextEl) profileRoleTextEl.textContent = roleDisplay;
  
  const profilePermissionsEl = document.getElementById('profile-permissions');
  if (profilePermissionsEl) profilePermissionsEl.textContent = user.role === 'admin' ? 'Full Access' : 'Limited Access';
  
  const profileLastLoginEl = document.getElementById('profile-last-login');
  if (profileLastLoginEl) profileLastLoginEl.textContent = formatDateTime(user.last_login || user.created);
  
  const overviewUsernameEl = document.getElementById('overview-username');
  if (overviewUsernameEl) overviewUsernameEl.textContent = user.username;
  
  const overviewEmailEl = document.getElementById('overview-email');
  if (overviewEmailEl) overviewEmailEl.textContent = user.email;
  
  // Initialize and bind Dark Mode Toggle
  const darkModeToggle = document.getElementById('dark-mode-toggle-ui');
  if (darkModeToggle) {
    const isDark = localStorage.getItem('ecoTrackTheme') === 'dark';
    darkModeToggle.checked = isDark;
    darkModeToggle.addEventListener('change', () => {
      const newTheme = darkModeToggle.checked ? 'dark' : 'light';
      localStorage.setItem('ecoTrackTheme', newTheme);
      
      if (newTheme === 'dark') {
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
      }
      
      window.dispatchEvent(new CustomEvent('theme:changed', { detail: newTheme }));
      
      // Sync other listeners on the same window
      window.dispatchEvent(new StorageEvent('storage', {
        key: 'ecoTrackTheme',
        newValue: newTheme
      }));
    });
  }
  
  const overviewStatusEl = document.getElementById('overview-status');
  if (overviewStatusEl) {
    if (user.is_active === false) {
      overviewStatusEl.textContent = 'Inactive';
      overviewStatusEl.classList.replace('bg-emerald-50', 'bg-red-50');
      overviewStatusEl.classList.replace('text-[#10b981]', 'text-red-500');
    } else {
      overviewStatusEl.textContent = 'Active';
    }
  }

  // Populate Timeout dropdown
  const sessionTimeoutSelect = document.getElementById('session-timeout-select');
  if (sessionTimeoutSelect) {
    sessionTimeoutSelect.value = user.session_timeout;
    sessionTimeoutSelect.addEventListener('change', () => {
      user.session_timeout = sessionTimeoutSelect.value;
      localStorage.setItem('ecoTrack_profile_user', JSON.stringify(user));
    });
  }
  
  // Populate Edit Modal Fields
  const editNameEl = document.getElementById('edit-name');
  if (editNameEl) editNameEl.value = name;
  
  const editRoleEl = document.getElementById('edit-role');
  if (editRoleEl) {
    editRoleEl.value = roleTitle;
    editRoleEl.disabled = true; // Role shouldn't be casually editable by the user themselves here
  }
  
  const editEmailEl = document.getElementById('edit-email');
  if (editEmailEl) editEmailEl.value = user.email;

  const editLocationEl = document.getElementById('edit-location');
  if (editLocationEl) editLocationEl.value = user.location;

  // Modal logic
  const editProfileBtn = document.getElementById('editProfileBtn');
  const changePasswordBtn = document.getElementById('changePasswordBtn');
  const viewHistoryBtn = document.getElementById('viewHistoryBtn');
  
  const editProfileModal = document.getElementById('editProfileModal');
  const changePasswordModal = document.getElementById('changePasswordModal');
  const viewHistoryModal = document.getElementById('viewHistoryModal');
  const viewAirconTypesModal = document.getElementById('viewAirconTypesModal');
  const addAirconTypeModal = document.getElementById('addAirconTypeModal');
  const closeBtns = document.querySelectorAll('.close-modal-btn');

  function openModal(modal) {
    if (modal) {
      modal.classList.remove('hidden');
    }
  }

  function closeModal(modal) {
    if (modal) {
      modal.classList.add('hidden');
    }
  }

  if (editProfileBtn) {
    editProfileBtn.addEventListener('click', () => openModal(editProfileModal));
  }

  if (changePasswordBtn) {
    changePasswordBtn.addEventListener('click', () => openModal(changePasswordModal));
  }

  if (viewHistoryBtn) {
    viewHistoryBtn.addEventListener('click', () => {
      openModal(viewHistoryModal);
      renderLoginHistory();
    });
  }

  const viewAirconTypesBtn = document.getElementById('viewAirconTypesBtn');
  if (viewAirconTypesBtn) {
    viewAirconTypesBtn.addEventListener('click', () => {
      openModal(viewAirconTypesModal);
      renderAirconTypes();
    });
  }

  const addAirconTypeBtn = document.getElementById('addAirconTypeBtn');
  if (addAirconTypeBtn) {
    addAirconTypeBtn.addEventListener('click', () => openModal(addAirconTypeModal));
  }

  closeBtns.forEach(btn => {
    btn.addEventListener('click', (e) => {
      const modal = e.target.closest('div[id$="Modal"]');
      closeModal(modal);
    });
  });

  // Close when clicking outside modal content
  window.addEventListener('click', (e) => {
    if (e.target === editProfileModal) {
      closeModal(editProfileModal);
    }
    if (e.target === changePasswordModal) {
      closeModal(changePasswordModal);
    }
    if (e.target === viewHistoryModal) {
      closeModal(viewHistoryModal);
    }
    if (e.target === viewAirconTypesModal) {
      closeModal(viewAirconTypesModal);
    }
    if (e.target === addAirconTypeModal) {
      closeModal(addAirconTypeModal);
    }
  });

  // Save Profile Changes
  const saveProfileBtn = document.getElementById('save-profile-btn');
  if (saveProfileBtn) {
    saveProfileBtn.addEventListener('click', async () => {
      const originalText = saveProfileBtn.textContent;
      saveProfileBtn.textContent = 'Saving...';
      saveProfileBtn.disabled = true;
      
      try {
        const updatedData = {
          username: editNameEl.value,
          email: editEmailEl.value,
          location: editLocationEl ? editLocationEl.value : 'Philippines'
        };
        
        // Save to localStorage
        const profileToSave = { ...user, ...updatedData };
        localStorage.setItem('ecoTrack_profile_user', JSON.stringify(profileToSave));

        if (pb.authStore.isValid) {
          await pb.collection('administrators').update(user.id, {
            username: updatedData.username,
            email: updatedData.email
          });
        }
        
        alert('Profile updated successfully!');
        window.location.reload();
      } catch (err) {
        console.error(err);
        alert('Failed to update profile: ' + (err.data?.message || err.message));
      } finally {
        saveProfileBtn.textContent = originalText;
        saveProfileBtn.disabled = false;
      }
    });
  }

  // Update Password
  const updatePasswordBtn = document.getElementById('update-password-btn');
  if (updatePasswordBtn) {
    updatePasswordBtn.addEventListener('click', async () => {
      const currentPassword = document.getElementById('current-password').value;
      const newPassword = document.getElementById('new-password').value;
      const confirmPassword = document.getElementById('confirm-password').value;
      
      if (!currentPassword || !newPassword || !confirmPassword) {
        alert('Please fill in all password fields.');
        return;
      }
      
      if (newPassword !== confirmPassword) {
        alert('New passwords do not match.');
        return;
      }
      
      const originalText = updatePasswordBtn.textContent;
      updatePasswordBtn.textContent = 'Updating...';
      updatePasswordBtn.disabled = true;
      
      try {
        if (pb.authStore.isValid) {
          await pb.collection('administrators').update(user.id, {
            oldPassword: currentPassword,
            password: newPassword,
            passwordConfirm: confirmPassword
          });
        }
        alert('Password updated successfully!');
        closeModal(changePasswordModal);
        
        // Clear inputs
        document.getElementById('current-password').value = '';
        document.getElementById('new-password').value = '';
        document.getElementById('confirm-password').value = '';
        
      } catch (err) {
        console.error(err);
        alert('Failed to update password: ' + (err.data?.message || err.message));
      } finally {
        updatePasswordBtn.textContent = originalText;
        updatePasswordBtn.disabled = false;
      }
    });
  }

  // Avatar Upload Logic
  const avatarContainer = document.getElementById('avatarContainer');
  const avatarFileInput = document.getElementById('avatarFileInput');
  if (avatarContainer && avatarFileInput) {
    avatarContainer.addEventListener('click', () => {
      avatarFileInput.click();
    });

    avatarFileInput.addEventListener('change', () => {
      const file = avatarFileInput.files[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = (e) => {
        const base64Data = e.target.result;
        localStorage.setItem('ecoTrack_avatar', base64Data);
        
        if (profileAvatarImg && profileAvatarSvg) {
          profileAvatarImg.src = base64Data;
          profileAvatarImg.classList.remove('hidden');
          profileAvatarSvg.classList.add('hidden');
        }
        alert('Profile picture updated successfully!');
      };
      reader.readAsDataURL(file);
    });
  }

  // Login History Rendering
  let loginHistory = JSON.parse(localStorage.getItem('ecoTrack_loginHistory')) || [
    { device: 'Windows • Chrome', ip: '192.168.1.101', time: 'July 3, 2026 • 08:00 AM' },
    { device: 'Mac OS • Safari', ip: '192.168.1.105', time: 'July 2, 2026 • 02:15 PM' },
    { device: 'iOS • Mobile Safari', ip: '10.0.0.42', time: 'July 1, 2026 • 08:30 AM' }
  ];

  function renderLoginHistory() {
    const listEl = document.getElementById('login-history-list');
    if (!listEl) return;
    listEl.innerHTML = '';

    if (loginHistory.length === 0) {
      listEl.innerHTML = '<li class="text-sm text-gray-500 dark:text-gray-400 text-center py-4">No login activity records.</li>';
      return;
    }

    loginHistory.forEach(item => {
      const li = document.createElement('li');
      li.className = 'flex justify-between items-center py-2 border-b border-gray-100 dark:border-white/5 last:border-0';
      li.innerHTML = `
        <div>
          <p class="font-bold text-gray-800 dark:text-gray-200 text-sm">${item.device}</p>
          <p class="text-xs text-gray-500 dark:text-gray-400">IP: ${item.ip}</p>
        </div>
        <span class="text-xs text-gray-500 dark:text-gray-400 font-medium">${item.time}</span>
      `;
      listEl.appendChild(li);
    });
  }

  const clearHistoryBtn = document.getElementById('clear-history-btn');
  if (clearHistoryBtn) {
    clearHistoryBtn.addEventListener('click', () => {
      loginHistory = [];
      localStorage.setItem('ecoTrack_loginHistory', JSON.stringify(loginHistory));
      renderLoginHistory();
      alert('Login history cleared successfully!');
    });
  }

  // Aircon Types Logic
  let airconTypes = JSON.parse(localStorage.getItem('ecoTrack_airconTypes')) || [
    { name: 'Window Type (Inverter)' },
    { name: 'Split Type (Inverter)' },
    { name: 'Floor Standing' }
  ];

  function renderAirconTypes() {
    const listEl = document.getElementById('aircon-types-list');
    if (!listEl) return;
    
    listEl.innerHTML = '';
    
    if (airconTypes.length === 0) {
      listEl.innerHTML = '<li class="text-sm text-gray-500 dark:text-gray-400 text-center py-4">No aircon types added yet.</li>';
      return;
    }

    airconTypes.forEach((type, index) => {
      const li = document.createElement('li');
      li.className = 'flex justify-between items-center py-2 border-b border-gray-100 dark:border-white/5 last:border-0';
      li.innerHTML = `
        <div>
          <p class="font-bold text-gray-800 dark:text-gray-200 text-sm">${type.name}</p>
        </div>
        <button class="text-red-500 hover:text-red-700 text-xs px-2 py-1 bg-red-50 dark:bg-red-950/20 border border-red-500/10 rounded font-semibold transition-colors delete-type-btn" data-index="${index}">Remove</button>
      `;
      listEl.appendChild(li);
    });

    // Attach delete listeners
    document.querySelectorAll('.delete-type-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const index = parseInt(e.target.getAttribute('data-index'));
        airconTypes.splice(index, 1);
        localStorage.setItem('ecoTrack_airconTypes', JSON.stringify(airconTypes));
        renderAirconTypes();
      });
    });
  }

  const saveAirconTypeBtn = document.getElementById('save-aircon-type-btn');
  if (saveAirconTypeBtn) {
    saveAirconTypeBtn.addEventListener('click', () => {
      const nameInput = document.getElementById('new-aircon-name');
      const name = nameInput.value.trim();
      
      if (!name) {
        alert('Please fill in the Type Name.');
        return;
      }
      
      airconTypes.push({ name });
      localStorage.setItem('ecoTrack_airconTypes', JSON.stringify(airconTypes));
      
      // Clear inputs
      nameInput.value = '';
      closeModal(addAirconTypeModal);
      
      // If view modal is open, refresh it
      if (!viewAirconTypesModal.classList.contains('hidden')) {
        renderAirconTypes();
      }
      alert('Aircon type added successfully!');
    });
  }
});
