document.addEventListener('DOMContentLoaded', () => {
  const pb = new PocketBase('http://127.0.0.1:8090');
  
  // Check auth
  if (!pb.authStore.isValid) {
    window.location.href = 'login.html';
    return;
  }

  const user = pb.authStore.model;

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
  
  const overviewAccountTypeEl = document.getElementById('overview-account-type');
  if (overviewAccountTypeEl) overviewAccountTypeEl.textContent = roleDisplay;
  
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
    viewHistoryBtn.addEventListener('click', () => openModal(viewHistoryModal));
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
          email: editEmailEl.value
        };
        
        await pb.collection('administrators').update(user.id, updatedData);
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
        await pb.collection('administrators').update(user.id, {
          oldPassword: currentPassword,
          password: newPassword,
          passwordConfirm: confirmPassword
        });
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
      listEl.innerHTML = '<li class="text-sm text-gray-500 text-center py-4">No aircon types added yet.</li>';
      return;
    }

    airconTypes.forEach((type, index) => {
      const li = document.createElement('li');
      li.className = 'flex justify-between items-center py-2 border-b border-gray-100 last:border-0';
      li.innerHTML = `
        <div>
          <p class="font-bold text-gray-800 text-sm">${type.name}</p>
        </div>
        <button class="text-red-500 hover:text-red-700 text-xs px-2 py-1 bg-red-50 rounded font-semibold transition-colors delete-type-btn" data-index="${index}">Remove</button>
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
