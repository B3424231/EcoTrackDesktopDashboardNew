import os
import glob

public_dir = r"c:\Users\junju\OneDrive\Desktop\EcoTrack\public"
html_files = glob.glob(os.path.join(public_dir, "*.html"))

new_link = """    <a href="predictions.html" class="nav-link">
      <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.5" class="text-cyan-400"><path d="M3 3v18h18"/><path d="M18.7 8l-5.1 5.2-2.8-2.7L7 14.3"/></svg>
      <span>Prediction Metrics</span>
    </a>
"""

for file_path in html_files:
    if file_path.endswith("index.html") or file_path.endswith("login.html"):
        continue
    with open(file_path, "r", encoding="utf-8") as f:
        content = f.read()
    
    if "Prediction Metrics" in content:
        continue
        
    # Find </nav> and insert before it
    if "</nav>" in content:
        content = content.replace("</nav>", new_link + "  </nav>")
        with open(file_path, "w", encoding="utf-8") as f:
            f.write(content)
        print(f"Updated {os.path.basename(file_path)}")
