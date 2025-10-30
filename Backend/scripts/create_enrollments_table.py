"""Create the enrollments table only (safe, idempotent).

Usage: run this from project root (d:\DeepFaceApp\Backend) or it will add the project root to sys.path.
    python .\scripts\create_enrollments_table.py

This will call Enrollment.__table__.create(checkfirst=True) so it won't error if the table already exists.
"""
import sys
from pathlib import Path

# Ensure project root on sys.path
project_root = str(Path(__file__).resolve().parents[1])
if project_root not in sys.path:
    sys.path.insert(0, project_root)

try:
    from app.database import engine
    from app.models.enrollments import Enrollment
except Exception as e:
    raise RuntimeError(f"Failed to import app modules: {e}")

def create_table():
    print("Creating enrollments table (if not exists)...")
    Enrollment.__table__.create(bind=engine, checkfirst=True)
    print("Done.")

if __name__ == '__main__':
    create_table()
