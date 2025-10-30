'''
attendance.py ~ Các dịch vụ xử lý logic của điểm danh (attendance) và nhật ký nhận diện

Các hàm:
- request_attendance() ~ Tạo phiên điểm danh mới, tăng số hiệu phiên của khóa học
- mark_late() ~ Đánh dấu một sinh viên trễ trong phiên điểm danh
- confirm_recognition() ~ Xác nhận một mục nhận diện khuôn mặt
'''
# attendance.py - cần quyền tạo, cập nhật phiên điểm danh và nhật ký nhận diện
from sqlalchemy.orm import Session
from app.models.attendance_session import AttendanceSession
from app.models.course import Course
from app.models.user import User
from app.models.recognition_log import RecognitionLog
import logging
from datetime import datetime

# Tạo phiên điểm danh mới cho một khóa học
def request_attendance(db: Session, course_id: str, mode: str = 'student_self') -> AttendanceSession:
    course = db.query(Course).filter(Course.course_id == course_id).first()
    if not course:
        raise ValueError('Course not found')
    try:
        course.current_session = (course.current_session or 0) + 1
        db.add(course)
        db.flush()
        session_number = course.current_session

        # avoid duplicates: if a session row for this course/session exists, return it
        exist = db.query(AttendanceSession).filter(AttendanceSession.course_id == course_id, AttendanceSession.session_number == session_number).first()
        if exist:
            # ensure course is committed
            try:
                db.commit()
            except Exception:
                db.rollback()
            db.refresh(exist)
            return exist

        sess = AttendanceSession(
            course_id=course_id, 
            session_number=session_number, 
            mode=mode
        )
        db.add(sess)
        db.commit()
        db.refresh(sess)
        return sess
    except Exception:
        db.rollback()
        logging.exception('Failed to create attendance session')
        raise

# Đánh dấu trễ cho một sinh viên trong một phiên điểm danh
def mark_late(db: Session, user_id: str, course_id: str, session_number: int, approver_id: str | None = None):
    try:
        rl = db.query(RecognitionLog).filter(
            RecognitionLog.user_id == user_id, 
            RecognitionLog.course_id == course_id, 
            RecognitionLog.session_number == session_number
        ).order_by(RecognitionLog.id.desc()).first()
        if not rl:
            # Tạo 1 nhật ký nhận diện thủ công nếu không tìm thấy
            rl = RecognitionLog(
                user_id=user_id, 
                course_id=course_id, 
                session_number=session_number, 
                confidence=0.0, 
                status='manual'
            )

            db.add(rl)
            db.flush()
        rl.attendance_status = 'late'
        if approver_id:
            rl.approved_by = approver_id
        db.add(rl)
        db.commit()
        db.refresh(rl)
        return rl
    except Exception:
        db.rollback()
        logging.exception('Đánh dấu trễ thất bại')
        raise


# Xác nhận một mục nhận diện
def confirm_recognition(db: Session, log_id: int | None = None, user_id: str | None = None, course_id: str | None = None, session_number: int | None = None, approver_id: str | None = None):
    try:
        rl = None
        if log_id:
            rl = db.query(RecognitionLog).filter(RecognitionLog.id == log_id).first()
        else:
            if not (user_id and course_id and session_number is not None):
                raise ValueError('Provide either log_id or (user_id, course_id, session_number)')
            rl = db.query(RecognitionLog).filter(
                RecognitionLog.user_id == user_id, 
                RecognitionLog.course_id == course_id, 
                RecognitionLog.session_number == session_number
            ).order_by(RecognitionLog.id.desc()).first()

        if not rl:
            if approver_id:
                rl = RecognitionLog(user_id=user_id, course_id=course_id, session_number=session_number, confidence=1.0, status='manual')
                db.add(rl)
                db.flush()
            else:
                raise ValueError('Không tìm thấy nhật ký nhận diện')

        rl.attendance_status = 'on_time'
        if approver_id:
            rl.approved_by = approver_id
        db.add(rl)
        db.commit()
        db.refresh(rl)
        return rl
    except Exception:
        db.rollback()
        logging.exception('Xác nhận nhận diện thất bại')
        raise


# Cập nhật trạng thái của phiên điểm danh
def update_session_status(db: Session, course_id: str | None = None, session_number: int | None = None, session_id: int | None = None, status: str | None = None):
    if not status:
        raise ValueError('status is required')
    try:
        q = db.query(AttendanceSession)
        if session_id is not None:
            sess = q.filter(AttendanceSession.id == session_id).first()
        else:
            if not (course_id and session_number is not None):
                raise ValueError('Provide session_id or (course_id and session_number)')
            sess = q.filter(AttendanceSession.course_id == course_id, AttendanceSession.session_number == session_number).first()

        if not sess:
            raise ValueError('Attendance session not found')

        sess.status = status
        db.add(sess)
        db.commit()
        db.refresh(sess)
        return sess
    except Exception:
        db.rollback()
        logging.exception('Failed to update attendance session status')
        raise


# End current ongoing session (if any) and create the next session for the course.
def rotate_session(db: Session, course_id: str, mode: str = 'student_self'):
    """If there is an ongoing session for the course, end it (set ended_at, status='ended'),
    then create a new attendance session and increment course.current_session. If there is no
    ongoing session, create (start) a new one.
    Returns a dict with keys: action ('started' or 'rotated'), 'ended' (AttendanceSession or None), 'created' (AttendanceSession)
    """
    try:
        course = db.query(Course).filter(Course.course_id == course_id).with_for_update().first()
        if not course:
            raise ValueError('Course not found')

        # find ongoing session (status == 'ongoing')
        ongoing = db.query(AttendanceSession).filter(AttendanceSession.course_id == course_id, AttendanceSession.status == 'ongoing').order_by(AttendanceSession.id.desc()).first()

        if not ongoing:
            # start a new session
            created = request_attendance(db, course_id, mode=mode)
            return {'action': 'started', 'ended': None, 'created': created}

        # end the ongoing session only (do not auto-create the next session)
        ongoing.ended_at = datetime.utcnow()
        ongoing.status = 'ended'
        db.add(ongoing)
        db.commit()
        db.refresh(ongoing)
        return {'action': 'ended', 'ended': ongoing}
    except Exception:
        db.rollback()
        logging.exception('Failed to rotate attendance session')
        raise
