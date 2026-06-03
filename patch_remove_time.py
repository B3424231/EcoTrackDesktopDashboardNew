import sys

with open('./public/js/rules.js', 'r', encoding='utf-8') as f:
    js = f.read()

# Remove the line containing the time div
js = js.replace('<div class="text-[10px] text-gray-400 text-right font-medium">${rule.time}</div>', '')

with open('./public/js/rules.js', 'w', encoding='utf-8') as f:
    f.write(js)
print("Removed time div from notification card in rules.js")
