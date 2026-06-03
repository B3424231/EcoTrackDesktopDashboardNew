import requests
import time
import random

PB_URL = "http://127.0.0.1:8090"

def test_daemon():
    try:
        res = requests.get(f"{PB_URL}/api/collections/nodes/records", timeout=3)
        print("GET nodes:", res.status_code)
        nodes_data = res.json()
        print(f"Items length: {len(nodes_data.get('items', []))}")
        
        for node in nodes_data.get('items', []):
            if not node.get('room_id'):
                continue
            
            node_id = node['id']
            print(f"Node: {node_id} has room_id {node.get('room_id')}")
            
            payload = {
                "node_id": node_id,
                "temperature": 25.0,
                "pressure": 0.5,
                "battery": 4.0,
                "rssi": -60,
                "status": "online"
            }
            
            post_res = requests.post(f"{PB_URL}/api/collections/telemetry/records", json=payload, timeout=3)
            print(f"POST telemetry {node_id}: {post_res.status_code} {post_res.text}")
            
    except Exception as e:
        print("Exception:", e)

if __name__ == "__main__":
    test_daemon()
