import sys
from pathlib import Path

# Ensure project root is on sys.path so `import app` works when running this script directly
ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from app.database import SessionLocal
from app.services.user import get_user_by_user_id
from app.services.auth import verify_password

if __name__ == '__main__':
    db = SessionLocal()
    try:
        user = get_user_by_user_id(db, 'minhtu')
        if not user:
            print('USER_NOT_FOUND')
        else:
            print('user_id:', user.user_id)
            print('email :', user.email)
            pw = user.password
            print('stored_hash:', pw)
            print('verify 123456 ->', verify_password('123456', pw))
    finally:
        db.close()
