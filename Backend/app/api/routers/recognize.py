'''
recognize.py ~ Các endpoints (routers) nhận diện khuôn mặt, xử lý webhook camera

Các endpoints:
- POST /api/v1/recognize ~ Webhook nhận ảnh từ camera, chạy nhận diện, lưu nhật ký
- POST /api/v1/recognize/batch ~ Tải lên ảnh lớp học với nhiều khuôn mặt, xử lý hàng loạt
'''
from fastapi import APIRouter, Depends, File, UploadFile, HTTPException, status, Form
from sqlalchemy.orm import Session
from app.dependencies import get_db, get_current_user, get_teacher_user
from app.services import face_recognition
from app.services import detector
from app.models.recognition_log import RecognitionLog
from app.models.attendance_session import AttendanceSession
from app.services import attendance as attendance_service
import logging
from app.services.cloudinary_helper import upload_image, delete_image


router = APIRouter(prefix="/api/v1", tags=["recognize"])

@router.post('/recognize')
async def recognize_webhook(course_id: str = Form(...), camera_id: str = Form(None), session_number: int | None = Form(None), file: UploadFile = File(...), db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    """
    Sinh viên gửi ảnh để điểm danh. Chỉ nhận diện được sinh viên hiện tại đang login.
    
    Rules:
    - Nếu ảnh khớp với sinh viên khác (không phải current_user) → báo lỗi
    - Nếu ảnh khớp với current_user → thành công
    - Nếu ảnh không khớp ai → báo không tìm thấy
    """
    try:
        img = await file.read()
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Đọc file thất bại: {e}"
        )

    # Tải ảnh lên Cloudinary (nếu được cấu hình)
    public_id = None
    image_url = None
    try:
        up = upload_image(img, folder=f"recognize/{course_id}")
        image_url = up.get('url') if isinstance(up, dict) else None
        public_id = up.get('public_id') if isinstance(up, dict) else None
    except Exception:
        logging.exception('Image upload failed in recognize')
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail='Image upload failed')

    match = face_recognition.find_best_match(img, db)
    
    # ✅ SECURITY: Kiểm tra sinh viên - chỉ nhận diện được chính mình
    if match and match.get('user_id'):
        matched_user_id = match.get('user_id')
        current_user_id = current_user.user_id
        
        if matched_user_id != current_user_id:
            # Ảnh khớp với sinh viên khác → LỖI
            logging.warning(f"Security: User {current_user_id} tried to use another student's face ({matched_user_id}) for attendance")
            
            # Vẫn lưu log nhưng đánh dấu là lỗi
            try:
                rl = RecognitionLog(
                    user_id=None,  # Không ghi nhận user_id
                    course_id=course_id,
                    confidence=0.0,
                    location=None,
                    camera_id=camera_id,
                    image_path=image_url,
                    has_glasses=False,
                    is_spoofed=True,  # Đánh dấu là vô hiệu/giả mạo
                    status='rejected'
                )
                if session_number is not None:
                    rl.session_number = session_number
                db.add(rl)
                db.commit()
            except Exception:
                db.rollback()
                logging.exception("Failed to log security rejection")
            
            # Dọn dẹp ảnh
            try:
                if public_id:
                    delete_image(public_id)
            except Exception:
                pass
            
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Ảnh không khớp với tài khoản của bạn. Chỉ có thể điểm danh bằng gương mặt của chính bạn."
            )
        # ✅ Ảnh khớp với current_user → tiếp tục
    
    # Nếu không có match, match sẽ là None → không có vấn đề bảo mật

    # Ghi nhật ký nhận diện
    try:
        rl = RecognitionLog(
            user_id=(match.get('user_id') if match and match.get('user_id') == current_user.user_id else None),
            course_id=course_id,
            confidence=(match.get('confidence') if match else 0.0),
            location=None,
            camera_id=camera_id,
            image_path=image_url,
            has_glasses=False,
            is_spoofed=False,
            status='auto'
        )
        if session_number is not None:
            rl.session_number = session_number
        db.add(rl)
        db.commit()
        db.refresh(rl)

    except Exception:
        db.rollback()
        logging.exception("Viết nhật ký nhận diện thất bại")

        # Dọn dẹp ảnh đã tải lên nếu có
        try:
            if public_id:
                delete_image(public_id)
        except Exception:
            logging.exception('Dọn dẹp ảnh đã tải lên sau khi thất bại ghi DB không thành công')

        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, 
            detail="Viết nhật ký nhận diện thất bại"
        )

    # mark attendance: scaffold - create attendance session if not exists
    if session_number is not None:
        try:
            exist = db.query(AttendanceSession).filter(
                AttendanceSession.course_id == course_id, 
                AttendanceSession.session_number == session_number
            ).first()
            if not exist:
                s = AttendanceSession(
                    course_id=course_id, 
                    session_number=session_number
                )
                
                db.add(s)
                db.commit()
        except Exception:
            db.rollback()
            logging.exception("Tạo phiên điểm danh thất bại")

    return {
        "message": "Received", 
        "match": match
        }

# Giáo viên chỉ: tải lên ảnh lớp học có nhiều khuôn mặt, trả về danh sách khớp và tạo nhật ký.
@router.post('/recognize/class')
async def recognize_class(course_id: str = Form(...), session_number: int | None = Form(None), file: UploadFile = File(...), db: Session = Depends(get_db), _=Depends(get_teacher_user)):
    """Teacher-only: upload class photo containing multiple faces, return list of matches and create logs."""
    try:
        img = await file.read()
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, 
            detail=f"Đọc tệp thất bại: {e}")

    # upload image
    public_id = None
    image_url = None
    try:
        up = upload_image(img, folder=f"recognize/class/{course_id}")
        image_url = up.get('url') if isinstance(up, dict) else None
        public_id = up.get('public_id') if isinstance(up, dict) else None
    except Exception:
        logging.exception('Tải ảnh lên thất bại trong recognize/class')
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, 
            detail='Tải ảnh lên thất bại'
        )
    
    matches = []
    try:
        boxes = detector.detect_faces(img)
        logging.debug(f'Found {len(boxes)} face boxes in class image')

        # crop each box and run existing matcher
        import io
        from PIL import Image

        pil = Image.open(io.BytesIO(img)).convert('RGB')
        for (left, top, right, bottom) in boxes:
            crop = pil.crop((left, top, right, bottom))
            buf = io.BytesIO()
            crop.save(buf, format='JPEG')
            crop_bytes = buf.getvalue()

            m = face_recognition.find_best_match(crop_bytes, db)
            if m:
                m['bbox'] = {'left': left, 'top': top, 'right': right, 'bottom': bottom}
                matches.append(m)

    except ImportError:
        logging.debug('Đã bỏ qua trình phát hiện; quay lại khớp hình ảnh đơn')
        match = face_recognition.find_best_match(img, db)
        if match:
            matches = [match]
    except Exception:
        logging.exception('Phát hiện thất bại bất ngờ; quay lại khớp đơn')
        match = face_recognition.find_best_match(img, db)
        if match:
            matches = [match]

    # Tạo nhật ký cho các khớp (mỗi khuôn mặt được phát hiện / khớp một lần)
    try:
        created_ids = []
        for m in matches:
            rl = RecognitionLog(
                user_id=m.get('user_id'), 
                course_id=course_id, 
                confidence=m.get('confidence') or 0.0, 
                image_path=image_url, 
                status='auto'
            )

            # Nếu chúng tôi đã phát hiện một bbox, hãy đính kèm nó vào log.location (dạng chuỗi dict)
            if isinstance(m, dict) and m.get('bbox'):
                try:
                    rl.location = str(m.get('bbox'))
                except Exception:
                    rl.location = None

            if session_number is not None:
                rl.session_number = session_number
            db.add(rl)
            db.flush()
            created_ids.append(rl.id)
            if isinstance(m, dict):
                m['log_id'] = rl.id
        db.commit()
    except Exception:
        db.rollback()
        logging.exception('Viết nhật ký nhận diện cho lớp học thất bại')
        try:
            if public_id:
                delete_image(public_id)
        except Exception:
            logging.exception('Dọn dẹp ảnh đã tải lên sau khi thất bại ghi DB thất bại')
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, 
            detail='Viết nhật ký nhận diện cho lớp học thất bại'
            )

    return {
        "matches": matches, 
        "log_ids": created_ids
    }

# Giáo viên chỉ: đánh dấu sinh viên trễ. Chỉ giáo viên hoặc chủ sở hữu khóa học mới có thể phê duyệt.
@router.post('/recognize/late')
def recognize_late(
    user_id: str = Form(...), course_id: str = Form(...), session_number: int = Form(...), db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    if not current_user.is_teacher:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, 
            detail='chỉ giáo viên mới có thể đánh dấu trễ'
        )

    try:
        rl = attendance_service.mark_late(
            db, 
            user_id, 
            course_id, 
            session_number,
            approver_id=current_user.user_id
            )
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, 
            detail='Không thể đánh dấu trễ'
            )

    return {
        "message": "Đã đánh dấu trễ", 
        "log_id": rl.id
        }

# Giáo viên chỉ: xác nhận một mục nhận diện (hoặc cho một người dùng/phiên).
@router.post('/recognize/confirm')
def recognize_confirm(log_id: int = Form(None), user_id: str = Form(None), course_id: str = Form(None), session_number: int | None = Form(None), db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    if not current_user.is_teacher:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, 
            detail='Chỉ giáo viên mới có thể xác nhận'
        )

    try:
        rl = attendance_service.confirm_recognition(
            db, 
            log_id=log_id, 
            user_id=user_id, 
            course_id=course_id, 
            session_number=session_number, 
            approver_id=current_user.user_id
        )
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, 
            detail=str(e)
            )
    except Exception:
        logging.exception('Xác nhận nhận diện thất bại')
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, 
            detail='Xác nhận nhận diện thất bại'
            )

    return {
        "message": "Confirmed", 
        "log_id": rl.id
        }


# Lấy danh sách điểm danh cho một buổi học
@router.get('/attendance/{course_id}/{session_number}')
def get_attendance_list(course_id: str, session_number: int, db: Session = Depends(get_db), _=Depends(get_teacher_user)):
    """Trả về danh sách điểm danh cho một buổi học."""
    try:
        logs = db.query(RecognitionLog).filter(
            RecognitionLog.course_id == course_id, 
            RecognitionLog.session_number == session_number
            ).all()
        results = []
        present_user_ids = set()
        for l in logs:
            results.append({
                "user_id": l.user_id, 
                "status": l.attendance_status or ('on_time' if l.status == 'auto' and l.confidence and l.confidence > 0 else 'pending'), 
                "confidence": l.confidence, 
                "log_id": l.id
                })
            if l.user_id:
                present_user_ids.add(l.user_id)

        return {"attendance": results}
    
    except Exception:
        logging.exception('Lấy danh sách điểm danh thất bại')
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, 
            detail='Lấy danh sách điểm danh thất bại'
            )

# Liệt kê tất cả các phiên điểm danh cho một khóa học
@router.get('/attendance/{course_id}')
def list_attendance_sessions(course_id: str, db: Session = Depends(get_db), _=Depends(get_teacher_user)):
    """Return a list of all attendance sessions for a course (based on num_sessions)."""
    try:
        from app.models.course import Course
        
        # Get course to find total number of sessions
        course = db.query(Course).filter(Course.course_id == course_id).first()
        if not course:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail='Khoá học không tồn tại'
            )
        
        # Get all session records
        sessions = db.query(AttendanceSession).filter(
            AttendanceSession.course_id == course_id
        ).all()
        
        session_map = {}
        
        # Map AttendanceSession records
        for s in sessions:
            session_map[s.session_number] = {
                'id': s.id,
                'session_number': s.session_number,
                'started_at': s.started_at.isoformat() if getattr(s, 'started_at', None) else None,
                'ended_at': s.ended_at.isoformat() if getattr(s, 'ended_at', None) else None,
                'status': getattr(s, 'status', None)
            }
        
        # Build output for all sessions (1 to num_sessions)
        out = []
        for sn in range(1, course.num_sessions + 1):
            if sn in session_map:
                out.append(session_map[sn])
            else:
                out.append({
                    'id': None,
                    'session_number': sn,
                    'started_at': None,
                    'ended_at': None,
                    'status': None
                })
        
        return {'sessions': out}
    except HTTPException:
        raise
    except Exception:
        logging.exception('Lấy danh sách điểm danh thất bại')
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail='Lấy danh sách điểm danh thất bại'
            )

# Liệt kê tất cả các phiên điểm danh cho một khóa học, với trạng thái điểm danh của người dùng hiện tại cho mỗi phiên.
@router.get('/me/attendance/{course_id}')
def my_attendance_sessions(course_id: str, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    try:
        from app.models.course import Course
        
        user_id = current_user.user_id
        
        # Get course to find total number of sessions
        course = db.query(Course).filter(Course.course_id == course_id).first()
        if not course:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail='Khoá học không tồn tại'
            )

        # Collect session records if present
        sessions = db.query(AttendanceSession).filter(AttendanceSession.course_id == course_id).all()
        session_map = {}
        for s in sessions:
            session_map[s.session_number] = {
                'session_number': s.session_number,
                'started_at': s.started_at.isoformat() if getattr(s, 'started_at', None) else None,
                'ended_at': s.ended_at.isoformat() if getattr(s, 'ended_at', None) else None,
                'status': getattr(s, 'status', None)
            }

        out = []
        # Generate all sessions from 1 to num_sessions
        for sn in range(1, course.num_sessions + 1):
            info = session_map.get(sn, {'session_number': sn, 'started_at': None, 'ended_at': None, 'status': None})

            # find latest recognition log for this user/course/session
            rl = db.query(RecognitionLog).filter(RecognitionLog.user_id == user_id, RecognitionLog.course_id == course_id, RecognitionLog.session_number == sn).order_by(RecognitionLog.id.desc()).first()
            user_status = None
            if rl:
                user_status = rl.attendance_status or ( 'on_time' if rl.status == 'auto' and rl.confidence and rl.confidence > 0 else 'pending')
            else:
                user_status = 'absent'

            out.append({
                'session_number': info['session_number'],
                'started_at': info['started_at'],
                'ended_at': info['ended_at'],
                'session_status': info.get('status'),
                'my_status': user_status
            })

        return {'sessions': out}
    except HTTPException:
        raise
    except Exception:
        logging.exception('Failed to fetch my attendance sessions')
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail='Failed to fetch attendance sessions')


@router.get('/me/attendance/{course_id}/{session_number}')
def my_attendance_for_session(course_id: str, session_number: int, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    """Return attendance status for current user for a specific session."""
    try:
        user_id = current_user.user_id
        rl = db.query(RecognitionLog).filter(
            RecognitionLog.user_id == user_id, 
            RecognitionLog.course_id == course_id, 
            RecognitionLog.session_number == session_number
            ).order_by(RecognitionLog.id.desc()).first()
        
        if rl:
            status_out = rl.attendance_status or ( 'on_time' if rl.status == 'auto' and rl.confidence and rl.confidence > 0 else 'pending')
            return {
                'session_number': session_number, 
                'my_status': status_out, 
                'confidence': rl.confidence, 
                'log_id': rl.id
                }

        return {
            'session_number': session_number, 
            'my_status': 'absent'
            }
    except Exception:
        logging.exception('Hiển thị điểm danh của tôi cho phiên thất bại')
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, 
            detail='Hiển thị điểm danh của tôi cho phiên thất bại'
            )

# Giáo viên chỉ: ghi nhật ký nhận diện thủ công cho một người dùng (không cần ảnh)
@router.post('/manual-recognize')
async def manual_recognize(course_id: str = Form(...), user_id: str = Form(...), file: UploadFile | None = File(None), db: Session = Depends(get_db), _=Depends(get_teacher_user)):
    img = None
    if file:
        try:
            img = await file.read()
        except Exception:
            img = None

    try:
        rl = RecognitionLog(
            user_id=user_id, 
            course_id=course_id, 
            confidence=1.0, 
            camera_id='manual', 
            image_path=None,
            has_glasses=False,
            is_spoofed=False, 
            status='manual'
            )
        
        db.add(rl)
        db.commit()
        db.refresh(rl)
    except Exception:
        db.rollback()
        logging.exception("Viết nhật ký nhận diện thủ công thất bại")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, 
            detail="Viết nhật ký nhận diện thủ công thất bại"
            )

    return {
        "message": "Manual recognition logged", 
        "log_id": rl.id
        }


@router.get('/attendance/{course_id}/session/{session_number}/photos')
def get_session_photos(course_id: str, session_number: int, db: Session = Depends(get_db), _=Depends(get_current_user)):
    """
    Lấy danh sách ảnh từ một buổi điểm danh cụ thể (album).
    Giáo viên hoặc sinh viên trong lớp có thể truy cập.
    
    Returns:
    - photos: [{id, photo_id, photo_url, photo_name, uploaded_at, user_id, file_size}]
    """
    try:
        logging.info(f'Fetching photos for course={course_id}, session={session_number}')
        
        # Lấy tất cả nhật ký nhận diện có ảnh từ buổi này
        recognition_logs = db.query(RecognitionLog).filter(
            RecognitionLog.course_id == course_id,
            RecognitionLog.session_number == session_number,
            RecognitionLog.image_path.isnot(None)  # Chỉ lấy những cái có ảnh
        ).order_by(RecognitionLog.timestamp.desc()).all()
        
        logging.info(f'Found {len(recognition_logs)} recognition logs with images')
        
        photos = []
        for log in recognition_logs:
            photo_entry = {
                'id': log.id,
                'photo_id': log.id,
                'photo_url': log.image_path,
                'photo_name': f"attendance_{course_id}_{session_number}_{log.id}.jpg",
                'uploaded_at': log.timestamp.isoformat() if hasattr(log, 'timestamp') and log.timestamp else None,
                'user_id': log.user_id,
                'file_size': 0  # Backend không lưu file size, frontend sẽ estimate
            }
            photos.append(photo_entry)
        
        return {
            'photos': photos,
            'total': len(photos),
            'course_id': course_id,
            'session_number': session_number
        }
    except HTTPException:
        raise
    except Exception:
        logging.exception(f'Failed to fetch photos for session {session_number} in course {course_id}')
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail='Failed to fetch session photos'
        )
