import sys

with open('./public/js/scheduler.js', 'r', encoding='utf-8') as f:
    content = f.read()

old_str = 'class="flex items-center gap-3 border-[1.5px] border-[#10b981] rounded-2xl px-4 py-2 w-max bg-white shadow-sm hover:shadow-md transition-shadow"'
new_str = 'class="flex items-center gap-2 border-[1px] border-[#10b981] rounded-[14px] px-3 py-1.5 w-max bg-white shadow-sm hover:shadow-md transition-shadow"'

if old_str in content:
    content = content.replace(old_str, new_str)
    
    # Also adjust the interval input to take slightly less space
    old_input = 'class="w-12 text-xl font-bold text-[#18392B] bg-transparent border-b-2 border-gray-200 focus:border-[#10b981] focus:outline-none p-0 text-center transition-colors"'
    new_input = 'class="w-10 text-lg font-bold text-[#18392B] bg-transparent border-b-2 border-gray-200 focus:border-[#10b981] focus:outline-none p-0 text-center transition-colors"'
    content = content.replace(old_input, new_input)
    
    with open('./public/js/scheduler.js', 'w', encoding='utf-8') as f:
        f.write(content)
    print('Patched successfully.')
else:
    print('Failed to find old_str.')
