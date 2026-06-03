const PocketBase = require('pocketbase/cjs');
const pb = new PocketBase('http://127.0.0.1:8090');
pb.collection('notifications').getFullList({ sort: '-date' })
  .then(res => console.log(JSON.stringify(res[0])))
  .catch(err => console.error(err));
