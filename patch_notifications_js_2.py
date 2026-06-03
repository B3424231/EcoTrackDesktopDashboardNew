import sys
import re

with open('./public/js/notifications.js', 'r', encoding='utf-8') as f:
    js = f.read()

# 1. Update displayRoomNodes (Selected AC Sensors)
old_node_class = "nodeCard.className = 'selected-node-card glass-surface-strong rounded-xl p-4 flex-shrink-0 w-[20rem] border border-cyan-400/15';"
new_node_class = "nodeCard.className = 'selected-node-card bg-white rounded-xl p-4 flex-shrink-0 w-[20rem] border border-gray-200 shadow-sm';"
js = js.replace(old_node_class, new_node_class)

old_node_html = '''    nodeCard.innerHTML = `
      <div class="flex items-center justify-between mb-1">
        <div class="text-[10px] uppercase tracking-[0.35em] text-cyan-200/55 font-medium">Selected Sensor</div>
        <div class="flex items-center gap-3">
          <div class="flex items-center gap-1.5">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" class="${signalColorClass}">
              <rect x="2" y="16" width="4" height="6" rx="1" fill="currentColor" opacity="${signalBars >= 1 ? 1 : 0.25}"/>
              <rect x="8" y="11" width="4" height="11" rx="1" fill="currentColor" opacity="${signalBars >= 2 ? 1 : 0.25}"/>
              <rect x="14" y="6" width="4" height="16" rx="1" fill="currentColor" opacity="${signalBars >= 3 ? 1 : 0.25}"/>
              <rect x="20" y="1" width="4" height="21" rx="1" fill="currentColor" opacity="${signalBars >= 4 ? 1 : 0.25}"/>
            </svg>
          </div>
          <div class="flex items-center gap-1">
            <svg viewBox="0 0 24 16" width="20" height="13" fill="none">
              <rect x="0.5" y="1" width="20" height="14" rx="2.5" stroke="${batteryColor}" stroke-width="1.5"/>
              <rect x="21" y="5" width="2.5" height="6" rx="1" fill="${batteryColor}"/>
              <rect x="2.5" y="3" width="${Math.min(batteryPercent, 100) * 0.16}" height="10" rx="1.5" fill="${batteryColor}"/>
            </svg>
            <span class="text-[11px] text-gray-300 font-semibold">${batteryPercent.toFixed(0)}%</span>
          </div>
        </div>
      </div>
      <div class="flex items-center justify-between gap-3 mb-3 mt-1">
        <h4 class="text-cyan-300 font-extrabold text-lg leading-tight truncate">${node.name || node.id}</h4>
        <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[9px] font-bold tracking-[0.15em] uppercase whitespace-nowrap ${isOnline ? 'bg-emerald-400/15 text-emerald-300 border border-emerald-400/25' : 'bg-rose-400/15 text-rose-300 border border-rose-400/25'}">
          <span class="w-1.5 h-1.5 rounded-full ${isOnline ? 'bg-emerald-400' : 'bg-rose-400'}"></span>
          ${isOnline ? 'Online' : 'Offline'}
        </span>
      </div>
      <div class="grid grid-cols-3 gap-1.5 text-sm">
        <div class="rounded-lg bg-slate-950/35 border border-cyan-400/10 px-2 py-2 flex flex-col justify-center">
          <div class="uppercase tracking-[0.05em] text-slate-400 mb-1 flex items-center gap-1 text-[8px]">
            <div class="text-cyan-400">${thermSvg}</div>
            Temp
          </div>
          <div class="text-cyan-300 font-extrabold text-[0.95rem] leading-none">${temp.toFixed(1)}<span class="text-[0.55rem] text-cyan-200/70 ml-0.5">°C</span></div>
        </div>
        <div class="rounded-lg bg-slate-950/35 border border-cyan-400/10 px-2 py-2 flex flex-col justify-center">
          <div class="uppercase tracking-[0.05em] text-slate-400 mb-1 flex items-center gap-1 text-[8px]">
            <div class="text-cyan-400">${gaugeSvg}</div>
            Air Press
          </div>
          <div class="text-cyan-300 font-extrabold text-[0.95rem] leading-none">${pressure.toFixed(1)}<span class="text-[0.55rem] text-cyan-200/70 ml-0.5">kPa</span></div>
        </div>
        <div class="rounded-lg bg-slate-950/35 border border-cyan-400/10 px-2 py-2 flex flex-col justify-center">
          <div class="uppercase tracking-[0.05em] text-slate-400 mb-1 flex items-center gap-1 text-[8px]">
            <div class="text-cyan-400">${activeIconSvg}</div>
            <div class="leading-tight">Aircon<br/>State</div>
          </div>
          <div class="text-cyan-300 font-extrabold text-[0.6rem] leading-none uppercase tracking-tighter">${acState}</div>
        </div>
      </div>
    `;'''
new_node_html = '''    let signalColorClassUpdated = signalBars >= 3 ? 'text-gray-800' : 'text-gray-500';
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
            <span class="text-[11px] text-gray-700 font-bold">${batteryPercent.toFixed(0)}%</span>
          </div>
        </div>
      </div>
      <div class="flex items-center justify-between gap-3 mb-4 mt-1">
        <h4 class="text-[#18392B] font-bold text-lg leading-tight truncate">${node.name || node.id}</h4>
        <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[9px] font-bold tracking-widest uppercase whitespace-nowrap ${isOnline ? 'bg-green-100 text-[#10b981]' : 'bg-red-100 text-red-500'}">
          <span class="w-1.5 h-1.5 rounded-full ${isOnline ? 'bg-[#10b981]' : 'bg-red-500'}"></span>
          ${isOnline ? 'Online' : 'Offline'}
        </span>
      </div>
      <div class="grid grid-cols-3 gap-2 text-sm">
        <div class="rounded-lg bg-gray-50 border border-gray-100 px-3 py-2 flex flex-col justify-center text-center">
          <div class="uppercase tracking-widest text-[#18392B] mb-1 flex items-center justify-center gap-1 text-[8px] font-bold">
            <div class="text-[#10b981]">${thermSvg}</div>
            Temp
          </div>
          <div class="text-[#18392B] font-bold text-[0.95rem] leading-none">${temp.toFixed(1)}<span class="text-[0.55rem] text-gray-500 ml-0.5">°C</span></div>
        </div>
        <div class="rounded-lg bg-gray-50 border border-gray-100 px-3 py-2 flex flex-col justify-center text-center">
          <div class="uppercase tracking-widest text-[#18392B] mb-1 flex items-center justify-center gap-1 text-[8px] font-bold">
            <div class="text-[#18392B]">${gaugeSvg}</div>
            Air Press
          </div>
          <div class="text-[#18392B] font-bold text-[0.95rem] leading-none">${pressure.toFixed(1)}<span class="text-[0.55rem] text-gray-500 ml-0.5">kPa</span></div>
        </div>
        <div class="rounded-lg bg-gray-50 border border-gray-100 px-3 py-2 flex flex-col justify-center text-center">
          <div class="uppercase tracking-widest text-[#18392B] mb-1 flex items-center justify-center gap-1 text-[8px] font-bold">
            <div class="text-[#10b981]">${activeIconSvg}</div>
            <div class="leading-tight">Aircon<br/>State</div>
          </div>
          <div class="text-[#18392B] font-bold text-[0.6rem] leading-none uppercase tracking-tighter">${acState}</div>
        </div>
      </div>
    `;'''
js = js.replace(old_node_html, new_node_html)

# 2. Update updateMessagesTable (Notifications Rows)
old_row_class = "row.className = `notification-table-row ${msg.triggered ? 'notification-triggered-row' : 'notification-scheduled-row'} ${msg.read ? 'notification-read-row' : 'notification-unread-row'} text-sm transition-colors cursor-pointer`;"
new_row_class = "row.className = `bg-white border-b border-gray-100 hover:bg-gray-50 text-sm transition-colors cursor-pointer`;"
js = js.replace(old_row_class, new_row_class)

old_row_html = '''    row.innerHTML = `
      <td class="px-4 py-4 align-top">
        <div class="notification-time-cell">
          <span class="notification-time-value">${msg.time}</span>
          <span class="notification-state-pill ${msg.triggered ? 'notification-state-triggered' : 'notification-state-scheduled'}">${msg.triggered ? 'Triggered' : 'Scheduled'}</span>
        </div>
      </td>
      <td class="px-4 py-4 align-top">
        <span class="notification-date-pill">${msg.date}</span>
      </td>
      <td class="px-4 py-4 align-top">
        <div class="notification-node-cell">
          <div class="notification-node-main">${nodeLabel}</div>
          <div class="notification-node-sub">${nodeNames.length ? `${nodeNames.length} node${nodeNames.length > 1 ? 's' : ''}` : 'Room-wide broadcast'}</div>
        </div>
      </td>
      <td class="px-4 py-4 align-top">
        <div class="notification-message-cell">
          <span class="notification-message-preview">${actualContent.substring(0, 96)}${actualContent.length > 96 ? '...' : ''}</span>
        </div>
      </td>
      <td class="px-4 py-4 align-top">
        <div class="notification-actions-cell">
          <button class="deleteTableBtn notification-remove-btn" data-id="${msg.id}">
          Remove
          </button>
        </div>
      </td>
    `;'''
new_row_html = '''    row.innerHTML = `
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
      <td class="px-6 py-4 align-middle">
        <div class="text-[#18392B] text-sm font-medium">
          ${actualContent.substring(0, 96)}${actualContent.length > 96 ? '...' : ''}
        </div>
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
    `;'''
js = js.replace(old_row_html, new_row_html)

with open('./public/js/notifications.js', 'w', encoding='utf-8') as f:
    f.write(js)
print("Updated displayRoomNodes and updateMessagesTable in notifications.js")
