const PocketBase = require('pocketbase/cjs');
const pb = new PocketBase('http://127.0.0.1:8090');

async function seedComplianceData() {
    try {
        await pb.admins.authWithPassword('admin@ecotrack.com', 'ecotrack1234');
        console.log("Logged in to PocketBase.");

        const now = new Date();
        const telemetryData = [
            // Server Room A (Rule: > 20C)
            // Node 1: Violates (22.5C)
            {
                node_id: 'vher32cq80xc9lz',
                temperature: 22.5,
                pressure: 0.82,
                rssi: -50,
                battery: 4.1,
                status: 'online',
                created: now.toISOString().replace('T', ' ')
            },
            // Node 2: Complies (19.5C)
            {
                node_id: 'am2p8dqozdikxpu',
                temperature: 19.5,
                pressure: 0.85,
                rssi: -60,
                battery: 3.9,
                status: 'online',
                created: now.toISOString().replace('T', ' ')
            },
            // Main Office Floor (Rule: > 28C)
            // Node 3: Violates (29C)
            {
                node_id: 'fcahdtmc0s65jv6',
                temperature: 29.0,
                pressure: 0.75,
                rssi: -45,
                battery: 4.0,
                status: 'online',
                created: now.toISOString().replace('T', ' ')
            },
            // Research Lab A (No Rules)
            // Node: AC-LAB-01
            {
                node_id: 'hs6zzey9yi9iy0d',
                temperature: 21.0,
                pressure: 0.02,
                rssi: -48,
                battery: 4.2,
                status: 'online',
                created: now.toISOString().replace('T', ' ')
            },
            // Storage Closet B2 (No Rules)
            {
                node_id: '4z2sn91dbattgnr',
                temperature: 26.5,
                pressure: 0.01,
                rssi: -70,
                battery: 3.7,
                status: 'online',
                created: now.toISOString().replace('T', ' ')
            }
        ];

        for (const t of telemetryData) {
            await pb.collection('telemetry').create(t);
        }
        
        console.log("Successfully inserted compliance telemetry data!");
    } catch (e) {
        console.error("Error inserting data:", e);
    }
}
seedComplianceData();
