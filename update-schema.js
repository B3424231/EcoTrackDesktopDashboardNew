const PocketBase = require('pocketbase/cjs');
const pb = new PocketBase('http://127.0.0.1:8090');

async function updateSchema() {
  await pb.collection('_superusers').authWithPassword('admin@ecotrack.com', 'ecotrack1234');
  
  const col = await pb.collections.getOne('telemetry');
  let changed = false;
  for (let f of col.fields) {
    if ((f.name === 'created' || f.name === 'updated') && f.hidden) {
      f.hidden = false;
      changed = true;
    }
  }
  
  if (changed) {
    await pb.collections.update('telemetry', col);
    console.log('Unhidden created/updated fields in telemetry.');
  } else {
    console.log('Fields already visible or not found.');
  }
}
updateSchema().catch(console.error);
