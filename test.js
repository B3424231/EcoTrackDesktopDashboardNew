const PocketBase = require('pocketbase/cjs');
const pb = new PocketBase('http://127.0.0.1:8090');
async function test() {
  await pb.collection('_superusers').authWithPassword('admin@ecotrack.com', 'ecotrack1234');
  const r1 = await pb.collection('telemetry').getList(1, 5, { sort: '-created' });
  console.log('Admin Item 0 created:', r1.items[0].created);
}
test();
