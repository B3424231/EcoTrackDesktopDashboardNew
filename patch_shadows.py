import sys

with open('./public/js/rules.js', 'r', encoding='utf-8') as f:
    js = f.read()

# Remove shadow-lg from actionMenu
js = js.replace('bg-white border border-gray-100 rounded-xl shadow-lg z-50', 'bg-white border border-gray-200 rounded-xl z-50')

# Also remove hover:shadow-md from notification cards just in case
js = js.replace('shadow-sm hover:shadow-md transition-shadow', 'transition-shadow')

with open('./public/js/rules.js', 'w', encoding='utf-8') as f:
    f.write(js)
print("Removed shadows")
