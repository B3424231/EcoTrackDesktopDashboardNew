const PocketBase = require('pocketbase/cjs');
const pb = new PocketBase('http://127.0.0.1:8090');

async function testUpdate() {
  try {
    const node = await pb.collection('nodes').getFirstListItem('');
    console.log('Found node:', node.name, node.id);
    
    const res = await pb.collection('nodes').update(node.id, { aircon_type: 'Test Update' });
    console.log('Update success! Response:', res.aircon_type);
  } catch (err) {
    console.error('Update failed:', err.response || err);
  }
}

testUpdate();
