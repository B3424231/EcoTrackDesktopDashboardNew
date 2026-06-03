import os

app_path = "backend/app.py"
with open(app_path, "r", encoding="utf-8") as f:
    content = f.read()

# I need to add rules fetching and compliance calculation
rules_fetch = """
    notifs = notifs_res.get('items', []) if notifs_res else []
    
    rules_res = _pb_get('rules', {'perPage': 500, 'filter': 'enabled=true'})
    rules = rules_res.get('items', []) if rules_res else []
"""
content = content.replace("notifs = notifs_res.get('items', []) if notifs_res else []", rules_fetch)

rooms_data_init = """rooms_data[room_id] = {'temps': [], 'pressures': [], 'batteries': [], 'alerts': 0, 'compliance_nodes': set(), 'violating_nodes': set()}"""
content = content.replace("rooms_data[room_id] = {'temps': [], 'pressures': [], 'batteries': [], 'alerts': 0}", rooms_data_init)

rooms_data_t = """
            if t.get('temperature') is not None: rooms_data[rid]['temps'].append(t['temperature'])
            if t.get('pressure') is not None: rooms_data[rid]['pressures'].append(t['pressure'])
            if t.get('battery') is not None: rooms_data[rid]['batteries'].append(t['battery'])
            
            # Simple rule evaluation for compliance
            rooms_data[rid]['compliance_nodes'].add(node_id)
            for r in rules:
                if r.get('room_id') == rid or not r.get('room_id'):
                    if _is_rule_violated(r, t):
                        rooms_data[rid]['violating_nodes'].add(node_id)
"""
content = content.replace("""
            if t.get('temperature') is not None: rooms_data[rid]['temps'].append(t['temperature'])
            if t.get('pressure') is not None: rooms_data[rid]['pressures'].append(t['pressure'])
            if t.get('battery') is not None: rooms_data[rid]['batteries'].append(t['battery'])
""", rooms_data_t)

save_logic = """
        health = 100 - (alerts * 10)
        if avg_t > 0 and (avg_t < 20 or avg_t > 26): health -= 5
        if health < 0: health = 0
        if health > 100: health = 100
        
        comp_nodes = len(data['compliance_nodes'])
        viol_nodes = len(data['violating_nodes'])
        comp_rate = round(((comp_nodes - viol_nodes) / comp_nodes * 100) if comp_nodes > 0 else 100)
        
        payload = {
            "date": target_date,
            "room_id": rid,
            "avg_temp": round(avg_t, 2),
            "avg_pressure": round(avg_p, 2),
            "avg_battery": round(avg_b, 1),
            "alerts_count": alerts,
            "health_score": round(health),
            "compliance_rate": comp_rate
        }
"""
content = content.replace("""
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
""", save_logic)

with open(app_path, "w", encoding="utf-8") as f:
    f.write(content)
print("Compliance added to backend!")
