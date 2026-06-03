import sqlite3
import os
import json

db_path = 'pb_data/data.db'
if not os.path.exists(db_path):
    print('DB not found at', db_path)
else:
    conn = sqlite3.connect(db_path)
    cur = conn.cursor()
    cur.execute("SELECT id, name, schema FROM _collections WHERE name='telemetry'")
    row = cur.fetchone()
    if row:
        print('Collection:', row[1])
        print(row[2])
    else:
        print('Not found')
