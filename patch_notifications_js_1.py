import sys
import re

with open('./public/js/notifications.js', 'r', encoding='utf-8') as f:
    js = f.read()

# 1. Update loadRooms (Room Cabinet items)
old_room_class = "roomItem.className = 'room-item glass-surface-soft p-4 rounded-2xl cursor-pointer relative mt-2 mr-2';"
new_room_class = "roomItem.className = 'room-item bg-white border border-gray-200 p-4 rounded-xl cursor-pointer relative mb-3 hover:shadow-md transition-shadow';"
js = js.replace(old_room_class, new_room_class)

old_room_select1 = "item.classList.remove('glass-surface-strong', 'shadow-[0_0_15px_rgba(87,227,255,0.3)]', 'border-[var(--glass-border-strong)]');\n    item.classList.add('glass-surface-soft');"
new_room_select1 = "item.classList.remove('border-emerald-500', 'ring-1', 'ring-emerald-500', 'shadow-md');\n    item.classList.add('border-gray-200');"
js = js.replace(old_room_select1, new_room_select1)

old_room_select2 = "roomEl.classList.remove('glass-surface-soft');\n    roomEl.classList.add('glass-surface-strong', 'shadow-[0_0_15px_rgba(87,227,255,0.3)]', 'border-[var(--glass-border-strong)]');"
new_room_select2 = "roomEl.classList.remove('border-gray-200');\n    roomEl.classList.add('border-emerald-500', 'ring-1', 'ring-emerald-500', 'shadow-md');"
js = js.replace(old_room_select2, new_room_select2)

old_room_html = '''    roomItem.innerHTML = `
      <span id="roomBadge-${room.id}" class="hidden absolute top-0 right-0 transform translate-x-1/4 -translate-y-1/4 bg-red-500 text-white text-[10px] font-bold rounded-full w-5 h-5 flex items-center justify-center border border-slate-900 shadow-sm z-10">0</span>
      <div class="flex items-start justify-between gap-3 mb-3">
        <div class="min-w-0">
          <p class="text-sm font-semibold text-gray-200 truncate">${room.name}</p>
          <p class="text-xs text-gray-500 node-count mt-1">${room.nodes.length}/${room.nodeLimit} nodes</p>
        </div>
        <div class="text-right shrink-0">
          <p class="text-[10px] uppercase tracking-[0.24em] text-gray-500">Capacity</p>
          <p class="text-xs font-semibold text-cyan-300 room-capacity">${occupancy.toFixed(0)}%</p>
        </div>
      </div>
      <div class="room-progress-track">
        <div class="room-progress-fill" style="width: ${occupancy}%;"></div>
      </div>
    `;'''
new_room_html = '''    roomItem.innerHTML = `
      <span id="roomBadge-${room.id}" class="hidden absolute -top-2 -right-2 bg-red-600 text-white text-[10px] font-bold rounded-full w-5 h-5 flex items-center justify-center shadow-sm z-10">0</span>
      <div class="flex items-center gap-3 mb-3">
        <div class="bg-[#18392B] rounded-lg p-2.5 flex-shrink-0">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" class="text-white">
            <path d="M3 21h18"/>
            <path d="M5 21V7l8-4v18"/>
            <path d="M19 21V11l-6-3"/>
            <path d="M9 9v.01"/>
            <path d="M9 13v.01"/>
            <path d="M9 17v.01"/>
          </svg>
        </div>
        <div class="min-w-0 flex-1">
          <p class="text-sm font-bold text-[#18392B] truncate">${room.name}</p>
          <p class="text-xs text-gray-500 node-count mt-0.5">${room.nodes.length}/${room.nodeLimit} nodes</p>
        </div>
        <div class="text-right flex-shrink-0">
          <p class="text-[9px] uppercase tracking-wider text-gray-500 font-bold">Capacity</p>
          <p class="text-sm font-bold text-[#18392B] room-capacity mt-0.5">${occupancy.toFixed(0)}%</p>
        </div>
      </div>
      <div class="h-2 w-full bg-gray-100 rounded-full overflow-hidden">
        <div class="h-full bg-[#10b981] rounded-full" style="width: ${occupancy}%;"></div>
      </div>
    `;'''
js = js.replace(old_room_html, new_room_html)


# 2. Update setNotificationFilter classes
old_filter_js = '''function setNotificationFilter(filter) {
  currentNotificationFilter = filter;

  document.querySelectorAll('.notification-filter-btn').forEach(button => {
    const isActive = button.dataset.filter === filter;
    button.classList.toggle('notification-filter-active', isActive);
    button.setAttribute('aria-pressed', String(isActive));
  });

  updateMessagesTable();
}'''
new_filter_js = '''function setNotificationFilter(filter) {
  currentNotificationFilter = filter;

  document.querySelectorAll('.notification-filter-btn').forEach(button => {
    const isActive = button.dataset.filter === filter;
    if (isActive) {
      button.classList.remove('bg-white', 'text-gray-700', 'border', 'border-gray-200');
      button.classList.add('bg-[#0b291d]', 'text-white');
    } else {
      button.classList.remove('bg-[#0b291d]', 'text-white');
      button.classList.add('bg-white', 'text-gray-700', 'border', 'border-gray-200');
    }
  });

  updateMessagesTable();
}'''
js = js.replace(old_filter_js, new_filter_js)


with open('./public/js/notifications.js', 'w', encoding='utf-8') as f:
    f.write(js)
print("Updated loadRooms and setNotificationFilter in notifications.js")
