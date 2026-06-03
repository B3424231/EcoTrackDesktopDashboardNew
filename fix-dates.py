import sqlite3
import random
from datetime import datetime, timedelta

def run():
    db = sqlite3.connect('pb_data/data.db')
    cursor = db.cursor()
    
    # Get all telemetry IDs
    cursor.execute("SELECT id FROM telemetry;")
    rows = cursor.fetchall()
    
    now = datetime.now()
    
    for row in rows:
        record_id = row[0]
        # Random time between now and 7 days ago
        days_back = random.uniform(0, 7)
        random_date = now - timedelta(days=days_back)
        
        # SQLite format: YYYY-MM-DD HH:MM:SS.SSSZ
        date_str = random_date.strftime('%Y-%m-%d %H:%M:%S.000Z')
        
        cursor.execute("UPDATE telemetry SET created = ?, updated = ? WHERE id = ?", (date_str, date_str, record_id))
        
    db.commit()
    print(f"Updated {len(rows)} telemetry records with random historical dates.")
    db.close()

if __name__ == '__main__':
    run()
