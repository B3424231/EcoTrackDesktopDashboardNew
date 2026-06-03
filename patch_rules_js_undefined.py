import sys
import re

with open('./public/js/rules.js', 'r', encoding='utf-8') as f:
    js = f.read()

# Fix the bug in displayNotifications where it iterated over `rules` instead of `notifications`
# Specifically, we need to change the loop
old_display_loop = "rules.forEach(rule => {"
new_display_loop = "notifications.forEach(notif => {"
# but wait, the inner code uses `rule.type`, `rule.message`, etc. 
# so let's rename `notif` to `rule` to keep the rest of the code the same, 
# or just change it to `notifications.forEach(rule => {` because the objects in `notifications` have `type`, `message`, `roomName`, `time`.

# Wait! Earlier in displayNotifications there is `if (rules.length === 0) {`
# We need to change that to `if (notifications.length === 0) {`

# Let's do a targeted replace for displayNotifications
js = js.replace('function displayNotifications() {\n  const placeholder = document.getElementById(\'notificationsPlaceholder\');\n  const content = document.getElementById(\'notificationsContent\');\n  const list = document.getElementById(\'notificationsList\');\n  \n  if (rules.length === 0) {', 'function displayNotifications() {\n  const placeholder = document.getElementById(\'notificationsPlaceholder\');\n  const content = document.getElementById(\'notificationsContent\');\n  const list = document.getElementById(\'notificationsList\');\n  \n  if (notifications.length === 0) {')

# Now the loop
js = js.replace('  rules.forEach(rule => {\n    const item = document.createElement(\'div\');', '  notifications.forEach(rule => {\n    const item = document.createElement(\'div\');')

with open('./public/js/rules.js', 'w', encoding='utf-8') as f:
    f.write(js)
print("Fixed displayNotifications in rules.js")
