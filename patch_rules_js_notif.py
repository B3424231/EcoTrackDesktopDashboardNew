import sys
import re

with open('./public/js/rules.js', 'r', encoding='utf-8') as f:
    js = f.read()

# Replace the item.innerHTML for notifications
old_notif_body_regex = re.compile(r'item\.innerHTML = `.*?`;', re.DOTALL)
new_notif_body = '''
    const borderColor = rule.type === 'temperature' ? 'border-blue-500' : 'border-red-500';
    const dotColor = rule.type === 'temperature' ? 'bg-blue-500' : 'bg-red-500';

    item.innerHTML = `
      <div class="relative bg-white border border-gray-100 rounded-2xl p-4 shadow-sm hover:shadow-md transition-shadow mb-3 overflow-hidden">
        <!-- Left border accent -->
        <div class="absolute left-0 top-0 bottom-0 w-1 ${borderColor} bg-blue-500"></div>
        
        <div class="flex gap-3">
          <!-- Notification Dot -->
          <div class="flex flex-col justify-center">
             <div class="w-1.5 h-1.5 rounded-full ${dotColor}"></div>
          </div>
          
          <!-- Icon -->
          <div class="w-10 h-10 rounded-[10px] bg-[#18392B] text-[#10b981] flex items-center justify-center shrink-0">
             ${rule.type === 'temperature' ? '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 14.76V3.5a2.5 2.5 0 0 0-5 0v11.26a4.5 4.5 0 1 0 5 0z"/><path d="M11.5 7v4"/></svg>' : '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><rect x="1" y="6" width="18" height="12" rx="2" ry="2"/><line x1="23" y1="13" x2="23" y2="11"/></svg>'}
          </div>
          
          <!-- Content -->
          <div class="flex-1 min-w-0">
             <div class="font-bold text-[#10b981] text-sm mb-1">${typeName}</div>
             <div class="text-xs text-[#334155] font-medium leading-relaxed mb-2">${rule.message}</div>
             <div class="text-[11px] text-gray-400 mb-1 truncate">${roomNameStr}</div>
             <div class="text-[10px] text-gray-400 text-right font-medium">${rule.time}</div>
          </div>
        </div>
      </div>
    `;
'''
js = old_notif_body_regex.sub(new_notif_body, js)

with open('./public/js/rules.js', 'w', encoding='utf-8') as f:
    f.write(js)
print("Updated notifications in rules.js")
