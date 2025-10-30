import psycopg2, os

url = os.getenv('DATABASE_URL','postgresql://postgres:123456@localhost:5432/facetrack')
print('Connecting to', url)
with psycopg2.connect(url) as conn:
    cur = conn.cursor()
    print('\n=== alembic_version ===')
    try:
        cur.execute("SELECT version_num FROM alembic_version;")
        print(cur.fetchone())
    except Exception as e:
        print('alembic_version check error:', e)
    print('\n=== users constraints ===')
    cur.execute("SELECT constraint_name, constraint_type FROM information_schema.table_constraints WHERE table_name='users';")
    for row in cur.fetchall():
        print(row)
    print('\n=== users indexes ===')
    cur.execute("SELECT indexname, indexdef FROM pg_indexes WHERE tablename='users';")
    for row in cur.fetchall():
        print(row)
    print('\n=== face_encodings indexes ===')
    cur.execute("SELECT indexname, indexdef FROM pg_indexes WHERE tablename='face_encodings';")
    for row in cur.fetchall():
        print(row)
    print('\n=== face_encodings fkeys ===')
    cur.execute("SELECT tc.constraint_name, kcu.column_name, ccu.table_name AS foreign_table_name, ccu.column_name AS foreign_column_name FROM information_schema.table_constraints AS tc JOIN information_schema.key_column_usage AS kcu ON tc.constraint_name = kcu.constraint_name JOIN information_schema.constraint_column_usage AS ccu ON ccu.constraint_name = tc.constraint_name WHERE tc.table_name = 'face_encodings' AND tc.constraint_type = 'FOREIGN KEY';")
    for row in cur.fetchall():
        print(row)
    print('\n=== recognition_logs indexes ===')
    cur.execute("SELECT indexname, indexdef FROM pg_indexes WHERE tablename='recognition_logs';")
    for row in cur.fetchall():
        print(row)
    cur.close()
print('\nDone')
