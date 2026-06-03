const PocketBase = require('pocketbase/cjs');
const pb = new PocketBase('http://127.0.0.1:8090');

async function setup() {
  try {
    await pb.collection('_superusers').authWithPassword('admin@ecotrack.com', 'ecotrack1234');
    console.log('Logged in as existing admin.');
  } catch (err) {
    try {
      await pb.admins.authWithPassword('admin@ecotrack.com', 'ecotrack1234');
      console.log('Logged in as admin (legacy).');
    } catch (e2) {
      console.log('Could not authenticate. Make sure PocketBase is running and credentials are correct.');
      return;
    }
  }

  // Get rooms collection id just to verify relations
  let roomsCollectionId = null;
  try {
    const rooms = await pb.collections.getOne('rooms');
    roomsCollectionId = rooms.id;
  } catch (err) {
    console.log('Error fetching rooms collection. Make sure setup-collections.js was run first.');
    return;
  }

  const col = {
    name: 'analytics_snapshots',
    type: 'base',
    listRule: '',
    viewRule: '',
    createRule: '',
    updateRule: '',
    deleteRule: '',
    fields: [
      { name: 'date', type: 'text', required: true },
      { name: 'room_id', type: 'relation', required: false, collectionId: roomsCollectionId, maxSelect: 1 },
      { name: 'avg_temp', type: 'number', required: false },
      { name: 'avg_pressure', type: 'number', required: false },
      { name: 'avg_battery', type: 'number', required: false },
      { name: 'alerts_count', type: 'number', required: false },
      { name: 'health_score', type: 'number', required: false },
      { name: 'compliance_rate', type: 'number', required: false },
      { id: 'autodate_created', name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
      { id: 'autodate_updated', name: 'updated', type: 'autodate', onCreate: true, onUpdate: true }
    ]
  };

  try {
    await pb.collections.delete('analytics_snapshots');
    console.log('Deleted existing analytics_snapshots collection.');
  } catch (err) {}

  try {
    const created = await pb.collections.create(col);
    console.log(`✓ Created collection: ${col.name} (id: ${created.id})`);
  } catch (err) {
    console.error(`✗ Error creating ${col.name}:`, err.message, JSON.stringify(err.response, null, 2));
  }
}

setup();
