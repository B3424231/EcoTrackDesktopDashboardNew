import sys
import re

with open('./public/js/rules.js', 'r', encoding='utf-8') as f:
    js = f.read()

# Replace toggleRuleNotifications classes
old_toggle_regex = re.compile(r'function toggleRuleNotifications.*?btn\.innerHTML = `.*?`;\n  }\n}', re.DOTALL)
new_toggle = '''function toggleRuleNotifications() {
  const btn = document.getElementById('notifyToggleBtn');
  isRulesNotifying = !isRulesNotifying;
  sessionStorage.setItem('isRulesNotifying', isRulesNotifying);

  if (isRulesNotifying) {
    btn.classList.remove('bg-white', 'border-cyan-200', 'text-cyan-300', 'hover:bg-cyan-50');
    btn.classList.add('bg-[#ecfdf5]', 'border-[#a7f3d0]', 'text-[#34d399]', 'hover:bg-[#d1fae5]');
    btn.innerHTML = `
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
        <path d="M13.73 21a2 2 0 0 1-3.46 0" />
      </svg>Notifying
    `;
    syncTriggeredNotifications(true, true);
    if (notifyTimerId) clearInterval(notifyTimerId);
    notifyTimerId = setInterval(() => syncTriggeredNotifications(true, true), 8000);
  } else {
    btn.classList.remove('bg-[#ecfdf5]', 'border-[#a7f3d0]', 'text-[#34d399]', 'hover:bg-[#d1fae5]');
    btn.classList.add('bg-white', 'border-cyan-200', 'text-cyan-300', 'hover:bg-cyan-50');
    btn.innerHTML = `
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
        <path d="M13.73 21a2 2 0 0 1-3.46 0" />
      </svg>Notify me
    `;
  }
}'''
js = old_toggle_regex.sub(new_toggle, js)
with open('./public/js/rules.js', 'w', encoding='utf-8') as f:
    f.write(js)

with open('./public/rules.html', 'r', encoding='utf-8') as f:
    html = f.read()

old_notify_btn_regex = re.compile(r'<button id="notifyToggleBtn".*?</button>', re.DOTALL)
new_notify_btn = '''<button id="notifyToggleBtn"
              class="mt-4 w-full px-4 py-2.5 bg-white border-2 border-cyan-200 text-cyan-300 rounded-[20px] text-sm font-bold transition-colors flex items-center justify-center gap-2 hover:bg-cyan-50">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                <path d="M13.73 21a2 2 0 0 1-3.46 0" />
              </svg>Notify me
            </button>'''
html = old_notify_btn_regex.sub(new_notify_btn, html)
with open('./public/rules.html', 'w', encoding='utf-8') as f:
    f.write(html)
print("Updated notify button in rules.js and rules.html")
