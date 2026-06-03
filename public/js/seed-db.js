const PocketBase = require('pocketbase/cjs');
const MockDataGenerator = require('./data-schemas.js');

async function seedDatabase() {
    console.log("🌱 Starting EcoTrack Database Seeding...");
    
    // Connect to PocketBase
    const pb = new PocketBase('http://127.0.0.1:8090');
    
    // Disable auto-cancellation to allow sequential/concurrent requests
    pb.autoCancellation(false);

    try {
        console.log("Generating mock dataset...");
        const dataset = MockDataGenerator.generateFullDataset();
        
        // Maps to hold newly created PocketBase IDs for relationships
        const roomIdsMap = {}; // Maps mock room ID (e.g., 'rm_svr_xxx') to PB id
        const nodeIdsMap = {}; // Maps mock node ID (e.g., 'node-1') to PB id

        // 1. Seed Rooms and Nodes
        console.log(`Seeding ${dataset.rooms.length} Rooms and their Nodes...`);
        for (const room of dataset.rooms) {
            try {
                const roomData = {
                    name: room.name,
                    node_limit: room.nodeLimit
                };
                const createdRoom = await pb.collection('rooms').create(roomData);
                roomIdsMap[room.id] = createdRoom.id;
                
                // Seed Nodes for this room
                if (room.nodes && room.nodes.length > 0) {
                    for (const node of room.nodes) {
                        const createdNode = await pb.collection('nodes').create({
                            name: node.name,
                            status: node.status || 'offline',
                            temp: node.temp || 0,
                            pressure: node.pressure || 0,
                            rssi: node.rssi || 0,
                            battery: node.battery || 0,
                            wake_time: node.wakeTime || '00:00',
                            sleep_time: node.sleepTime || '00:00',
                            interval_val: node.intervalVal || 0,
                            interval_unit: node.intervalUnit || 'Minutes',
                            room_id: createdRoom.id
                        });
                        nodeIdsMap[node.id] = createdNode.id;
                    }
                }
            } catch (err) {
                console.log(`Failed room: ${err.message}`, err.status, err.response);
            }
        }
        
        // Seed orphan nodes (if any)
        if (dataset.nodes) {
             for (const node of dataset.nodes) {
                 if (!nodeIdsMap[node.id]) {
                     const createdNode = await pb.collection('nodes').create({
                        name: node.name,
                        status: node.status || 'offline',
                        temp: node.temp || 0,
                        pressure: node.pressure || 0,
                        rssi: node.rssi || 0,
                        battery: node.battery || 0,
                        wake_time: node.wakeTime || '00:00',
                        sleep_time: node.sleepTime || '00:00',
                        interval_val: node.intervalVal || 0,
                        interval_unit: node.intervalUnit || 'Minutes',
                        room_id: null
                     });
                     nodeIdsMap[node.id] = createdNode.id;
                 }
             }
        }
        
        // 2. Seed Telemetry
        console.log(`Seeding ${dataset.telemetry.length} Telemetry records...`);
        let count = 0;
        for (const t of dataset.telemetry) {
            try {
                // Find correct PB node id
                const pbNodeId = nodeIdsMap[t.node_id];
                if (!pbNodeId) continue;

                await pb.collection('telemetry').create({
                    node_id: pbNodeId,
                    temperature: t.temperature,
                    pressure: t.pressure,
                    rssi: t.rssi,
                    battery: t.battery,
                    status: t.status
                });
                count++;
                if (count % 50 === 0) console.log(`  ...inserted ${count}/${dataset.telemetry.length}`);
            } catch (err) {
                 if (count === 0) console.log(`Failed telemetry:`, err.status, err.response);
            }
        }
        
        // 3. Seed Rules
        console.log(`Seeding ${dataset.rules.length} Rules...`);
        for (const rule of dataset.rules) {
            try {
                const pbRoomId = roomIdsMap[rule.room] || null;
                const createdRule = await pb.collection('rules').create({
                    type: rule.type,
                    condition: rule.condition,
                    value: rule.value,
                    unit: rule.unit,
                    enabled: rule.enabled,
                    message: rule.message,
                    duration: rule.duration || 5,
                    start_date: rule.startDate || null,
                    start_time: rule.startTime || null,
                    end_date: rule.endDate || null,
                    end_time: rule.endTime || null,
                    room_id: pbRoomId
                });

                // Create rule_nodes links
                let targetNodes = [];
                if (rule.type === 'temperature' && rule.nodes) {
                    targetNodes = rule.nodes;
                } else if (rule.type === 'battery' && rule.node) {
                    targetNodes = [rule.node];
                }

                for (const mockNodeId of targetNodes) {
                    const pbNodeId = nodeIdsMap[mockNodeId];
                    if (pbNodeId) {
                        await pb.collection('rule_nodes').create({
                            rule_id: createdRule.id,
                            node_id: pbNodeId
                        });
                    }
                }
            } catch (err) {
                console.log(`Failed rule: ${err.message}`, err.status, err.response);
            }
        }
        
        // 4. Seed Notifications
        console.log(`Seeding ${dataset.notifications.length} Notifications...`);
        for (const notif of dataset.notifications) {
            try {
                const pbRoomId = roomIdsMap[notif.room] || null;
                await pb.collection('notifications').create({
                    time: notif.time,
                    date: notif.date,
                    content: notif.content,
                    room_id: pbRoomId,
                    triggered: notif.triggered
                });
            } catch (err) {
                console.log(`Failed notification: ${err.message}`, err.status, err.response);
            }
        }

        console.log("✅ Database seeding complete! You should now see the mock data in the application.");
        
    } catch (error) {
        console.error("❌ Seeding failed:", error);
    }
}

seedDatabase();

