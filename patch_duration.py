import sys
import re

with open('./public/rules.html', 'r', encoding='utf-8') as f:
    html = f.read()

old_grid = '''      <!-- Condition and Value (Grid) -->
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-5 mb-5">
        <div>
          <label class="block text-sm font-bold text-[#18392B] mb-2">Condition</label>
          <select id="ruleCondition" class="w-full px-4 py-3 bg-white border-2 border-[#10b981] focus:border-[#059669] hover:border-[#34d399] rounded-xl text-[#18392B] outline-none transition-colors appearance-none font-medium cursor-pointer">
            <option value="">Select condition...</option>
            <option value="above">Above (>)</option>
            <option value="below">Below (<)</option>
            <option value="equals">Equals (==)</option>
          </select>
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="block text-sm font-bold text-[#18392B] mb-2">Value</label>
            <input type="number" id="ruleValue" placeholder="Enter value" class="w-full px-4 py-3 bg-white border-2 border-[#10b981] focus:border-[#059669] hover:border-[#34d399] rounded-xl text-[#18392B] outline-none transition-colors font-medium">
          </div>
          <div>
            <label class="block text-sm font-bold text-[#18392B] mb-2">Unit</label>
            <select id="ruleUnit" class="w-full px-4 py-3 bg-white border-2 border-[#10b981] focus:border-[#059669] hover:border-[#34d399] rounded-xl text-[#18392B] outline-none transition-colors appearance-none font-medium cursor-pointer">
              <option value="">Unit...</option>
              <option value="°C">°C (Temp)</option>
              <option value="%">% (Battery)</option>
            </select>
          </div>
        </div>
      </div>'''

new_grid = '''      <!-- Condition and Value (Grid) -->
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-5 mb-5">
        <div>
          <label class="block text-sm font-bold text-[#18392B] mb-2">Condition</label>
          <select id="ruleCondition" class="w-full px-4 py-3 bg-white border-2 border-[#10b981] focus:border-[#059669] hover:border-[#34d399] rounded-xl text-[#18392B] outline-none transition-colors appearance-none font-medium cursor-pointer">
            <option value="">Select condition...</option>
            <option value="above">Above (>)</option>
            <option value="below">Below (<)</option>
            <option value="equals">Equals (==)</option>
          </select>
        </div>
        <div>
          <label class="block text-sm font-bold text-[#18392B] mb-2">Value</label>
          <input type="number" id="ruleValue" placeholder="Enter value" class="w-full px-4 py-3 bg-white border-2 border-[#10b981] focus:border-[#059669] hover:border-[#34d399] rounded-xl text-[#18392B] outline-none transition-colors font-medium">
        </div>
        <div>
          <label class="block text-sm font-bold text-[#18392B] mb-2">Unit</label>
          <select id="ruleUnit" class="w-full px-4 py-3 bg-white border-2 border-[#10b981] focus:border-[#059669] hover:border-[#34d399] rounded-xl text-[#18392B] outline-none transition-colors appearance-none font-medium cursor-pointer">
            <option value="">Unit...</option>
            <option value="°C">°C (Temp)</option>
            <option value="%">% (Battery)</option>
          </select>
        </div>
        <div id="durationSection" class="hidden">
          <label class="block text-sm font-bold text-[#18392B] mb-2">Duration (mins)</label>
          <input type="number" id="ruleDuration" placeholder="e.g. 15" class="w-full px-4 py-3 bg-white border-2 border-[#10b981] focus:border-[#059669] hover:border-[#34d399] rounded-xl text-[#18392B] outline-none transition-colors font-medium">
        </div>
      </div>'''

html = html.replace(old_grid, new_grid)

with open('./public/rules.html', 'w', encoding='utf-8') as f:
    f.write(html)
print("Added durationSection back to rules.html")
