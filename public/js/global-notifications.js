// ===== GLOBAL NOTIFICATION SYSTEM =====
// This script should be included in all HTML pages to enable global notifications

let globalTriggeredCount = 0;

// Update badge on all pages
async function updateGlobalNotificationBadge() {
  try {
    const readState = JSON.parse(localStorage.getItem('ecoTrackNotificationReadState') || '{}');
    
    let records = [];
    if (typeof pb !== 'undefined') {
      try {
        records = await pb.collection('notifications').getFullList({ sort: '-created' });
      } catch (e) {
        if (typeof EcoTrackDataLayer?.getAllNotifications === 'function') {
          records = EcoTrackDataLayer.getAllNotifications();
        }
      }
    } else if (typeof EcoTrackDataLayer?.getAllNotifications === 'function') {
      records = EcoTrackDataLayer.getAllNotifications();
    }
    
    globalTriggeredCount = records.filter(notification => 
      notification.triggered && !readState[notification.id || notification.id_internal || notification.pbId]
    ).length;
    
    // Update top nav bell badge
    const badge = document.getElementById('notificationBadge');
    if (badge) {
      if (globalTriggeredCount > 0) {
        badge.classList.remove('hidden');
        badge.textContent = globalTriggeredCount;
      } else {
        badge.classList.add('hidden');
      }
    }

    // Update analytics page alerts badge if it exists
    const analyticsBadge = document.getElementById('analyticsAlertsBadge');
    if (analyticsBadge) {
      analyticsBadge.textContent = globalTriggeredCount;
      if (globalTriggeredCount > 0) {
        analyticsBadge.classList.remove('hidden');
        analyticsBadge.style.display = 'flex';
      } else {
        analyticsBadge.classList.add('hidden');
        analyticsBadge.style.display = 'none';
      }
    }
  } catch (error) {
    console.error('Could not load notification badge count:', error);
  }
}

// Dismiss notification dialog
function dismissGlobalNotification() {
  const dialog = document.getElementById('globalNotificationDialog');
  if (dialog) {
    dialog.style.display = 'none';
  }
}

// Initialize on page load
document.addEventListener('DOMContentLoaded', () => {
  updateGlobalNotificationBadge();
  
  // Setup dismiss button listener
  const dismissBtn = document.getElementById('dismissNotificationBtn');
  if (dismissBtn) {
    dismissBtn.addEventListener('click', dismissGlobalNotification);
  }
  
  // Listen for storage changes from other pages/tabs
  window.addEventListener('storage', (e) => {
    if (e.key === 'ecoTrackNotificationReadState' || e.key === 'triggeredNotifications') {
      updateGlobalNotificationBadge();
    }
  });
});

// Function to trigger global notification from any page
function triggerGlobalNotification(message) {
  updateGlobalNotificationBadge(); // Re-sync from DB
  
  // Show dialog if Notification elements exist on current page
  const dialog = document.getElementById('globalNotificationDialog');
  const messageEl = document.getElementById('globalNotificationMessage');
  
  if (dialog && messageEl) {
    messageEl.textContent = message;
    dialog.style.display = 'flex';
  }
}

// Get current triggered count
function getTriggeredNotificationCount() {
  return globalTriggeredCount;
}

// Ensure resetting just forces a sync now (legacy function wrapper)
function resetNotificationCount() {
  updateGlobalNotificationBadge();
}

// Make sure other pages can force a sync when they mark messages as read
window.syncNotificationBadges = updateGlobalNotificationBadge;
