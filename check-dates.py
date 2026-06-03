import sqlite3

def run():
    db = sqlite3.connect('pb_data/data.db')
    cursor = db.cursor()
    cursor.execute("SELECT created, updated FROM telemetry ORDER BY created DESC LIMIT 5;")
    print("Telemetry dates:", cursor.fetchall())
    
    cursor.execute("SELECT created, updated, date FROM analytics_snapshots ORDER BY created DESC LIMIT 5;")
    print("Snapshot dates:", cursor.fetchall())
    db.close()

if __name__ == '__main__':
    run()
