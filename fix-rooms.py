import sqlite3

def run():
    db = sqlite3.connect('pb_data/data.db')
    cursor = db.cursor()
    
    # Main Office Floor ID = e28qcx4n85udmby
    cursor.execute("UPDATE nodes SET room_id = 'e28qcx4n85udmby' WHERE name = 'AC-OFC-01'")
    # Research Lab A ID = grpo1jrv1eopcwd
    cursor.execute("UPDATE nodes SET room_id = 'grpo1jrv1eopcwd' WHERE name = 'AC-LAB-01'")
    
    db.commit()
    print("Updated unassigned nodes to their respective rooms.")
    db.close()

if __name__ == '__main__':
    run()
