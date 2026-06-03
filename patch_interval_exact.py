import sys
import re

with open('./public/js/scheduler.js', 'r', encoding='utf-8') as f:
    content = f.read()

# The wrapper div for the interval block
old_wrapper = 'class="flex items-center gap-2 border-[1px] border-[#10b981] rounded-[14px] px-3 py-1.5 w-max bg-white shadow-sm hover:shadow-md transition-shadow"'
new_wrapper = 'class="sched-interval-box flex items-center gap-1 border-[1px] border-[#10b981] rounded-[14px] bg-white shadow-sm hover:shadow-md transition-shadow"'

content = content.replace(old_wrapper, new_wrapper)

# The icon container in the interval block
old_icon_div = '<div class="text-[#334155]">'
new_icon_div = '<div class="text-[#334155] shrink-0">'
content = content.replace(old_icon_div, new_icon_div)

# Reduce the input width slightly more to guarantee fit
old_input = 'class="w-10 text-lg font-bold text-[#18392B]'
new_input = 'class="w-8 text-lg font-bold text-[#18392B]'
content = content.replace(old_input, new_input)

# Reduce padding on the select dropdown
old_select = 'class="text-xs font-bold bg-white border border-[#10b981] rounded-md px-2 py-1'
new_select = 'class="text-[10px] font-bold bg-white border border-[#10b981] rounded-md px-1 py-0.5'
content = content.replace(old_select, new_select)

with open('./public/js/scheduler.js', 'w', encoding='utf-8') as f:
    f.write(content)
print("Interval box patched for exact uniform width.")
