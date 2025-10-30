"""Seed a teacher user into the database so you can obtain a JWT and test the users CRUD.

Usage:
    python scripts/seed_teacher.py --user_id teacher01 --password secret

If user exists, the script will skip creation.
"""
import sys
from pathlib import Path
import argparse

# Ensure project root is on sys.path so `import app` works when running this script directly
ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from app.database import SessionLocal
from app.services.user import get_user_by_user_id, create_user


def main(user_id: str, name: str, email: str, password: str):
    db = SessionLocal()
    try:
        existing = get_user_by_user_id(db, user_id)
        if existing:
            print(f"Teacher user '{user_id}' already exists (email={existing.email}).")
            return

        user = create_user(db, user_id=user_id, name=name, email=email, password=password, is_teacher=True)
        print(f"Created teacher user: {user.user_id} (email={user.email})")
    finally:
        db.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--user_id", default="teacher01")
    parser.add_argument("--name", default="Teacher One")
    parser.add_argument("--email", default="teacher01@example.com")
    parser.add_argument("--password", default="teacherpass")
    args = parser.parse_args()
    main(args.user_id, args.name, args.email, args.password)
