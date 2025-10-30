"""Backfill enrollments from users.class_id -> enrollments table.

Run this script after creating the enrollments table. It is idempotent and will skip
rows where course does not exist or enrollment already present.

This script ensures the repository root is on sys.path so `import app` works when
calling the script from any working directory.
"""
import sys
from pathlib import Path

# Ensure project root (one level above scripts/) is on sys.path
project_root = str(Path(__file__).resolve().parents[1])
if project_root not in sys.path:
    sys.path.insert(0, project_root)

try:
    from app.database import SessionLocal
    from app.models.user import User
    from app.models.course import Course
    from app.models.enrollments import Enrollment
except Exception as e:
    raise RuntimeError(f"Failed to import app modules. Ensure you run this script from the project or have dependencies installed. Original error: {e}")


def backfill():
    db = SessionLocal()
    try:
        # Diagnostic counts to help understand why nothing was inserted
        total_users = db.query(User).count()
        users_with_class = db.query(User).filter(User.class_id.isnot(None)).count()
        total_courses = db.query(Course).count()
        total_enrollments = db.query(Enrollment).count()

        print(f"DB diagnostic: users={total_users}, users_with_class_id={users_with_class}, courses={total_courses}, enrollments={total_enrollments}")

        if users_with_class == 0:
            print("No users with class_id found. Nothing to backfill.")
            return

        # show sample users with class_id
        sample = db.query(User).filter(User.class_id.isnot(None)).limit(10).all()
        print("Sample users with class_id (up to 10):")
        for u in sample:
            print(f" - user_id={u.user_id} class_id={u.class_id}")

        inserted = 0
        skipped = 0
        for u in db.query(User).filter(User.class_id.isnot(None)).all():
            course = db.query(Course).filter(Course.course_id == u.class_id).first()
            if not course:
                skipped += 1
                continue
            exists = db.query(Enrollment).filter(Enrollment.student_id == u.user_id, Enrollment.course_id == course.course_id).first()
            if exists:
                skipped += 1
                continue
            e = Enrollment(student_id=u.user_id, course_id=course.course_id)
            db.add(e)
            try:
                db.commit()
                inserted += 1
            except Exception:
                db.rollback()
                skipped += 1

        print(f"Backfill done. inserted={inserted} skipped={skipped}")
    finally:
        db.close()


if __name__ == '__main__':
    backfill()
