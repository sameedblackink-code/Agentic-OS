import sqlite3
conn = sqlite3.connect('agentic.db')
cursor = conn.cursor()
cursor.execute("SELECT metadata_json FROM audit_log WHERE action_type='email.generation.failed' ORDER BY timestamp DESC LIMIT 1;")
res = cursor.fetchone()
if res:
    print(res[0])
else:
    print("No error found")
