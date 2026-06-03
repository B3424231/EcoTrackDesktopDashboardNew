import re

with open('./public/Notification.html', 'r', encoding='utf-8') as f:
    html = f.read()

# 1. Update Left Panel (Room Cabinet)
html = html.replace('class="w-64 glass-surface glass-panel p-6 flex flex-col overflow-hidden"', 'class="w-[280px] bg-white border border-gray-200 rounded-xl p-6 flex flex-col overflow-hidden shrink-0"')
html = re.sub(r'<h3 class="text-lg font-bold text-cyan-400([^>]*)><svg([^>]*)class="text-cyan-400"([^>]*)>(.*?)</h3>', r'<h3 class="text-xl font-bold text-[#18392B]\1><svg\2class="text-[#10b981]"\3>\4</h3>', html, count=1, flags=re.DOTALL)

# 2. Update Top Right Panel (Selected AC Sensors)
html = html.replace('class="glass-surface glass-panel p-4 overflow-hidden"', 'class="bg-white border border-gray-200 rounded-xl p-6 overflow-hidden shadow-sm"')
html = re.sub(r'<h3 class="text-lg font-bold text-cyan-400([^>]*)><svg([^>]*)class="text-cyan-400"([^>]*)>(.*?)</h3>', r'<h3 class="text-xl font-bold text-[#18392B]\1><svg\2class="text-[#10b981]"\3>\4</h3>', html, count=1, flags=re.DOTALL)

# 3. Update Bottom Right Panel (Notifications)
html = html.replace('class="flex-1 glass-surface glass-panel overflow-hidden flex flex-col"', 'class="flex-1 bg-white border border-gray-200 rounded-xl overflow-hidden flex flex-col shadow-sm"')
html = html.replace('class="p-4 border-b border-white/10 flex flex-col lg:flex-row lg:justify-between lg:items-center gap-3"', 'class="p-6 flex flex-col lg:flex-row lg:justify-between lg:items-center gap-4"')
html = re.sub(r'<h3 class="text-lg font-bold text-cyan-400([^>]*)><svg([^>]*)class="text-cyan-400"([^>]*)>(.*?)</h3>', r'<h3 class="text-xl font-bold text-[#18392B]\1><svg\2class="text-[#10b981]"\3>\4</h3>', html, count=1, flags=re.DOTALL)

# 4. Filter Buttons
old_filters = '''<div class="notification-filter-group">
                  <button id="notificationFilterAllBtn" type="button" data-filter="all"
                    class="notification-filter-btn notification-filter-all notification-filter-active">
                    All
                  </button>
                  <button id="notificationFilterUnreadBtn" type="button" data-filter="unread"
                    class="notification-filter-btn notification-filter-unread">
                    Unread
                  </button>
                  <button id="notificationFilterReadBtn" type="button" data-filter="read"
                    class="notification-filter-btn notification-filter-read">
                    Read
                  </button>
                </div>'''
new_filters = '''<div class="flex gap-2">
                  <button id="notificationFilterAllBtn" type="button" data-filter="all"
                    class="notification-filter-btn px-6 py-2 rounded-lg text-sm font-bold bg-[#0b291d] text-white transition-colors">
                    All
                  </button>
                  <button id="notificationFilterUnreadBtn" type="button" data-filter="unread"
                    class="notification-filter-btn px-6 py-2 rounded-lg text-sm font-bold bg-white border border-gray-200 text-gray-700 flex items-center gap-2 hover:bg-gray-50 transition-colors">
                    Unread <span class="w-1.5 h-1.5 rounded-full bg-red-500"></span>
                  </button>
                  <button id="notificationFilterReadBtn" type="button" data-filter="read"
                    class="notification-filter-btn px-6 py-2 rounded-lg text-sm font-bold bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 transition-colors">
                    Read
                  </button>
                </div>'''
html = html.replace(old_filters, new_filters)

# 5. Clear All Button
old_clear_all = '''<button id="clearAllMessagesBtn"
                  class="flex items-center gap-2 px-4 py-2 text-sm font-semibold transition-colors bg-red-900/40 border border-red-500/50 text-red-300 rounded-lg hover:bg-red-900/60 hover:text-white">'''
new_clear_all = '''<button id="clearAllMessagesBtn"
                  class="flex items-center gap-2 px-6 py-2 text-sm font-bold transition-colors bg-white border border-red-500 text-red-500 rounded-lg hover:bg-red-50">'''
html = html.replace(old_clear_all, new_clear_all)

# 6. Table Header & Container
html = html.replace('class="flex-1 flex flex-col overflow-hidden notifications-table-shell rules-table-shell"', 'class="flex-1 flex flex-col overflow-hidden mx-6 mb-6 rounded-xl border border-gray-200"')
html = html.replace('class="sticky top-0 bg-white/6 border-b border-white/10"', 'class="sticky top-0 bg-[#0b291d]"')
html = html.replace('class="text-left text-xs font-semibold text-gray-400"', 'class="text-left text-xs font-bold text-white uppercase tracking-wider"')
html = html.replace('<th class="px-4 py-3">', '<th class="px-6 py-4">')

with open('./public/Notification.html', 'w', encoding='utf-8') as f:
    f.write(html)
print("Updated Notification.html")
