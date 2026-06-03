import sys
import re

with open('./public/js/rules.js', 'r', encoding='utf-8') as f:
    js = f.read()

# Update Table Row HTML in rules.js
# First let's find the rule display function
old_display_rules_body_regex = re.compile(r'const statusBadge = rule\.enabled.*?(?=row\.querySelector\(\'\.editRuleBtn\'\))', re.DOTALL)

# Let's replace the whole block from const statusBadge up to the end of the row.innerHTML assignment
new_display_rules_body = '''const statusBadge = rule.enabled 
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

    row.innerHTML = `
      <td class="px-5 py-5 align-top">
        <div class="flex items-center gap-3">
          <div class="w-10 h-10 rounded-xl bg-[#18392B] text-[#10b981] flex items-center justify-center shrink-0 shadow-sm border border-[#0d2119]">
            ${rule.type === 'temperature' ? '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 14.76V3.5a2.5 2.5 0 0 0-5 0v11.26a4.5 4.5 0 1 0 5 0z"/><path d="M11.5 7v4"/></svg>' : '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><rect x="1" y="6" width="18" height="12" rx="2" ry="2"/><line x1="23" y1="13" x2="23" y2="11"/></svg>'}
          </div>
          <div>
            <div class="font-bold text-[#18392B] text-sm">${typeLabel}</div>
            <div class="text-[11px] text-gray-400 font-medium">${rule.type === 'temperature' ? 'Threshold alert' : 'Battery warning'}</div>
          </div>
        </div>
      </td>
      <td class="px-5 py-5 align-top">
        <div class="font-medium text-[#334155] text-sm">${roomLabel}</div>
      </td>
      <td class="px-5 py-5 align-top">
        <div class="font-medium text-gray-400 text-[13px]">${nodeLabel}</div>
      </td>
      <td class="px-5 py-5 align-top">
        ${conditionPill}
      </td>
      <td class="px-5 py-5 align-top">
        <div class="font-bold text-[#18392B] text-base">${rule.value} ${rule.unit}</div>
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
        <button class="actionDropdownBtn p-2 text-[#18392B] hover:text-[#10b981] hover:bg-gray-50 rounded-lg transition-colors" data-id="${rule.id}">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="1.5"></circle>
            <circle cx="12" cy="5" r="1.5"></circle>
            <circle cx="12" cy="19" r="1.5"></circle>
          </svg>
        </button>
        
        <div id="actionMenu-${rule.id}" class="action-menu hidden absolute right-8 top-10 w-36 bg-white border border-gray-100 rounded-xl shadow-lg z-50 overflow-hidden text-left">
          <button class="editRuleBtn w-full px-4 py-2 text-sm text-[#334155] hover:bg-gray-50 hover:text-[#18392B] font-medium text-left transition-colors flex items-center gap-2" data-id="${rule.id}">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
            Edit
          </button>
          <button class="toggleRuleBtn w-full px-4 py-2 text-sm text-[#334155] hover:bg-gray-50 hover:text-[#18392B] font-medium text-left transition-colors flex items-center gap-2" data-id="${rule.id}">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M18.36 6.64a9 9 0 1 1-12.73 0"></path><line x1="12" y1="2" x2="12" y2="12"></line></svg>
            ${rule.enabled ? 'Disable' : 'Enable'}
          </button>
          <div class="h-px bg-gray-100 my-1"></div>
          <button class="deleteRuleBtn w-full px-4 py-2 text-sm text-red-500 hover:bg-red-50 hover:text-red-600 font-medium text-left transition-colors flex items-center gap-2" data-id="${rule.id}">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
            Delete
          </button>
        </div>
      </td>
    `;
    
    '''
js = old_display_rules_body_regex.sub(new_display_rules_body, js)

with open('./public/js/rules.js', 'w', encoding='utf-8') as f:
    f.write(js)
print("Updated table rows in rules.js")
