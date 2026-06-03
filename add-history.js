const PocketBase = require('pocketbase/cjs');
const pb = new PocketBase('http://127.0.0.1:8090');

async function seedHistory() {
  await pb.admins.authWithPassword('admin@ecotrack.com', 'ecotrack1234');
  console.log('Logged in as admin.');

  const nodesResult = await pb.collection('nodes').getList(1, 10);
  const nodes = nodesResult.items;
  
  if (nodes.length === 0) {
    console.log('No nodes found. Exiting.');
    return;
  }

  // Insert data for the last 7 days
  const now = new Date();
  
  for (let i = 0; i < 7; i++) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    
    // Create 5 records per node per day
    for (const node of nodes) {
      for (let j = 0; j < 5; j++) {
        // distribute times throughout the day
        const recordTime = new Date(d);
        recordTime.setHours(j * 4);
        
        try {
          await pb.collection('telemetry').create({
            node_id: node.id,
            temperature: 20 + Math.random() * 6,
            pressure: 100 + Math.random() * 5,
            rssi: -50 - Math.random() * 20,
            battery: 3.5 + Math.random() * 0.7,
            status: 'online',
            created: recordTime.toISOString(),
            updated: recordTime.toISOString()
          });
        } catch (e) {
          console.error('Error inserting:', e.message);
        }
      }
    }
    console.log(`Inserted data for ${d.toISOString().split('T')[0]}`);
  }
  
  console.log('Done.');
}

seedHistory();
