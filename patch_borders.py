import sys

with open('./public/rules.html', 'r', encoding='utf-8') as f:
    html = f.read()

# Change left panel border
html = html.replace('border-[3px] border-[#18392B]', 'border-[2px] border-[#10b981]')
# Change right panel border
html = html.replace('border border-gray-200 rounded-3xl', 'border-[2px] border-[#10b981] rounded-3xl')
# Change table container border
html = html.replace('border border-gray-100', 'border border-[#10b981]')
# Also filter buttons might have border-gray-200
html = html.replace('border-gray-200 text-gray-500 hover:border-gray-300', 'border-[#10b981] text-gray-500 hover:border-[#10b981]')

with open('./public/rules.html', 'w', encoding='utf-8') as f:
    f.write(html)


with open('./public/js/rules.js', 'r', encoding='utf-8') as f:
    js = f.read()

# rule rows border
js = js.replace('border-b border-gray-100', 'border-b border-[#10b981]')

# notification cards border
js = js.replace('border border-gray-100 rounded-2xl', 'border-2 border-[#10b981] rounded-2xl')

with open('./public/js/rules.js', 'w', encoding='utf-8') as f:
    f.write(js)

print("Updated borders to light green")
