import os
import re

app_path = "backend/app.py"
with open(app_path, "r", encoding="utf-8") as f:
    content = f.read()

# 1. Insert snapshot generator and loop
snapshot_code = """
def _generate_analytics_snapshot(target_date=None):
    if target_date is None:
        target_date = datetime.now().strftime('%Y-%m-%d')
        
    print(f"[Backend] Generating analytics snapshot for {target_date}...")
    
    nodes_res = _pb_get('nodes', {'perPage': 200})
    nodes = nodes_res.get('items', []) if nodes_res else []
    
    telemetry_res = _pb_get('telemetry', {'perPage': 5000, 'filter': f"created >= '{target_date} 00:00:00' && created <= '{target_date} 23:59:59'"})
    telemetry = telemetry_res.get('items', []) if telemetry_res else []
    
    notifs_res = _pb_get('notifications', {'perPage': 1000, 'filter': f"date = '{target_date}' && triggered = true"})
    notifs = notifs_res.get('items', []) if notifs_res else []
    
    rooms_data = {}
    for n in nodes:
        room_id = n.get('room_id')
        if not room_id: continue
        if room_id not in rooms_data:
            rooms_data[room_id] = {'temps': [], 'pressures': [], 'batteries': [], 'alerts': 0}
            
    for t in telemetry:
        node_id = t.get('node_id')
        node = next((x for x in nodes if x['id'] == node_id), None)
        if node and node.get('room_id'):
            rid = node['room_id']
            if rid not in rooms_data:
                rooms_data[rid] = {'temps': [], 'pressures': [], 'batteries': [], 'alerts': 0}
            if t.get('temperature') is not None: rooms_data[rid]['temps'].append(t['temperature'])
            if t.get('pressure') is not None: rooms_data[rid]['pressures'].append(t['pressure'])
            if t.get('battery') is not None: rooms_data[rid]['batteries'].append(t['battery'])
            
    for n in notifs:
        rid = n.get('room_id')
        if rid in rooms_data:
            rooms_data[rid]['alerts'] += 1
            
    saved_count = 0
    for rid, data in rooms_data.items():
        avg_t = sum(data['temps'])/len(data['temps']) if data['temps'] else 0
        avg_p = sum(data['pressures'])/len(data['pressures']) if data['pressures'] else 0
        avg_b = sum(data['batteries'])/len(data['batteries']) if data['batteries'] else 0
        alerts = data['alerts']
        
        health = 100 - (alerts * 10)
        if avg_t > 0 and (avg_t < 20 or avg_t > 26): health -= 5
        if health < 0: health = 0
        if health > 100: health = 100
        
        payload = {
            "date": target_date,
            "room_id": rid,
            "avg_temp": round(avg_t, 2),
            "avg_pressure": round(avg_p, 2),
            "avg_battery": round(avg_b, 1),
            "alerts_count": alerts,
            "health_score": round(health)
        }
        
        existing = _pb_get('analytics_snapshots', {'filter': f"date='{target_date}' && room_id='{rid}'"})
        if existing and existing.get('items'):
            _pb_patch('analytics_snapshots', existing['items'][0]['id'], payload)
        else:
            _pb_post('analytics_snapshots', payload)
        saved_count += 1
        
    print(f"[Backend] Saved {saved_count} analytics snapshots for {target_date}")
    return {"status": "success", "saved": saved_count, "date": target_date}

_last_snapshot_date = None
def _analytics_snapshot_loop():
    global _last_snapshot_date
    while True:
        try:
            now = datetime.now()
            today_str = now.strftime('%Y-%m-%d')
            # Save at 23:55
            if now.hour == 23 and now.minute >= 55 and _last_snapshot_date != today_str:
                _generate_analytics_snapshot(today_str)
                _last_snapshot_date = today_str
        except Exception as e:
            pass
        time.sleep(60)

"""

if "def _generate_analytics_snapshot" not in content:
    content = content.replace("def _rule_monitor_loop():", snapshot_code + "def _rule_monitor_loop():")

# 2. Insert AnalyticsSnapshotResource
resource_code = """
class AnalyticsSnapshotResource(Resource):
    def get(self):
        date_str = request.args.get('date')
        if not date_str:
            return {"error": "date parameter required"}, 400
            
        # If requested date is today, generate a fresh snapshot so the user sees live aggregated data
        if date_str == datetime.now().strftime('%Y-%m-%d'):
            _generate_analytics_snapshot(date_str)
            
        res = _pb_get('analytics_snapshots', {'filter': f"date='{date_str}'"})
        return res.get('items', []) if res else []
        
    def post(self):
        date_str = request.args.get('date', datetime.now().strftime('%Y-%m-%d'))
        return _generate_analytics_snapshot(date_str)

"""
if "class AnalyticsSnapshotResource" not in content:
    content = content.replace("class HealthResource(Resource):", resource_code + "class HealthResource(Resource):")

# 3. Add to api.add_resource
api_add_code = "api.add_resource(AnalyticsSnapshotResource, '/api/analytics/snapshot')\napi.add_resource(HealthResource, '/api/health')"
if "api.add_resource(AnalyticsSnapshotResource" not in content:
    content = content.replace("api.add_resource(HealthResource, '/api/health')", api_add_code)

# 4. Start loop thread
thread_code = "threading.Thread(target=_rule_monitor_loop, daemon=True).start()\nthreading.Thread(target=_analytics_snapshot_loop, daemon=True).start()"
if "target=_analytics_snapshot_loop" not in content:
    content = content.replace("threading.Thread(target=_rule_monitor_loop, daemon=True).start()", thread_code)

with open(app_path, "w", encoding="utf-8") as f:
    f.write(content)
print("app.py patched!")
