import sqlite3

def run():
    db = sqlite3.connect('pb_data/data.db')
    cursor = db.cursor()
    cursor.execute("SELECT name FROM sqlite_master WHERE type='table';")
    print([row[0] for row in cursor.fetchall()])
    db.close()

if __name__ == '__main__':
    run()
