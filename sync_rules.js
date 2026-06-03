const http = require('http');

function pbRequest(method, path, body = null) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: '127.0.0.1',
      port: 8090,
      path: path,
      method: method,
      headers: {
        'Content-Type': 'application/json'
      }
    };
    
    const req = http.request(options, res => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          if (data) resolve(JSON.parse(data));
          else resolve(null);
        } catch (e) {
          resolve(data);
        }
      });
    });
    
    req.on('error', reject);
    
    if (body) {
      req.write(JSON.stringify(body));
    }
    req.end();
  });
}

async function syncRules() {
  console.log('Starting sync...');
  const nodesRes = await pbRequest('GET', '/api/collections/nodes/records?perPage=500');
  const nodes = nodesRes.items || [];
  
  const rulesRes = await pbRequest('GET', '/api/collections/rules/records?perPage=500');
  const rules = rulesRes.items || [];
  
  const ruleNodesRes = await pbRequest('GET', '/api/collections/rule_nodes/records?perPage=500');
  const ruleNodes = ruleNodesRes.items || [];

  for (const rule of rules) {
    // Find nodes associated with this rule
    const associatedRuleNodes = ruleNodes.filter(rn => rn.rule_id === rule.id);
    if (associatedRuleNodes.length > 0) {
      // Just take the first node for sync
      const nodeId = associatedRuleNodes[0].node_id;
      const node = nodes.find(n => n.id === nodeId);
      
      if (node && node.room_id && node.room_id !== rule.room_id) {
        console.log(`Updating rule ${rule.message || rule.id} from ${rule.room_id} to ${node.room_id}`);
        await pbRequest('PATCH', `/api/collections/rules/records/${rule.id}`, {
          room_id: node.room_id
        });
      }
    }
  }
  console.log('Sync complete.');
}

syncRules().catch(console.error);
