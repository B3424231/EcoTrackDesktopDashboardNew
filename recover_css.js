const fs = require('fs');
const readline = require('readline');

async function applyPatches() {
  const fileStream = fs.createReadStream('C:/Users/junju/.gemini/antigravity/brain/4bf24591-ad69-4f62-b081-1e97b5093e49/.system_generated/logs/transcript.jsonl');
  const rl = readline.createInterface({
    input: fileStream,
    crlfDelay: Infinity
  });

  let code = fs.readFileSync('C:/Users/junju/OneDrive/Desktop/EcoTrackOriginal/public/styles.css', 'utf8');

  for await (const line of rl) {
    if (line.includes('styles.css')) {
      try {
        const obj = JSON.parse(line);
        if (obj.tool_calls) {
          for (const tc of obj.tool_calls) {
            if (tc.function && tc.function.name === 'replace_file_content' && tc.function.arguments.includes('styles.css')) {
              const args = JSON.parse(tc.function.arguments);
              if (args.TargetFile && args.TargetFile.endsWith('styles.css')) {
                code = code.replace(args.TargetContent, args.ReplacementContent);
              }
            } else if (tc.function && tc.function.name === 'multi_replace_file_content' && tc.function.arguments.includes('styles.css')) {
              const args = JSON.parse(tc.function.arguments);
              if (args.TargetFile && args.TargetFile.endsWith('styles.css')) {
                for (const chunk of args.ReplacementChunks) {
                    code = code.replace(chunk.TargetContent, chunk.ReplacementContent);
                }
              }
            } else if (tc.function && tc.function.name === 'run_command' && tc.function.arguments.includes('styles.css')) {
               const args = JSON.parse(tc.function.arguments);
               if (args.CommandLine && args.CommandLine.includes('>>') && args.CommandLine.includes('styles.css')) {
                  const appended = args.CommandLine.match(/echo ["']([\s\S]*?)["'] >>/);
                  if (appended) {
                      code += '\n' + appended[1];
                  } else {
                      const match = args.CommandLine.match(/echo @"\s*([\s\S]*?)\s*"@ >>/);
                      if (match) code += '\n' + match[1];
                  }
               }
            }
          }
        }
      } catch(e){}
    }
  }
  
  fs.writeFileSync('public/styles.css_patched2', code);
  console.log('Patched to styles.css_patched2! Length: ' + code.length);
}
applyPatches();
