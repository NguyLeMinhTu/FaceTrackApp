"""Backfill enrollments for users whose `class_id` is set but missing an Enrollment row.

Usage:
    python scripts\fix_enrollments_for_course.py CSDL1

This will create Enrollment rows for users where user.class_id == CSDL1 and there is no
corresponding enrollments entry. It will not modify users that already have an enrollment.
"""
import sys
from pathlib import Path

# When running this script directly from the scripts/ folder, Python's
# sys.path[0] will be the scripts/ folder, so sibling package `app` is not
# found. Ensure the project root (one level up) is on sys.path.
project_root = Path(__file__).resolve().parents[1]
if str(project_root) not in sys.path:
    sys.path.insert(0, str(project_root))

from app.database import SessionLocal
from app.models.user import User
from app.models.enrollments import Enrollment
from app.models.course import Course

def fix(course_id: str):
    db = SessionLocal()
    try:
        course = db.query(Course).filter(Course.course_id == course_id).first()
        if not course:
            print(f"Course {course_id} not found")
            return

        users = db.query(User).filter(User.class_id == course_id).all()
        print(f"Found {len(users)} users with class_id={course_id}")
        created = 0
        for u in users:
            exists = db.query(Enrollment).filter(Enrollment.student_id == u.user_id, Enrollment.course_id == course_id).first()
            if exists:
                continue
            e = Enrollment(student_id=u.user_id, course_id=course_id)
            db.add(e)
            created += 1

        if created:
            db.commit()
            print(f"Created {created} enrollment(s) for course {course_id}")
        else:
            print("No enrollments needed")
    except Exception as e:
        db.rollback()
        print("Error:", e)
    finally:
        db.close()


if __name__ == '__main__':
    if len(sys.argv) < 2:
        print("Usage: python scripts\\fix_enrollments_for_course.py <COURSE_ID>")
        sys.exit(1)
    fix(sys.argv[1])
