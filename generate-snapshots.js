const http = require('http');

async function generateSnapshots() {
  const now = new Date();
  
  for (let i = 0; i < 7; i++) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    const dateKey = d.toISOString().split('T')[0];
    
    await new Promise((resolve) => {
      const req = http.request(`http://127.0.0.1:5000/api/analytics/snapshot?date=${dateKey}`, { method: 'POST' }, (res) => {
        console.log(`Generated snapshot for ${dateKey}: ${res.statusCode}`);
        res.resume(); // consume response data
        resolve();
      });
      req.on('error', (e) => {
        console.error(`Error for ${dateKey}: ${e.message}`);
        resolve();
      });
      req.end();
    });
  }
}

generateSnapshots();
