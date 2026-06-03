import sys
import re

with open('./public/rules.html', 'r', encoding='utf-8') as f:
    html = f.read()

# 1. Update Left Panel Wrapper
old_left_wrapper = 'class="w-64 glass-surface glass-panel p-4 flex flex-col overflow-hidden"'
new_left_wrapper = 'class="w-[300px] bg-white border-[3px] border-[#18392B] rounded-3xl p-5 flex flex-col overflow-hidden"'
html = html.replace(old_left_wrapper, new_left_wrapper)

# 2. Update Left Panel Header
old_left_header_regex = re.compile(r'<h3 class="text-sm font-bold text-cyan-400 mb-3 flex items-center gap-2">.*?</h3>', re.DOTALL)
new_left_header = '''<div class="flex items-center gap-3 mb-4">
            <div class="bg-[#18392B] text-white p-2 rounded-[10px]">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                <path d="M13.73 21a2 2 0 0 1-3.46 0" />
              </svg>
            </div>
            <h3 class="text-lg font-bold text-[#18392B]">Added Notifications</h3>
          </div>'''
html = old_left_header_regex.sub(new_left_header, html)

# 3. Update Notify Button
old_notify_btn_regex = re.compile(r'<button id="notifyToggleBtn".*?</button>', re.DOTALL)
new_notify_btn = '''<button id="notifyToggleBtn"
              class="mt-4 w-full px-4 py-3 bg-white border border-[#18392B] text-[#18392B] rounded-xl text-sm font-bold transition-colors flex items-center justify-center gap-2 hover:bg-gray-50">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                <path d="M13.73 21a2 2 0 0 1-3.46 0" />
              </svg>Notify me
            </button>'''
html = old_notify_btn_regex.sub(new_notify_btn, html)

# 4. Update Right Panel Wrapper
old_right_wrapper = 'class="flex-1 glass-surface glass-panel p-6 flex flex-col overflow-hidden"'
new_right_wrapper = 'class="flex-1 bg-white border border-gray-200 rounded-3xl p-6 flex flex-col overflow-hidden shadow-sm"'
html = html.replace(old_right_wrapper, new_right_wrapper)

# 5. Update Right Panel Header + Filter Buttons combined block
old_right_header_block_regex = re.compile(r'<div class="mb-4 flex justify-between items-center">.*?<button id="clearRulesBtn".*?</button>\s*</div>', re.DOTALL)
new_right_header_block = '''<div class="mb-6 flex justify-between items-center">
            <div class="flex items-center gap-3">
              <div class="bg-[#18392B] text-white p-2 rounded-[10px]">
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
                </svg>
              </div>
              <h3 class="text-xl font-bold text-[#18392B]">Active Rules</h3>
            </div>
            <button id="addRuleBtn"
              class="px-5 py-2.5 bg-[#18392B] text-white rounded-[10px] text-sm font-bold transition-colors flex items-center gap-2 hover:bg-[#0b291d]">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.5">
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>Add Rule
            </button>
          </div>
          <div class="flex items-center justify-between gap-2 mb-6">
            <div class="flex gap-2">
              <button class="ruleFilterBtn px-4 py-1.5 border border-gray-200 text-gray-500 hover:border-gray-300 rounded-[10px] text-xs font-bold transition-colors"
                data-filter="all">All</button>
              <button class="ruleFilterBtn px-4 py-1.5 bg-[#18392B] text-white border border-[#18392B] rounded-[10px] text-xs font-bold transition-colors"
                data-filter="temperature">Temperature</button>
              <button class="ruleFilterBtn px-4 py-1.5 border border-gray-200 text-gray-500 hover:border-gray-300 rounded-[10px] text-xs font-bold transition-colors"
                data-filter="battery">Battery</button>
              <button class="ruleFilterBtn px-4 py-1.5 border border-gray-200 text-gray-500 hover:border-gray-300 rounded-[10px] text-xs font-bold transition-colors"
                data-filter="disabled">Disabled</button>
            </div>
            <button id="clearRulesBtn"
                      class="flex items-center gap-1.5 px-4 py-1.5 text-xs font-bold transition-colors bg-white border border-red-400 text-red-500 rounded-[10px] hover:bg-red-50"
                      title="Clear all rules" aria-label="Clear all rules">
                      <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M6 6l1 14h10l1-14"/></svg>
                      Clear All
            </button>
          </div>'''
html = old_right_header_block_regex.sub(new_right_header_block, html)

# 6. Update Table Structure
old_table_container_regex = re.compile(r'<div class="flex-1 overflow-auto rules-table-shell.*?</table>\s*</div>', re.DOTALL)
new_table_container = '''<div class="flex-1 overflow-auto rounded-[14px] border border-gray-100">
            <table class="w-full text-left border-collapse">
              <thead class="bg-[#0b291d] text-white sticky top-0 z-10">
                <tr class="text-[11px] font-bold uppercase tracking-wider">
                  <th class="px-5 py-4">TYPE</th>
                  <th class="px-5 py-4">ROOM</th>
                  <th class="px-5 py-4">AC SENSOR(S)</th>
                  <th class="px-5 py-4">CONDITION</th>
                  <th class="px-5 py-4">VALUE</th>
                  <th class="px-5 py-4">TIME</th>
                  <th class="px-5 py-4">STATUS</th>
                  <th class="px-5 py-4">ACTIONS</th>
                </tr>
              </thead>
              <tbody id="rulesTableBody" class="bg-white divide-y divide-gray-100">
                <tr class="text-center">
                  <td colspan="8" class="px-5 py-8 text-gray-500 font-medium">No rules created yet. Click "Add Rule" to get started.
                  </td>
                </tr>
              </tbody>
            </table>
          </div>'''
html = old_table_container_regex.sub(new_table_container, html)

# 7. Remove any instances of glass-header from main title to clean it up
old_main_header_regex = re.compile(r'<header[^>]*>.*?<h2[^>]*>.*?</h2>\s*</header>', re.DOTALL)
html = old_main_header_regex.sub('', html) # Or we can just leave it if it's not bothering. The user image doesn't show the app header. Let's leave it as is but remove glass-header
html = html.replace('glass-header', 'bg-white border-b border-gray-200')
html = html.replace('text-cyan-400', 'text-[#18392B]')

with open('./public/rules.html', 'w', encoding='utf-8') as f:
    f.write(html)
print("Updated rules.html layout")
