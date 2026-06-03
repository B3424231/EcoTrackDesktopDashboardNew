import sys

with open('./public/Notification.html', 'r', encoding='utf-8') as f:
    html = f.read()

# Add pt-2 and pr-2 to roomsList to prevent badge cutoff
html = html.replace('id="roomsList" class="flex-1 overflow-y-auto space-y-3"', 'id="roomsList" class="flex-1 overflow-y-auto space-y-3 pt-2 pr-2"')

with open('./public/Notification.html', 'w', encoding='utf-8') as f:
    f.write(html)
print("Updated roomsList classes in Notification.html")
