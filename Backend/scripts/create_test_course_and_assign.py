"""Create a test course and assign class_id to some students, then run backfill.

This is a dev helper: it will:
 - ensure project root is on sys.path
 - find or create a teacher user
 - create a course with course_id TEST101 if not exists
 - assign class_id=TEST101 to up to N student users (non-teachers) if they don't have class_id
 - call backfill_enrollments.backfill() to create enrollments

Run from project root:
    python .\scripts\create_test_course_and_assign.py
"""
import sys
from pathlib import Path

# ensure project root
project_root = str(Path(__file__).resolve().parents[1])
if project_root not in sys.path:
    sys.path.insert(0, project_root)

from app.database import SessionLocal
from app.models.user import User
from app.models.course import Course


def run(assign_count: int = 2):
    db = SessionLocal()
    try:
        # find an existing teacher
        teacher = db.query(User).filter(User.is_teacher == True).first()
        if not teacher:
            # create a teacher row (dev only)
            teacher = User(user_id="teacher_sys", name="Teacher Sys", email="teacher_sys@example.com", password="x", is_teacher=True)
            db.add(teacher)
            db.commit()
            db.refresh(teacher)
            print(f"Created teacher user: {teacher.user_id}")

        course_id = "TEST101"
        course = db.query(Course).filter(Course.course_id == course_id).first()
        if not course:
            course = Course(course_id=course_id, name="Test Course", teacher_id=teacher.user_id)
            db.add(course)
            db.commit()
            db.refresh(course)
            print(f"Created course: {course.course_id}")
        else:
            print(f"Course exists: {course.course_id}")

        # assign class_id to some student users
        students = db.query(User).filter(User.is_teacher == False).limit(assign_count).all()
        if not students:
            print("No student users found to assign class_id to. Exiting.")
            return

        updated = 0
        for s in students:
            if not s.class_id:
                s.class_id = course.course_id
                db.add(s)
                updated += 1

        if updated:
            db.commit()
            print(f"Assigned class_id={course.course_id} to {updated} students")
        else:
            print("No students needed class_id assignment")

        # run backfill
        try:
            from scripts.backfill_enrollments import backfill
            print("Running backfill...")
            backfill()
        except Exception as e:
            print("Failed to run backfill within script:", e)

    finally:
        db.close()


if __name__ == '__main__':
    run()
