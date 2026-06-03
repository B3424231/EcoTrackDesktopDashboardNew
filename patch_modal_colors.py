import sys

with open('./public/rules.html', 'r', encoding='utf-8') as f:
    html = f.read()

start_idx = html.find('<div id="ruleModal"')
end_idx = html.find('<!-- MODAL: Confirm Deletion -->')

if start_idx != -1 and end_idx != -1:
    modal_html = html[start_idx:end_idx]

    # Change text colors to black
    modal_html = modal_html.replace('text-[#18392B]', 'text-black')
    
    # Change Schedule section background to white
    modal_html = modal_html.replace('bg-green-50', 'bg-white')
    
    # Remove Schedule decoration
    decoration = '<div class="absolute top-0 right-0 w-24 h-24 bg-[#10b981] opacity-10 rounded-bl-full -mr-8 -mt-8 pointer-events-none"></div>'
    modal_html = modal_html.replace(decoration, '')
    
    # Change Enable Toggle section to have white background and light green border
    modal_html = modal_html.replace('bg-gray-50 p-4 rounded-xl border border-gray-100 cursor-pointer', 'bg-white p-4 rounded-xl border-2 border-[#10b981] cursor-pointer')

    # Change Cancel button border to light green (optional, user said "border must be light green")
    modal_html = modal_html.replace('border-2 border-gray-200 text-gray-600', 'border-2 border-[#10b981] text-black')
    
    # Put it back
    html = html[:start_idx] + modal_html + html[end_idx:]
    with open('./public/rules.html', 'w', encoding='utf-8') as f:
        f.write(html)
    print("Modal updated successfully to clean white with black text and light green borders.")
else:
    print("Could not find modal bounds.")
