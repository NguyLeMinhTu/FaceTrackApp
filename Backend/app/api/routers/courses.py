'''
courses.py ~ Các endpoints (routers) CRUD cho khóa học, đăng ký học viên, điểm danh, báo cáo

Các endpoints:
- POST /api/v1/courses ~ Tạo khóa học mới (chỉ giáo viên)
- GET /api/v1/courses ~ Liệt kê khóa học
- GET /api/v1/courses/{course_id} ~ Lấy thông tin khóa học
- PUT /api/v1/courses/{course_id} ~ Cập nhật khóa học
- DELETE /api/v1/courses/{course_id} ~ Xóa khóa học
- POST /api/v1/courses/{course_id}/enroll ~ Đăng ký sinh viên vào khóa học
- POST /api/v1/courses/{course_id}/start-attendance ~ Bắt đầu phiên điểm danh
- GET /api/v1/courses/{course_id}/report ~ Tải báo cáo điểm danh dưới dạng Excel
'''
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from sqlalchemy import func
import io
import pandas as pd
from urllib.parse import quote
from app.dependencies import get_db, get_teacher_user, get_current_user
from app.schemas.course import CourseCreate
from app.schemas.course import CourseOut, CourseUpdate
from app.services import user as user_service
from app.services import course as course_service
from app.services import enrollment as enrollment_service
from app.schemas.user import UserOut
from uuid import uuid4
import logging
from app.models.face_encoding import FaceEncoding
from app.models.user import User
from app.models.recognition_log import RecognitionLog
from app.schemas.attendance import AttendanceStatusUpdate, AttendanceSessionOut
from app.services import attendance as attendance_service
from app.models.attendance_session import AttendanceSession
from datetime import datetime
from app.services.report import generate_course_report_excel
from app.services.report import io as _io
import os
from fastapi import UploadFile, File

# Router cho các endpoint liên quan đến khóa học
router = APIRouter(prefix="/api/v1", tags=["courses"])

# Tạo khóa học mới (chỉ giáo viên mới có quyền)
@router.post("/courses", status_code=status.HTTP_201_CREATED)
def create_course(payload: CourseCreate, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    #  Nếu người dùng hiện tại không phải là giáo viên, trả về lỗi 403
    if not current_user.is_teacher:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, 
            detail="Chỉ giáo viên mới có quyền tạo khóa học"
        )
    try:
        course = course_service.create_course(
            db,
            payload,
            teacher_id=current_user.user_id
        )
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, 
            detail=str(e)
        )
    return {
        "course_id": course.course_id, 
        "message": "Khóa học đã được tạo thành công"
    }

#  Hàm đăng ký học viên vào khóa học (chỉ giáo viên của khóa học mới có quyền)
@router.post("/courses/{course_id}/enroll")
def enroll_student(course_id: str, payload: dict, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    # Chỉ giáo viên của khóa học mới có quyền đăng ký học viên
    course = db.query(course_service.Course).filter(course_service.Course.course_id == course_id).first()

    # Kiểm tra quyền
    if not course:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, 
            detail="Không tìm thấy khóa học"
        )
    
    # Chỉ giáo viên của khóa học mới có quyền đăng ký học viên
    if not current_user.is_teacher or current_user.user_id != course.teacher_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, 
            detail="Chỉ giáo viên của khóa học mới có quyền đăng ký học viên"
        )

    # Lấy user_id từ payload
    user_id = payload.get("user_id")
    if not user_id:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, 
            detail="user_id là bắt buộc"
        )

    res = enrollment_service.create_enrollment(db, user_id, course_id)
    # Nếu có lỗi, trả về mã lỗi và thông báo tương ứng
    if res.get("error") == "student_not_found":
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Không tìm thấy học viên"
        )
    # Nếu có lỗi, trả về mã lỗi và thông báo tương ứng
    if res.get("error") == "course_not_found":
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Không tìm thấy khóa học"
        )
    # Nếu có lỗi chung, trả về mã lỗi và thông báo tương ứng
    if res.get("error"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, 
            detail=res.get("error")
        )

    return {
        "message": "Đăng ký học viên thành công",
        "note": res.get("note")
    }


# Liệt kê tất cả các khóa học
@router.get("/courses", response_model=list[CourseOut])
def list_all_courses(db: Session = Depends(get_db)):
    # Trả về danh sách tất cả các khóa học
    return course_service.list_courses(db)


# lấy thông tin chi tiết của một khóa học theo ID
@router.get("/courses/{course_id}", response_model=CourseOut)
def get_course(course_id: str, db: Session = Depends(get_db)):
    course = course_service.get_course_by_id(db, course_id)
    # Nếu không tìm thấy khóa học, trả về lỗi 404
    if not course:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, 
            detail="Không tìm thấy khóa học"
        )
    return course


# Liệt kê tất cả học viên trong một khóa học (chỉ giáo viên của khóa học mới có quyền)
@router.get('/courses/{course_id}/students', response_model=list[UserOut])
def list_course_students(course_id: str, db: Session = Depends(get_db), _=Depends(get_teacher_user)):
    students = enrollment_service.list_students(db, course_id)

    # Xem nhật ký để ghi lại danh sách sinh viên trả về
    try:
        logger = logging.getLogger(__name__)
        uids = [getattr(s, 'user_id', None) for s in students]
        logger.info('list_course_students: course_id=%s returned %d students: %s', course_id, len(students), uids)
    except Exception as e:
        return {
            "message": str(e)
        }

    try:
        encs = db.query(
            FaceEncoding.user_id, 
            FaceEncoding.image_path, 
            FaceEncoding.created_at
        ).filter(FaceEncoding.user_id.in_(uids)).order_by(FaceEncoding.user_id, FaceEncoding.created_at.desc()).all()

        # Xây dựng bản đồ user_id -> last_image
        last_map = {}
        for e in encs:
            uid = getattr(e, 'user_id', None)
            if uid and uid not in last_map:
                last_map[uid] = getattr(e, 'image_path', None)

        # Chuyển đổi các đối tượng mô hình SQLAlchemy thành các đối tượng giống dict với các thuộc tính bổ sung.
        enriched = []
        for s in students:
            try:
                setattr(s, 'has_face', bool(last_map.get(getattr(s, 'user_id', None))))
                setattr(s, 'last_face_image', last_map.get(getattr(s, 'user_id', None)))
            except Exception as e:
                print(f'Lỗi: {e}')
                print(f'Thông tin sinh viên: {s}')
            enriched.append(s)

        # Safely serialize enriched students to avoid pydantic ResponseValidationError
        safe_results = []
        import re
        for u in enriched:
            try:
                if hasattr(UserOut, 'model_validate'):
                    out = UserOut.model_validate(u).model_dump()
                else:
                    out = UserOut.from_orm(u).dict()
            except Exception:
                # sanitize email and build fallback dict
                try:
                    user_id = getattr(u, 'user_id', '') or ''
                    raw_email = (getattr(u, 'email', None) or '').strip()
                    if raw_email and '@' in raw_email:
                        local, domain = raw_email.split('@', 1)
                        local_clean = re.sub(r'[^A-Za-z0-9._%+-]', '', local)
                        if not local_clean:
                            local_clean = re.sub(r'[^A-Za-z0-9]', '', user_id) or user_id or 'user'
                        domain = domain or 'student.nctu.edu.vn'
                        email = f"{local_clean}@{domain}"
                    else:
                        lid = re.sub(r'[^A-Za-z0-9]', '', user_id) or 'user'
                        email = f"{lid}@student.nctu.edu.vn"
                except Exception:
                    email = f"{getattr(u, 'user_id', 'user')}@student.nctu.edu.vn"

                out = {
                    'user_id': getattr(u, 'user_id', ''),
                    'name': getattr(u, 'name', '') or getattr(u, 'user_id', ''),
                    'email': email,
                    'is_teacher': bool(getattr(u, 'is_teacher', False)),
                    'is_active': bool(getattr(u, 'is_active', True)),
                    'phone': getattr(u, 'phone', None),
                    'class_id': getattr(u, 'class_id', None),
                    'department': getattr(u, 'department', None),
                    'has_face': getattr(u, 'has_face', False),
                    'last_face_image': getattr(u, 'last_face_image', None),
                }

            safe_results.append(out)

        return safe_results
    except Exception:
        # Nếu bất cứ điều gì thất bại, quay lại trả về danh sách sinh viên thuần túy
        return students

# Cập nhật thông tin khóa học (chỉ giáo viên của khóa học mới có quyền)
@router.put("/courses/{course_id}", response_model=CourseOut)
def update_course(course_id: str, payload: CourseUpdate, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    course = course_service.get_course_by_id(db, course_id)

    # Kiểm tra khoá học 
    if not course:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, 
            detail="Khóa học không tồn tại"
        )
    
    # Chỉ giáo viên của khóa học mới có quyền cập nhật
    if not current_user.is_teacher or current_user.user_id != course.teacher_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, 
            detail="Chỉ giáo viên của khóa học mới có quyền cập nhật khóa học"
        )
    
    data = payload.dict(exclude_unset=True)
    updated = course_service.update_course(db, course, data)
    return updated

# Xóa khóa học (chỉ giáo viên của khóa học mới có quyền)
@router.delete("/courses/{course_id}")
def delete_course(course_id: str, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    course = course_service.get_course_by_id(db, course_id)

    # Kiểm tra quyền
    if not course:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, 
            detail="Khóa học không tồn tại"
        )
    
    # Chỉ giáo viên của khóa học mới có quyền xóa
    if not current_user.is_teacher or current_user.user_id != course.teacher_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, 
            detail="Chỉ giáo viên của khóa học mới có quyền xóa khóa học"
        )
    course_service.delete_course(db, course)
    return {"message": "Khóa học đã được xóa thành công"}

# Yêu cầu phiên điểm danh mới cho một khóa học (chỉ giáo viên của khóa học mới có quyền)
@router.post("/courses/{course_id}/request-attendance")
def request_attendance(course_id: str, db: Session = Depends(get_db), current_user=Depends(get_current_user), debug: bool = False):
    course = course_service.get_course_by_id(db, course_id)
    if not course:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, 
            detail="Khóa học không tồn tại"
            )

    # Chỉ giáo viên của khóa học mới có quyền yêu cầu điểm danh
    if not current_user.is_teacher or current_user.user_id != course.teacher_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, 
            detail="Chỉ giáo viên của khóa học mới có quyền yêu cầu điểm danh"
        )

    # Kiểm tra giới hạn số phiên nếu được đặt (>0 có nghĩa là giới hạn)
    next_session = (course.current_session or 0) + 1
    if course.num_sessions and course.num_sessions > 0 and next_session > course.num_sessions:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, 
            detail="Khóa học không còn phiên nào để điểm danh"
        )

    # Create an attendance session record (this will increment course.current_session)
    try:
        sess = attendance_service.request_attendance(db, course_id)
    except Exception as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))

    # Lấy danh sách học viên đã đăng ký
    students = enrollment_service.list_students(db, course_id)

    logger = logging.getLogger(__name__)
    try:
        uids = [getattr(s, 'user_id', None) for s in students]
        logger.info(
            'request_attendance: course=%s next_session=%s students_count=%d uids=%s', 
            course_id, 
            next_session, 
            len(uids), 
            uids
        )
    except Exception as e:
        return {
            f"message": {str(e)}
        }


    appended = 0
    errors: list[dict] = []
    per_user: list[dict] = []


    for s in students:
        uid = getattr(s, 'user_id', None)
        if not uid:
            per_user.append({
                "user": None, 
                "status": "skipped", 
                "reason": "no user_id attribute"
            })
            continue
        try:
            # Khóa dòng người dùng để tránh ghi đè đồng thời
            user = db.query(User).filter(User.user_id == uid).with_for_update().first()
            if not user:
                per_user.append({
                    "user": uid, 
                    "status": "not_found"
                })
                continue

            existing_notifs = user.notifications or []
            dup_found = False
            try:
                for n in existing_notifs:
                    if (str(n.get('course_id') or '') == str(course.course_id)):
                        s_val = n.get('session') if 'session' in n else n.get('session_number') if 'session_number' in n else None
                        try:
                            if s_val is not None and int(s_val) == int(next_session):
                                dup_found = True
                                break
                        except Exception:
                            continue
            except Exception:
                dup_found = False
            if dup_found:
                per_user.append({"user": uid, "status": "exists"})
                continue

            # xây dựng một đối tượng thông báo mới cho mỗi người dùng để đảm bảo id/dấu thời gian duy nhất
            # use session number from created session (sess)
            notif_obj = {
                "id": str(uuid4()),
                "message": f"Yêu cầu điểm danh buổi {getattr(sess, 'session_number', next_session)} cho khóa {course.name}",
                "course_id": course.course_id,
                "session_number": getattr(sess, 'session_number', next_session),
                "session": getattr(sess, 'session_number', next_session),
                "read": False,
                "created_at": __import__('datetime').datetime.utcnow().isoformat() + 'Z'
            }
            current = user.notifications or []
            current.append(notif_obj)
            user.notifications = current
            db.add(user)
            db.commit()
            db.refresh(user)
            appended += 1
            per_user.append({"user": uid, "status": "updated"})
        except Exception as e:
            db.rollback()
            err = str(e)
            errors.append({"user": uid, "error": err})
            per_user.append({"user": uid, "status": "error", "error": err})

    
    if debug:
        return {
            "message": f"Đã yêu cầu điểm danh cho buổi {getattr(sess, 'session_number', next_session)}",
            "session_number": getattr(sess, 'session_number', next_session),
            "notified": appended,
            "per_user": per_user,
            "errors": errors,
        }

    return {
        "message": f"Đã yêu cầu điểm danh cho buổi {getattr(sess, 'session_number', next_session)}",
        "session_number": getattr(sess, 'session_number', next_session),
        "notified": appended,
    }


# Endpoint để cập nhật trạng thái của phiên điểm danh (chỉ giáo viên của khóa học)
@router.put("/courses/{course_id}/sessions/{session_number}/status", response_model=AttendanceSessionOut)
def update_session_status(course_id: str, session_number: int, payload: AttendanceStatusUpdate, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    course = course_service.get_course_by_id(db, course_id)
    if not course:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Khóa học không tồn tại")
    if not current_user.is_teacher or current_user.user_id != course.teacher_id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Chỉ giáo viên của khóa học mới có quyền cập nhật trạng thái phiên điểm danh")

    try:
        sess = course_service.update_attendance_session_status(db, course_id=course_id, session_number=session_number, status=payload.status)
    except Exception as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))

    return sess


# Toggle/rotate session: if no ongoing -> start new; if ongoing -> end it and start next
@router.post("/courses/{course_id}/sessions/toggle")
def toggle_session(course_id: str, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    course = course_service.get_course_by_id(db, course_id)
    if not course:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Khóa học không tồn tại")
    if not current_user.is_teacher or current_user.user_id != course.teacher_id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Chỉ giáo viên của khóa học mới có quyền thao tác phiên điểm danh")

    try:
        from app.services import attendance as attendance_service
        res = attendance_service.rotate_session(db, course_id)
    except Exception as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))

    # return a compact summary
    return {
        'action': res.get('action'),
        'ended_session_number': getattr(res.get('ended'), 'session_number', None) if res.get('ended') else None,
        'message': f"Đã kết thúc buổi {getattr(res.get('ended'), 'session_number', None)}" if res.get('ended') else None
    }

# Đảm bảo mọi học viên đã đăng ký đều có thông báo cho tất cả các phiên điểm danh đến hiện tại của khóa học
@router.post("/courses/{course_id}/resend-missing-notifications")
def resend_missing_notifications(course_id: str, db: Session = Depends(get_db), current_user=Depends(get_current_user)):

    # Chỉ giáo viên của khóa học mới có quyền
    course = course_service.get_course_by_id(db, course_id)
    if not course:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, 
            detail="Khóa học không tồn tại"
        )
    if not current_user.is_teacher or current_user.user_id != course.teacher_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, 
            detail="Chỉ giáo viên của khóa học mới có quyền thực hiện hành động này"
        )
    
    # Chỉ giáo viên của khóa học mới có quyền
    raise HTTPException(
        status_code=status.HTTP_410_GONE, 
        detail="Gửi lại thông báo bị vô hiệu hóa. Sử dụng các script bảo trì nếu cần."
    )
    

# Yêu cầu gửi lại thông báo cho tất cả học viên đã đăng ký (chỉ giáo viên của khóa học mới có quyền)
@router.post("/courses/{course_id}/force-notifications")
def force_notifications(course_id: str, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    raise HTTPException(
        status_code=status.HTTP_410_GONE, 
        detail="Gửi lại thông báo bị vô hiệu hóa. Sử dụng các script bảo trì nếu cần."
        )

# Đã xóa:
#    """Deprecated: powerful admin operation removed to avoid accidental mass writes.   
@router.get('/courses/{course_id}/export-attendance')
def export_attendance_report(course_id: str, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    course = course_service.get_course_by_id(db, course_id)
    if not course:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, 
            detail="Khóa học không tồn tại"
        )
    if not current_user.is_teacher or current_user.user_id != course.teacher_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, 
            detail="Chỉ giáo viên của khóa học mới có quyền xuất báo cáo điểm danh"
        )

    # Determine number of sessions (n)
    n = 0
    if getattr(course, 'num_sessions', None) and course.num_sessions > 0:
        n = int(course.num_sessions)
    else:
        # fallback: infer max session_number from recognition logs or attendance_sessions
        try:
            max_sn = db.query(func.max(RecognitionLog.session_number)).filter(RecognitionLog.course_id == course_id).scalar()
            if max_sn:
                n = int(max_sn)
        except Exception:
            n = 0

    if n <= 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, 
            detail="Không thể xác định số buổi học cho khóa học này")

    # Get enrolled students
    students = enrollment_service.list_students(db, course_id)
    uids = [getattr(s, 'user_id', None) for s in students if getattr(s, 'user_id', None)]

    # Query recognition logs for these students and course
    from app.models.recognition_log import RecognitionLog
    # Include status and confidence so we can infer 'on_time' for auto logs when attendance_status is NULL
    logs = db.query(
        RecognitionLog.user_id,
        RecognitionLog.session_number,
        RecognitionLog.attendance_status,
        RecognitionLog.status,
        RecognitionLog.confidence
    ).filter(
        RecognitionLog.course_id == course_id,
        RecognitionLog.user_id.in_(uids)
    ).all()

    att_map = {}
    for user_id, session_number, attendance_status, rl_status, confidence in logs:
        try:
            key = (user_id, int(session_number) if session_number is not None else None)
            # resolve attendance: explicit attendance_status takes precedence
            resolved = attendance_status
            # if explicit attendance_status missing, infer 'on_time' for auto recognitions with positive confidence
            if not resolved:
                try:
                    if rl_status == 'auto' and confidence and float(confidence) > 0:
                        resolved = 'on_time'
                except Exception:
                    resolved = None

            # prefer 'on_time' if any existing entry was on_time
            prev = att_map.get(key)
            if prev == 'on_time':
                continue
            att_map[key] = resolved
        except Exception:
            continue

    def name_sort_key(student):
        name = (getattr(student, 'name', '') or '').strip()
        if not name:
            return ('', '')
        parts = name.split()
        last = parts[-1]
        rest = ' '.join(parts[:-1])
        return (last.lower(), rest.lower())

    sorted_students = sorted(students, key=name_sort_key)

    rows = []
    idx = 1
    for s in sorted_students:
        uid = getattr(s, 'user_id', '')
        name = getattr(s, 'name', '')
        row = {'STT': idx, 'Mã sinh viên': uid, 'Tên': name}
        for i in range(1, n+1):
                status = att_map.get((uid, i))
                # treat both 'on_time' and 'late' as present in the export
                row[f'Buổi {i}'] = 'x' if status in ('on_time', 'late') else ''
        rows.append(row)
        idx += 1

    df = pd.DataFrame(rows)
    output = io.BytesIO()
    with pd.ExcelWriter(output, engine='openpyxl') as writer:
        df.to_excel(writer, index=False, sheet_name='attendance')
    output.seek(0)

    # Build Content-Disposition with ASCII fallback and RFC5987 encoded UTF-8 filename
    # ASCII-safe fallback: replace non-ascii characters with '_' for the simple filename
    raw_filename = f"DanhSachDiemDanh_{course.name}.xlsx"
    try:
        ascii_filename = raw_filename.encode('ascii', errors='replace').decode('ascii')
    except Exception:
        ascii_filename = 'attendance.xlsx'

    # RFC5987 percent-encode the UTF-8 filename
    filename_star = quote(raw_filename, safe='')
    content_disposition = f"attachment; filename=\"{ascii_filename}\"; filename*=UTF-8''{filename_star}"

    return StreamingResponse(
        output,
        media_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        headers={
            'Content-Disposition': content_disposition
        }
    )


# Teacher-only: detailed session report with metadata + attendance aggregates
@router.get('/courses/{course_id}/sessions/{session_number}/details')
def session_details(course_id: str, session_number: int, db: Session = Depends(get_db), _=Depends(get_teacher_user)):
    """Return session details and attendance summary for a given course/session.

    Response fields:
      - session_number
      - created_at (started_at)
      - period_order (if present in metadata)
      - room (if present in metadata)
      - lecture_content (if present in metadata)
      - present_count
      - absent_count
      - absent_students (list of names)
      - teacher_feedback (if present in metadata)
    """
    # verify course exists
    course = course_service.get_course_by_id(db, course_id)
    if not course:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail='Course not found')

    # load session row if exists (may be null if only recognition logs present)
    sess = db.query(attendance_service.AttendanceSession).filter(attendance_service.AttendanceSession.course_id == course_id, attendance_service.AttendanceSession.session_number == session_number).first()
    # fallback to recognition logs to get started_at if missing
    started_at = getattr(sess, 'started_at', None) if sess else None

    # collect metadata fields (safely)
    metadata = None
    if sess:
        try:
            metadata = getattr(sess, 'metadata_', None) or {}
        except Exception:
            metadata = {}

    period_order = metadata.get('period') if isinstance(metadata, dict) else None
    room = metadata.get('room') if isinstance(metadata, dict) else None
    lecture_content = metadata.get('lecture_content') if isinstance(metadata, dict) else metadata.get('content') if isinstance(metadata, dict) else None
    teacher_feedback = metadata.get('teacher_feedback') if isinstance(metadata, dict) else None

    # get enrolled students (user objects)
    students = enrollment_service.list_students(db, course_id)
    student_map = {getattr(s, 'user_id', None): s for s in students if getattr(s, 'user_id', None)}

    # get latest recognition log per user for this session (if any)
    from app.models.recognition_log import RecognitionLog
    q = db.query(RecognitionLog.user_id, RecognitionLog.attendance_status, RecognitionLog.status, RecognitionLog.confidence).filter(
        RecognitionLog.course_id == course_id,
        RecognitionLog.session_number == session_number
    ).order_by(RecognitionLog.user_id, RecognitionLog.id.desc())

    # We'll build a map user_id -> resolved status
    resolved = {}
    try:
        rows = q.all()
        for user_id, attendance_status, rl_status, confidence in rows:
            if not user_id:
                continue
            if user_id in resolved:
                continue
            st = attendance_status
            if not st:
                try:
                    if rl_status == 'auto' and confidence and float(confidence) > 0:
                        st = 'on_time'
                except Exception:
                    st = None
            resolved[user_id] = st or 'absent'
    except Exception:
        resolved = {}

    present_ids = [uid for uid, st in resolved.items() if st in ('on_time', 'late')]
    present_count = len(present_ids)

    # compute absent students (enrolled but not present)
    enrolled_ids = list(student_map.keys())
    absent_ids = [uid for uid in enrolled_ids if uid not in present_ids]
    absent_count = len(absent_ids)
    absent_students = [getattr(student_map.get(uid), 'name', uid) for uid in absent_ids]

    return {
        'session_number': session_number,
        'created_at': started_at.isoformat() if started_at else None,
        'period_order': period_order,
        'room': room,
        'lecture_content': lecture_content,
        'present_count': present_count,
        'absent_count': absent_count,
        'absent_students': absent_students,
        'teacher_feedback': teacher_feedback
    }



# Export the session-report Excel for a course (teacher-only)
@router.get('/courses/{course_id}/export-report')
def export_course_report(course_id: str, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    course = course_service.get_course_by_id(db, course_id)
    if not course:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail='Course not found')
    if not current_user.is_teacher or current_user.user_id != course.teacher_id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail='Only teacher may export report')

    # check for uploaded template
    template_dir = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), 'storage', 'report_templates')
    os.makedirs(template_dir, exist_ok=True)
    template_path = os.path.join(template_dir, f"{course_id}.xlsx")
    if os.path.exists(template_path):
        output = generate_course_report_excel(db, course_id, template_path=template_path)
    else:
        output = generate_course_report_excel(db, course_id)

    raw_filename = f"{course.name}_report.xlsx"
    try:
        ascii_filename = raw_filename.encode('ascii', errors='replace').decode('ascii')
    except Exception:
        ascii_filename = 'report.xlsx'
    from urllib.parse import quote
    filename_star = quote(raw_filename, safe='')
    content_disposition = f"attachment; filename=\"{ascii_filename}\"; filename*=UTF-8''{filename_star}"

    return StreamingResponse(output, media_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', headers={
        'Content-Disposition': content_disposition
    })


@router.post('/courses/{course_id}/sessions/{session_number}/regenerate-report')
def regenerate_course_report(course_id: str, session_number: int, db: Session = Depends(get_db), current_user=Depends(get_current_user), debug: bool = False):
    # A convenience endpoint which regenerates (and returns) the course report after a metadata change
    course = course_service.get_course_by_id(db, course_id)
    if not course:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail='Course not found')
    if not current_user.is_teacher or current_user.user_id != course.teacher_id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail='Only teacher may regenerate report')

    # regenerate and stream back
    # use template if present
    template_dir = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), 'storage', 'report_templates')
    os.makedirs(template_dir, exist_ok=True)
    template_path = os.path.join(template_dir, f"{course_id}.xlsx")
    # If debug flag is set, return the computed rows as JSON for inspection
    if debug:
        from app.services.report import get_course_report_rows
        sessions_sorted, rows = get_course_report_rows(db, course_id, session_numbers=[session_number])
        return {
            'sessions': sessions_sorted,
            'rows': rows
        }

    if os.path.exists(template_path):
        output = generate_course_report_excel(db, course_id, template_path=template_path, session_numbers=[session_number])
    else:
        output = generate_course_report_excel(db, course_id, session_numbers=[session_number])
    raw_filename = f"{course.name}_report.xlsx"
    try:
        ascii_filename = raw_filename.encode('ascii', errors='replace').decode('ascii')
    except Exception:
        ascii_filename = 'report.xlsx'
    from urllib.parse import quote
    filename_star = quote(raw_filename, safe='')
    content_disposition = f"attachment; filename=\"{ascii_filename}\"; filename*=UTF-8''{filename_star}"

    return StreamingResponse(output, media_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', headers={
        'Content-Disposition': content_disposition
    })


@router.post('/courses/{course_id}/sessions/{session_number}/save-report')
def save_course_report(course_id: str, session_number: int, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    """Generate report and save into template path on server (create or overwrite). Returns JSON success."""
    course = course_service.get_course_by_id(db, course_id)
    if not course:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail='Course not found')
    if not current_user.is_teacher or current_user.user_id != course.teacher_id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail='Only teacher may save report')

    template_dir = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), 'storage', 'report_templates')
    os.makedirs(template_dir, exist_ok=True)
    path = os.path.join(template_dir, f"{course_id}.xlsx")

    # Generate workbook (if no template exists, generator will create a workbook)
    output = generate_course_report_excel(db, course_id, template_path=path if os.path.exists(path) else None, session_numbers=[session_number])

    try:
        with open(path, 'wb') as f:
            f.write(output.read())
    except Exception as e:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=str(e))

    return { 'message': 'report saved', 'path': path }



@router.post('/courses/{course_id}/upload-report-template')
def upload_report_template(course_id: str, file: UploadFile = File(...), db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    course = course_service.get_course_by_id(db, course_id)
    if not course:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail='Course not found')
    if not current_user.is_teacher or current_user.user_id != course.teacher_id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail='Only teacher may upload template')

    template_dir = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), 'storage', 'report_templates')
    os.makedirs(template_dir, exist_ok=True)
    path = os.path.join(template_dir, f"{course_id}.xlsx")
    try:
        contents = file.file.read()
        with open(path, 'wb') as f:
            f.write(contents)
    finally:
        try:
            file.file.close()
        except Exception:
            pass

    return { 'message': 'template uploaded', 'path': path }


@router.get('/courses/{course_id}/report-template')
def get_report_template_info(course_id: str, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    """Return whether a report template exists for the course and its last modified time."""
    course = course_service.get_course_by_id(db, course_id)
    if not course:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail='Course not found')

    template_dir = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), 'storage', 'report_templates')
    path = os.path.join(template_dir, f"{course_id}.xlsx")
    exists = os.path.exists(path)
    modified = None
    if exists:
        try:
            modified = __import__('datetime').datetime.fromtimestamp(os.path.getmtime(path)).isoformat()
        except Exception:
            modified = None

    return {
        'exists': bool(exists),
        'path': path if exists else None,
        'modified_at': modified
    }



# Teacher-only: create or update metadata for a session
@router.put('/courses/{course_id}/sessions/{session_number}/metadata')
def set_session_metadata(course_id: str, session_number: int, payload: dict, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    """Create or update session metadata (teacher-only).

    Payload is a JSON object that will be merged into the session.metadata JSONB column.
    Special key: 'started_at' (ISO8601 string) will also update the session.started_at column if provided.
    """
    course = course_service.get_course_by_id(db, course_id)
    if not course:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail='Course not found')

    # only teacher of course may update
    if not current_user.is_teacher or current_user.user_id != course.teacher_id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail='Chỉ giáo viên của khóa học mới có quyền cập nhật metadata phiên')

    # find or create session row
    sess = db.query(AttendanceSession).filter(AttendanceSession.course_id == course_id, AttendanceSession.session_number == session_number).first()
    if not sess:
        sess = AttendanceSession(course_id=course_id, session_number=session_number)
        db.add(sess)
        db.flush()

    # merge metadata (avoid overriding started_at here)
    existing_meta = getattr(sess, 'metadata_', {}) or {}
    if not isinstance(existing_meta, dict):
        existing_meta = {}

    # copy payload to avoid mutating caller data
    meta_updates = {k: v for k, v in (payload or {}).items() if k != 'started_at'}
    existing_meta.update(meta_updates)
    sess.metadata_ = existing_meta

    # optionally update started_at column if provided as ISO string or timestamp
    if payload and 'started_at' in payload:
        val = payload.get('started_at')
        try:
            if isinstance(val, str):
                # accept 'Z' UTC
                if val.endswith('Z'):
                    val = val[:-1] + '+00:00'
                st = datetime.fromisoformat(val)
                sess.started_at = st
            elif isinstance(val, (int, float)):
                sess.started_at = datetime.utcfromtimestamp(float(val))
        except Exception:
            # ignore parse errors and keep existing started_at
            pass

    db.add(sess)
    db.commit()
    db.refresh(sess)

    return {
        'message': 'metadata updated',
        'session_number': sess.session_number,
        'started_at': sess.started_at.isoformat() if getattr(sess, 'started_at', None) else None,
        'metadata': sess.metadata_
    }
