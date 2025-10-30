'''
enrollment.py ~ Các dịch vụ xử lý logic của đăng ký học phần (enrollment)

Các hàm:
- create_enrollment() ~ Tạo đăng ký học phần cho sinh viên vào khóa học, kiểm tra ràng buộc single-course, ghi notifications
'''
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError
from app.models.enrollments import Enrollment
from app.models.course import Course
from app.models.user import User
import uuid
from datetime import datetime

# Tạo đăng ký học phần
def create_enrollment(db: Session, student_id: str, course_id: str):
    # xuy lý đăng ký học phần cho sinh viên vào một khóa học cụ thể
    student = db.query(User).filter(User.user_id == student_id).first()
    if not student:
        return {"error": "Sinh viên không tồn tại"}

    course = db.query(Course).filter(Course.course_id == course_id).first()
    if not course:
        return {"error": "Khóa học không tồn tại"}

    # Enforce: one student can belong to only one course (business rule)
    # First, check enrollments table for any existing enrollment for this student
    existing_any = db.query(Enrollment).filter(Enrollment.student_id == student_id).first()
    if existing_any:
        # if already enrolled in the same course, return already_enrolled
        if existing_any.course_id == course_id:
            return {"ok": True, "enrollment": existing_any, "note": "đăng ký rồi"}
        # otherwise, student belongs to another course -> prevent
        return {"error": "Sinh viên đã thuộc một khóa học khác"}

    # Also fallback-check user's class_id for consistency; if set, prevent
    if getattr(student, 'class_id', None):
        if student.class_id == course_id:
            existing = db.query(Enrollment).filter(
                Enrollment.student_id == student_id,
                Enrollment.course_id == course_id,
            ).first()
            if existing:
                return {"ok": True, "enrollment": existing, "note": "already_enrolled"}
        return {"error": "Sinh viên đã thuộc một khóa học khác"}

    # Determine enrolled_at_session: if course already in progress, record the session
    enrolled_at_session = None
    try:
        current_sess = int(getattr(course, "current_session", 0) or 0)
    except Exception:
        current_sess = 0
    if current_sess and current_sess > 0:
        enrolled_at_session = current_sess

    enrollment = Enrollment(student_id=student_id, course_id=course_id, enrolled_at_session=enrolled_at_session)
    db.add(enrollment)
    # assign class_id on user for single-course constraint
    student.class_id = course_id
    db.add(student)

    try:
        # Acquire row-level lock on the user to safely update JSONB notifications
        locked_student = (
            db.query(User)
            .with_for_update()
            .filter(User.user_id == student_id)
            .first()
        )

        # Build notification object
        notifs = list(locked_student.notifications) if locked_student.notifications else []
        session_info = f" từ buổi {enrolled_at_session}" if enrolled_at_session else ""
        course_name = getattr(course, "name", course.course_id)
        notif = {
            "id": str(uuid.uuid4()),
            "message": f"Bạn đã được thêm vào khóa học {course_name}{session_info}",
            "course_id": course.course_id,
            "session": enrolled_at_session,
            "read": False,
            "created_at": datetime.utcnow().isoformat() + "Z",
        }
        notifs.append(notif)
        locked_student.notifications = notifs
        db.add(locked_student)

        db.commit()
        db.refresh(enrollment)
        db.refresh(locked_student)
        return {"ok": True, "enrollment": enrollment}
    except IntegrityError:
        db.rollback()
        # already enrolled or unique constraint violated
        existing = db.query(Enrollment).filter(
            Enrollment.student_id == student_id,
            Enrollment.course_id == course_id,
        ).first()
        if existing:
            return {
                "ok": True,
                "enrollment": existing,
                "note": "already_enrolled",
            }
        return {"error": "integrity_error"}
    except Exception as e:
        # Catch-all: rollback and return the error for debugging
        db.rollback()
        return {"error": f"failed_to_create_enrollment: {str(e)}"}

def list_students(db: Session, course_id: str):
    """
        Trả về danh sách sinh viên đã đăng ký trong 1 khóa học
        Sử dụng bảng enrollments để tìm student_ids sau đó lấy các hàng User.
    """
    # Khoá học tồn tại không?
    course = db.query(Course).filter(Course.course_id == course_id).first()
    if not course:
        return []

    # First, collect students from enrollments (primary source)
    students_from_enroll = (
        db.query(User)
        .join(Enrollment, Enrollment.student_id == User.user_id)
        .filter(Enrollment.course_id == course_id)
        .all()
    )

    # Also include users that have class_id set to this course_id (some codepaths set class_id without creating an enrollment row)
    try:
        from sqlalchemy import or_
        # Subquery of enrollment student_ids
        enrolled_ids_subq = db.query(Enrollment.student_id).filter(Enrollment.course_id == course_id).subquery()
        students_union = (
            db.query(User)
            .filter(or_(User.user_id.in_(enrolled_ids_subq), User.class_id == course_id))
            .all()
        )
        # Use the union result which deduplicates users and covers both cases
        return students_union
    except Exception:
        # Fallback to the enroll-only list if anything goes wrong
        return students_from_enroll
