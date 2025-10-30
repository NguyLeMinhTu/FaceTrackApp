'''
course.py ~ Pydantic schemas cho xác thực và phản hồi dữ liệu khóa học

Các lớp:
- CourseCreate ~ Schema tạo khóa học mới (course_id, name, start_date, end_date, num_sessions)
- CourseOut ~ Schema trả về thông tin khóa học (course_id, name, teacher_id, start_date, end_date, num_sessions, current_session)
- CourseUpdate ~ Schema cập nhật thông tin khóa học (name, start_date, end_date, num_sessions, current_session)
'''
from pydantic import BaseModel
from typing import Optional
from datetime import date

# Thuộc tính để tạo khóa học mới
class CourseCreate(BaseModel):
    course_id: str
    name: str
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    num_sessions: Optional[int] = 0

# Thuộc tính để trả về thông tin khóa học
class CourseOut(BaseModel):
    course_id: str
    name: str
    teacher_id: Optional[str]
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    num_sessions: int = 0
    current_session: int = 0

    class Config:
        orm_mode = True

# Thuộc tính để cập nhật thông tin khóa học
class CourseUpdate(BaseModel):
    name: Optional[str] = None
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    num_sessions: Optional[int] = None
    current_session: Optional[int] = None
