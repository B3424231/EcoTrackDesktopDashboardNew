import sys
import re

with open('./public/rules.html', 'r', encoding='utf-8') as f:
    html = f.read()

# We need to extract and replace the entire <div id="ruleModal">...</div> block
# Since the block is long and might have newlines, we use a regex with re.DOTALL
# But it's safer to locate the start and the end manually

start_idx = html.find('<div id="ruleModal"')
# To find the end of ruleModal, we look for the next modal: <!-- MODAL: Confirm Deletion -->
end_idx = html.find('<!-- MODAL: Confirm Deletion -->')

if start_idx != -1 and end_idx != -1:
    new_modal = """  <div id="ruleModal"
    style="display: none; position: fixed; inset: 0; background-color: rgba(7, 13, 26, 0.72); z-index: 50;"
    class="flex items-center justify-center p-4">
    <div
      class="bg-white rounded-3xl w-full max-w-2xl p-8 max-h-[90vh] overflow-y-auto shadow-2xl">
      <div class="flex justify-between items-center mb-6">
        <h3 class="text-2xl font-bold text-[#18392B] flex items-center gap-3">
          <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" class="text-[#10b981]">
            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
          </svg>
          <span id="modalTitle">Add New Rule</span>
        </h3>
        <button id="closeRuleModal" class="text-gray-400 hover:text-[#18392B] transition-colors text-2xl font-bold">✕</button>
      </div>

      <!-- Rule Type Selection -->
      <div class="mb-5">
        <label class="block text-sm font-bold text-[#18392B] mb-2">Rule Type</label>
        <select id="ruleType" class="w-full px-4 py-3 bg-white border-2 border-[#10b981] focus:border-[#059669] hover:border-[#34d399] rounded-xl text-[#18392B] outline-none transition-colors appearance-none font-medium cursor-pointer">
          <option value="">Select a rule type...</option>
          <option value="temperature">Temperature Threshold</option>
          <option value="battery">Battery Level Alert</option>
        </select>
      </div>

      <!-- Room/AC Sensor Selection (for Temperature) -->
      <div id="roomSelection" class="mb-5 hidden">
        <label class="block text-sm font-bold text-[#18392B] mb-2">Select Room</label>
        <select id="ruleRoom" class="w-full px-4 py-3 bg-white border-2 border-[#10b981] focus:border-[#059669] hover:border-[#34d399] rounded-xl text-[#18392B] outline-none transition-colors appearance-none font-medium cursor-pointer">
          <option value="">Choose a room...</option>
        </select>
      </div>

      <!-- Available AC Sensors in Room (for Temperature) -->
      <div id="roomNodesSelection" class="mb-5 hidden">
        <label class="block text-sm font-bold text-[#18392B] mb-2">Select AC Sensor(s) <span class="text-xs text-gray-500 font-medium ml-1">(Hold Ctrl/Cmd to select multiple)</span></label>
        <select id="ruleRoomNode" multiple class="w-full px-4 py-3 bg-white border-2 border-[#10b981] focus:border-[#059669] hover:border-[#34d399] rounded-xl text-[#18392B] outline-none transition-colors font-medium cursor-pointer" size="4">
          <option value="">Choose node(s)...</option>
        </select>
      </div>

      <!-- AC Sensor Selection (for Battery) -->
      <div id="nodeSelection" class="mb-5 hidden">
        <label class="block text-sm font-bold text-[#18392B] mb-2">Select AC Sensor</label>
        <select id="ruleNode" class="w-full px-4 py-3 bg-white border-2 border-[#10b981] focus:border-[#059669] hover:border-[#34d399] rounded-xl text-[#18392B] outline-none transition-colors appearance-none font-medium cursor-pointer">
          <option value="">Choose a AC sensor...</option>
        </select>
      </div>

      <!-- Condition and Value (Grid) -->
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
      </div>

      <!-- Schedule Section -->
      <div class="mb-6 p-6 bg-green-50 border-2 border-[#10b981] rounded-2xl relative overflow-hidden">
        <!-- Decoration -->
        <div class="absolute top-0 right-0 w-24 h-24 bg-[#10b981] opacity-10 rounded-bl-full -mr-8 -mt-8 pointer-events-none"></div>
        
        <h4 class="text-[#18392B] font-bold flex items-center gap-2 mb-4 text-sm">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2">
            <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
            <line x1="16" y1="2" x2="16" y2="6" />
            <line x1="8" y1="2" x2="8" y2="6" />
            <line x1="3" y1="10" x2="21" y2="10" />
          </svg>
          Schedule (Optional)
        </h4>
        <div class="grid grid-cols-2 gap-4 relative z-10">
          <div>
            <label class="block text-xs font-bold text-[#10b981] mb-1.5 uppercase tracking-wider">Start Date</label>
            <input type="date" id="ruleStartDate" class="w-full px-3 py-2.5 bg-white border-2 border-[#10b981] rounded-xl text-[#18392B] text-sm font-medium outline-none">
          </div>
          <div>
            <label class="block text-xs font-bold text-[#10b981] mb-1.5 uppercase tracking-wider">Start Time</label>
            <input type="time" id="ruleStartTime" class="w-full px-3 py-2.5 bg-white border-2 border-[#10b981] rounded-xl text-[#18392B] text-sm font-medium outline-none">
          </div>
          <div>
            <label class="block text-xs font-bold text-[#10b981] mb-1.5 uppercase tracking-wider">End Date</label>
            <input type="date" id="ruleEndDate" class="w-full px-3 py-2.5 bg-white border-2 border-[#10b981] rounded-xl text-[#18392B] text-sm font-medium outline-none">
          </div>
          <div>
            <label class="block text-xs font-bold text-[#10b981] mb-1.5 uppercase tracking-wider">End Time</label>
            <input type="time" id="ruleEndTime" class="w-full px-3 py-2.5 bg-white border-2 border-[#10b981] rounded-xl text-[#18392B] text-sm font-medium outline-none">
          </div>
        </div>
        <p class="text-xs text-[#18392B]/70 mt-3 font-medium relative z-10">Rule will only trigger within this date/time range (leave blank for always active)</p>
      </div>

      <!-- Message -->
      <div class="mb-6">
        <label class="block text-sm font-bold text-[#18392B] mb-2">Notification Message</label>
        <textarea id="ruleMessage" placeholder="Custom message for notification..." class="w-full h-24 p-4 bg-white border-2 border-[#10b981] focus:border-[#059669] hover:border-[#34d399] rounded-xl text-[#18392B] font-medium outline-none transition-colors resize-none"></textarea>
        <p class="text-xs text-gray-500 mt-2 font-medium">Use <span class="text-[#10b981] font-bold">{value}</span>, <span class="text-[#10b981] font-bold">{unit}</span>, <span class="text-[#10b981] font-bold">{room}</span>, <span class="text-[#10b981] font-bold">{node}</span> as placeholders</p>
      </div>

      <!-- Enabled Toggle -->
      <div class="mb-8 flex items-center gap-3 bg-gray-50 p-4 rounded-xl border border-gray-100 cursor-pointer" onclick="document.getElementById('ruleEnabled').click()">
        <input type="checkbox" id="ruleEnabled" checked class="w-5 h-5 accent-[#10b981] cursor-pointer">
        <label for="ruleEnabled" class="text-sm font-bold text-[#18392B] cursor-pointer pointer-events-none">Enable this rule immediately</label>
      </div>

      <!-- Buttons -->
      <div class="flex gap-4">
        <button id="saveRuleBtn" class="flex-1 px-4 py-3.5 bg-[#10b981] hover:bg-[#059669] text-white rounded-xl text-sm font-bold transition-colors shadow-sm flex items-center justify-center gap-2">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"></path><polyline points="17 21 17 13 7 13 7 21"></polyline><polyline points="7 3 7 8 15 8"></polyline></svg>
          Save Rule
        </button>
        <button id="closeRuleModalBtn" class="flex-1 px-4 py-3.5 bg-white hover:bg-gray-50 border-2 border-gray-200 text-gray-600 rounded-xl text-sm font-bold transition-colors">
          Cancel
        </button>
      </div>
    </div>
  </div>
  
  """
    
    html = html[:start_idx] + new_modal + html[end_idx:]
    with open('./public/rules.html', 'w', encoding='utf-8') as f:
        f.write(html)
    print("Successfully patched ruleModal")
else:
    print("Could not find start or end bounds for ruleModal")
