import os
import re

directory = './public'

for filename in os.listdir(directory):
    if filename.endswith('.html'):
        filepath = os.path.join(directory, filename)
        with open(filepath, 'r', encoding='utf-8') as f:
            content = f.read()
        
        original_content = content
        
        # Replace the header class
        # It could be class="glass-header px-6 py-4 flex justify-between items-center" or similar
        content = re.sub(
            r'class="glass-header[^"]*"', 
            'class="bg-white border-b border-gray-200 px-6 py-4 flex justify-between items-center z-10 shadow-sm relative"', 
            content
        )
        
        # Now we need to target the h2 and svg inside this header.
        # Let's find the header block and process it
        header_pattern = re.compile(r'(<header.*?class="bg-white[^>]*>.*?)(</header>)', re.DOTALL)
        
        def replace_in_header(match):
            header_content = match.group(1)
            # Replace text-cyan-400 in h2 with text-[#18392B]
            header_content = re.sub(r'<h2 class="([^"]*)text-cyan-400([^"]*)"', r'<h2 class="\1text-[#18392B]\2"', header_content)
            # Replace text-cyan-400 in svg with text-[#10b981]
            header_content = re.sub(r'<svg([^>]*)class="([^"]*)text-cyan-400([^"]*)"', r'<svg\1class="\2text-[#10b981]\3"', header_content)
            # Also replace text-gray-300 if any, though likely cyan
            return header_content + match.group(2)
            
        content = header_pattern.sub(replace_in_header, content)
        
        if content != original_content:
            with open(filepath, 'w', encoding='utf-8') as f:
                f.write(content)
            print(f"Updated header in {filename}")

