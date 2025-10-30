'''
course.py ~ Các dịch vụ (services) xử lý logic của khóa học (CRUD operations)

Các hàm:
- create_course() ~ Tạo khóa học mới
- get_course_by_id() ~ Lấy khóa học theo course_id
- list_courses() ~ Liệt kê tất cả khóa học (có pagination)
- update_course() ~ Cập nhật thông tin khóa học
- delete_course() ~ Xóa khóa học
- update_attendance_session_status() ~ Cập nhật trạng thái phiên điểm danh
'''
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError
from app.models.course import Course

# Tạo khóa học
def create_course(db: Session, payload, teacher_id: str = None):
    course = Course(
        course_id=payload.course_id,
        name=payload.name,
        teacher_id=teacher_id,
        start_date=payload.start_date if hasattr(payload, "start_date") else None,
        end_date=payload.end_date if hasattr(payload, "end_date") else None,
        num_sessions=getattr(payload, 'num_sessions', 0) or 0,
    )
    db.add(course)
    try:
        db.commit()
        db.refresh(course)
        return course
    except IntegrityError:
        db.rollback()
        raise

# Lấy khóa học theo ID
def get_course_by_id(db: Session, course_id: str):
    return db.query(Course).filter(Course.course_id == course_id).first()

# Liệt kê tất cả các khóa học
def list_courses(db: Session, offset: int = 0, limit: int = 100):
    return db.query(Course).offset(offset).limit(limit).all()

# Cập nhật thông tin khóa học
def update_course(db: Session, course: Course, data: dict):
    for k, v in data.items():
        if hasattr(course, k) and v is not None:
            setattr(course, k, v)
    db.add(course)
    db.commit()
    db.refresh(course)
    return course

# Xóa khóa học
def delete_course(db: Session, course: Course):
    db.delete(course)
    db.commit()
    return True


# Wrapper to update attendance session status via attendance service
def update_attendance_session_status(db: Session, course_id: str, session_number: int, status: str):
    from app.services import attendance as attendance_service
    return attendance_service.update_session_status(db, course_id=course_id, session_number=session_number, status=status)
