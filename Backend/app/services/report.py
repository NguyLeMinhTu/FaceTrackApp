'''
report.py ~ Các dịch vụ tạo báo cáo điểm danh và xuất file Excel

Các hàm:
- get_course_report_rows() ~ Lấy dữ liệu báo cáo cho khóa học (sessions, rows)
- generate_course_report_excel() ~ Tạo file Excel báo cáo điểm danh khóa học
- _resolve_recognition_rows() ~ Giải quyết trạng thái điểm danh từ nhật ký nhận diện
'''
from typing import List, Optional
import io
import os
from sqlalchemy.orm import Session
from sqlalchemy import func
import pandas as pd
from app.models.attendance_session import AttendanceSession
from app.models.recognition_log import RecognitionLog
from app.models.enrollments import Enrollment
from app.models.user import User
from app.models.course import Course
from datetime import datetime, timezone
from openpyxl import load_workbook
from openpyxl.workbook import Workbook
from openpyxl.styles import Alignment
from openpyxl.utils import get_column_letter


def _resolve_recognition_rows(rows: List[tuple]) -> dict:
    """Given rows of (user_id, attendance_status, status, confidence) return map user_id->resolved_status
    where resolved_status is 'on_time'|'late'|'absent' or None"""
    resolved = {}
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
    return resolved


def get_course_report_rows(db: Session, course_id: str, session_numbers: Optional[list] = None):
    """Return tuple (sessions_sorted, rows) for a course. Useful for debugging and testing."""
    # load course (best-effort)
    course = db.query(Course).filter(Course.course_id == course_id).first()

    # enrolled students and mapping
    enrolled = db.query(Enrollment).filter(Enrollment.course_id == course_id).all()
    enrolled_ids = [getattr(e, 'student_id') for e in enrolled if getattr(e, 'student_id', None)]
    users = {}
    if enrolled_ids:
        urows = db.query(User.user_id, User.name).filter(User.user_id.in_(enrolled_ids)).all()
        users = {uid: name for uid, name in urows}

    # gather candidate session numbers
    sess_nums = set()
    try:
        ss = db.query(AttendanceSession.session_number).filter(AttendanceSession.course_id == course_id).all()
        for (sn,) in ss:
            if sn is not None:
                sess_nums.add(int(sn))
    except Exception:
        pass

    try:
        max_sn = db.query(func.max(RecognitionLog.session_number)).filter(RecognitionLog.course_id == course_id).scalar()
        if max_sn:
            sess_nums.update(range(1, int(max_sn) + 1))
    except Exception:
        pass

    try:
        # If course defines num_sessions (>0) prefer generating all sessions 1..num_sessions
        if course and getattr(course, 'num_sessions', None) and course.num_sessions > 0:
            sess_nums = set(range(1, int(course.num_sessions) + 1))
        else:
            if not sess_nums:
                # fallback: keep existing behavior (inferred from logs/attendance)
                pass
    except Exception:
        pass

    sessions_sorted = sorted(list(sess_nums))

    # if caller provided explicit session_numbers, prefer those (filter to ints)
    if session_numbers:
        try:
            provided = [int(x) for x in (session_numbers if isinstance(session_numbers, (list, tuple)) else [session_numbers])]
            sessions_sorted = [sn for sn in provided]
        except Exception:
            pass

    rows = []
    for sn in sessions_sorted:
        sess = db.query(AttendanceSession).filter(AttendanceSession.course_id == course_id, AttendanceSession.session_number == sn).first()
        metadata = getattr(sess, 'metadata_', {}) or {}
        period = metadata.get('period') if isinstance(metadata, dict) else None
        room = metadata.get('room') if isinstance(metadata, dict) else None
        lecture_content = metadata.get('lecture_content') if isinstance(metadata, dict) else metadata.get('content') if isinstance(metadata, dict) else None
        teacher_feedback = metadata.get('teacher_feedback') if isinstance(metadata, dict) else None
        created_at = getattr(sess, 'started_at', None)

        # gather recognition rows for this session
        q = db.query(RecognitionLog.user_id, RecognitionLog.attendance_status, RecognitionLog.status, RecognitionLog.confidence).filter(
            RecognitionLog.course_id == course_id,
            RecognitionLog.session_number == sn,
        ).order_by(RecognitionLog.user_id, RecognitionLog.id.desc())

        try:
            rows_q = q.all()
        except Exception:
            rows_q = []

        resolved = _resolve_recognition_rows(rows_q)
        present_ids = [uid for uid, st in resolved.items() if st in ('on_time', 'late')]
        present_count = len(present_ids)
        absent_ids = [uid for uid in enrolled_ids if uid not in present_ids]
        absent_count = len(absent_ids)
        absent_names = [users.get(uid) or uid for uid in absent_ids]
        absent_list_str = '; '.join(absent_names)

        # ensure created_at is timezone-naive
        if created_at and getattr(created_at, 'tzinfo', None):
            try:
                created_at = created_at.astimezone(timezone.utc).replace(tzinfo=None)
            except Exception:
                try:
                    created_at = created_at.replace(tzinfo=None)
                except Exception:
                    created_at = None

        rows.append({
            'Số buổi': sn,
            'Ngày tạo': created_at if created_at else None,
            'Tiết': period,
            'Phòng': room,
            'Nội dung bài giảng': lecture_content,
            'Số sinh viên có mặt': present_count,
            'Số sinh viên vắng mặt': absent_count,
            'Danh sách sinh viên vắng': absent_list_str,
            'Phản ánh giảng viên': teacher_feedback,
        })

    return sessions_sorted, rows


def generate_course_report_excel(db: Session, course_id: str, template_path: Optional[str] = None, session_numbers: Optional[list] = None) -> io.BytesIO:
    """Generate an Excel report (xlsx) summarizing sessions for a course.

    Each row represents one session with columns:
      - session_number
      - created_at (ISO)
      - period (metadata.period)
      - room (metadata.room)
      - lecture_content (metadata.lecture_content)
      - present_count
      - absent_count
      - absent_students (joined names)
      - teacher_feedback

    Returns an io.BytesIO positioned at 0 containing the xlsx data.
    """
    # load course (best-effort)
    course = db.query(Course).filter(Course.course_id == course_id).first()

    # enrolled students and mapping
    enrolled = db.query(Enrollment).filter(Enrollment.course_id == course_id).all()
    enrolled_ids = [getattr(e, 'student_id') for e in enrolled if getattr(e, 'student_id', None)]
    total_enrolled = len(enrolled_ids)
    users = {}
    if enrolled_ids:
        urows = db.query(User.user_id, User.name).filter(User.user_id.in_(enrolled_ids)).all()
        users = {uid: name for uid, name in urows}

    sessions_sorted, rows = get_course_report_rows(db, course_id, session_numbers=session_numbers)
    import logging
    logger = logging.getLogger(__name__)
    logger.info('generate_course_report_excel: course=%s sessions=%s rows=%d', course_id, sessions_sorted, len(rows))

    # If no sessions found, create an empty template row
    if not rows:
        rows = [{
            'Số buổi': None,
            'Ngày tạo': None,
            'Tiết': None,
            'Phòng': None,
            'Nội dung bài giảng': None,
            'Số sinh viên có mặt': None,
            'Số sinh viên vắng mặt': None,
            'Danh sách sinh viên vắng': None,
            'Phản ánh giảng viên': None,
        }]

    # If a template is provided and exists, write rows into a sheet named 'report' in that template
    if template_path and isinstance(template_path, str) and os.path.exists(template_path):
        try:
            wb = load_workbook(template_path)
        except Exception:
            wb = Workbook()

        # Use an existing 'report' sheet if present; otherwise write into the template's active (first) sheet
        if 'report' in wb.sheetnames:
            ws = wb['report']
        else:
            ws = wb.active

        # We'll write rows starting at Excel row 12 (user requested)
        start_row = 12

        # Determine headers/order from our rows dict keys
        headers = list(rows[0].keys()) if rows else []

        # Map columns (1-based) for our expected headers to allow formatting
        # We assume headers order matches the dict insertion order from get_course_report_rows
        # Typical expected order:
        # ['Số buổi','Ngày tạo','Tiết','Phòng','Nội dung bài giảng','Số sinh viên có mặt','Số sinh viên vắng mặt','Danh sách sinh viên vắng','Phản ánh giảng viên']
        COL_MAP = {h: (i + 1) for i, h in enumerate(headers)}

        for ridx, r in enumerate(rows):
            excel_row = start_row + ridx
            # write each cell and apply simple formatting where appropriate
            for h, col_idx in COL_MAP.items():
                value = r.get(h)
                cell = ws.cell(row=excel_row, column=col_idx)
                cell.value = value

                # If this is the 'Ngày tạo' column and the value is a datetime, apply number_format
                if h == 'Ngày tạo':
                    try:
                        if isinstance(cell.value, datetime):
                            cell.number_format = 'dd/mm/yyyy'
                    except Exception:
                        pass

                # If this is the absent list column, enable wrap text
                if h == 'Danh sách sinh viên vắng':
                    try:
                        cell.alignment = Alignment(wrap_text=True)
                    except Exception:
                        pass

        # Set reasonable column widths for readability (won't override if template explicitly set)
        try:
            def set_col_width(col_idx, width):
                letter = get_column_letter(col_idx)
                # Only set width if not already set or if width is small
                ws.column_dimensions[letter].width = width

            # apply widths based on expected header positions
            if 'Số buổi' in COL_MAP:
                set_col_width(COL_MAP['Số buổi'], 8)
            if 'Ngày tạo' in COL_MAP:
                set_col_width(COL_MAP['Ngày tạo'], 18)
            if 'Tiết' in COL_MAP:
                set_col_width(COL_MAP['Tiết'], 12)
            if 'Phòng' in COL_MAP:
                set_col_width(COL_MAP['Phòng'], 12)
            if 'Nội dung bài giảng' in COL_MAP:
                set_col_width(COL_MAP['Nội dung bài giảng'], 40)
            if 'Số sinh viên có mặt' in COL_MAP:
                set_col_width(COL_MAP['Số sinh viên có mặt'], 6)
            if 'Số sinh viên vắng mặt' in COL_MAP:
                set_col_width(COL_MAP['Số sinh viên vắng mặt'], 6)
            if 'Danh sách sinh viên vắng' in COL_MAP:
                set_col_width(COL_MAP['Danh sách sinh viên vắng'], 40)
            if 'Phản ánh giảng viên' in COL_MAP:
                set_col_width(COL_MAP['Phản ánh giảng viên'], 30)
        except Exception:
            pass

        out = io.BytesIO()
        wb.save(out)
        out.seek(0)
        return out

    # default: create a new workbook from pandas DataFrame
    df = pd.DataFrame(rows)
    output = io.BytesIO()
    with pd.ExcelWriter(output, engine='openpyxl') as writer:
        df.to_excel(writer, index=False, sheet_name='report')
    output.seek(0)
    return output
