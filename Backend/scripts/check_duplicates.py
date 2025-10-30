"""Kiểm tra trùng lặp trong cơ sở dữ liệu.

Cách chạy:
    python scripts/check_duplicates.py

Nó đọc DATABASE_URL từ môi trường hoặc sử dụng postgres://postgres:123456@localhost:5432/facetrack
"""
import os
import sys
import psycopg2


def get_conn():
    url = os.getenv('DATABASE_URL', 'postgresql://postgres:123456@localhost:5432/facetrack')
    return psycopg2.connect(url)


def rows_to_list(cur):
    return [r for r in cur.fetchall()]


def check_duplicates(conn):
    cur = conn.cursor()
    print('Kiểm tra trùng lặp user_id...')
    cur.execute("SELECT user_id, count(*) FROM users GROUP BY user_id HAVING count(*)>1;")
    d_user_id = rows_to_list(cur)
    print('duplicate user_id rows:', d_user_id or 'none')

    print('\nKiểm tra trùng lặp email...')
    cur.execute("SELECT email, count(*) FROM users GROUP BY email HAVING count(*)>1;")
    d_email = rows_to_list(cur)
    print('duplicate emails:', d_email or 'none')

    print('\nKiểm tra trùng lặp phone (non-null)...')
    cur.execute("SELECT phone, count(*) FROM users WHERE phone IS NOT NULL GROUP BY phone HAVING count(*)>1;")
    d_phone = rows_to_list(cur)
    print('duplicate phones:', d_phone or 'none')

    print('\nKiểm tra face_encodings với người dùng bị thiếu...')
    cur.execute("SELECT DISTINCT fe.user_id FROM face_encodings fe LEFT JOIN users u ON fe.user_id = u.user_id WHERE u.user_id IS NULL;")
    orphan = rows_to_list(cur)
    print('face_encodings with missing user:', orphan or 'none')

    cur.close()


def main():
    try:
        conn = get_conn()
    except Exception as e:
        print('ERROR: Connecting to Database:', e)
        sys.exit(2)

    try:
        check_duplicates(conn)
    finally:
        conn.close()


if __name__ == '__main__':
    main()
