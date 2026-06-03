import sys

with open('./public/js/scheduler.js', 'r', encoding='utf-8') as f:
    content = f.read()

old_interval = """      <!-- SEND INTERVAL -->
      <td class="px-6 py-4">
        <div class="sched-time-trigger" style="cursor: default;">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="sched-time-trigger-icon">
            <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"></polyline>
          </svg>
          <div class="sched-time-trigger-content">
            <span class="sched-time-trigger-label">EVERY</span>
            <div class="sched-interval-value-wrap">
              <input type="number" id="interval-val-${node.id}" value="${node.intervalVal || 15}" min="1" class="sched-interval-number w-10 bg-transparent text-center border-b border-gray-300 focus:outline-none focus:border-[#10b981]" data-node-id="${node.id}">
              <select id="interval-unit-${node.id}" class="sched-interval-unit bg-transparent border-none focus:outline-none cursor-pointer" data-node-id="${node.id}">
                <option value="Seconds" ${node.intervalUnit === 'Seconds' ? 'selected' : ''}>SEC</option>
                <option value="Minutes" ${!node.intervalUnit || node.intervalUnit === 'Minutes' ? 'selected' : ''}>MIN</option>
                <option value="Hours" ${node.intervalUnit === 'Hours' ? 'selected' : ''}>HR</option>
              </select>
            </div>
          </div>
        </div>
      </td>"""

new_interval = """      <!-- SEND INTERVAL -->
      <td class="px-6 py-4">
        <div class="flex items-center gap-3 border-[1.5px] border-[#10b981] rounded-2xl px-4 py-2 w-max bg-white shadow-sm hover:shadow-md transition-shadow">
          <div class="text-[#334155]">
            <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"></polyline>
            </svg>
          </div>
          <div class="flex flex-col justify-center">
            <span class="text-[10px] font-bold text-gray-400 tracking-widest uppercase mb-1">EVERY</span>
            <div class="flex items-center gap-2">
              <input type="number" id="interval-val-${node.id}" value="${node.intervalVal || 15}" min="1" class="w-12 text-xl font-bold text-[#18392B] bg-transparent border-b-2 border-gray-200 focus:border-[#10b981] focus:outline-none p-0 text-center transition-colors" data-node-id="${node.id}">
              <select id="interval-unit-${node.id}" class="appearance-none border-[1.5px] border-[#10b981] rounded-lg px-2 py-0.5 text-sm font-bold text-[#18392B] bg-white cursor-pointer outline-none focus:ring-2 focus:ring-[#10b981]/20 transition-shadow" style="padding-right: 1.5rem; background-image: url('data:image/svg+xml;charset=US-ASCII,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2224%22%20height%3D%2224%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22%2318392B%22%20stroke-width%3D%222%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%3E%3Cpolyline%20points%3D%226%209%2012%2015%2018%209%22%3E%3C%2Fpolyline%3E%3C%2Fsvg%3E'); background-repeat: no-repeat; background-position: right 0.25rem center; background-size: 1em;" data-node-id="${node.id}">
                <option value="Seconds" ${node.intervalUnit === 'Seconds' ? 'selected' : ''}>SEC</option>
                <option value="Minutes" ${!node.intervalUnit || node.intervalUnit === 'Minutes' ? 'selected' : ''}>MIN</option>
                <option value="Hours" ${node.intervalUnit === 'Hours' ? 'selected' : ''}>HR</option>
              </select>
            </div>
          </div>
        </div>
      </td>"""

if old_interval in content:
    content = content.replace(old_interval, new_interval)
    with open('./public/js/scheduler.js', 'w', encoding='utf-8') as f:
        f.write(content)
    print('Patched successfully.')
else:
    print('Failed to find old_interval.')
