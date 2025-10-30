'''
attendance.py ~ Pydantic schemas cho xác thực và phản hồi dữ liệu phiên điểm danh

Các lớp:
- AttendanceSessionOut ~ Schema trả về thông tin phiên điểm danh (id, course_id, session_number, mode, status)
- AttendanceStatusUpdate ~ Schema cập nhật trạng thái điểm danh (status)
'''
from pydantic import BaseModel
from typing import Optional


class AttendanceSessionOut(BaseModel):
    id: int
    course_id: str
    session_number: int
    mode: Optional[str]
    status: Optional[str]

    class Config:
        orm_mode = True


class AttendanceStatusUpdate(BaseModel):
    status: str
