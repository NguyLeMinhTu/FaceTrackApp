'''
user.py ~ Pydantic schemas cho xác thực và phản hồi dữ liệu người dùng

Các lớp:
- UserCreate ~ Schema tạo người dùng mới (user_id, name, email, password, is_teacher)
- UserUpdate ~ Schema cập nhật thông tin người dùng (name, email, phone, is_active)
- UserOut ~ Schema trả về thông tin người dùng (user_id, name, email, is_teacher, is_active, phone, class_id, department, has_face, last_face_image)
- BulkUploadResult ~ Schema kết quả tải lên hàng loạt (created, errors)
'''
# schemas/user.py - cần quyền tạo, cập nhật người dùng

from pydantic import BaseModel, EmailStr
from typing import Optional
from typing import List, Any, Dict

# Dữ liệu tạo người dùng
class UserCreate(BaseModel):
    user_id: str
    name: str
    email: EmailStr
    password: str
    is_teacher: Optional[bool] = False

# Dữ liệu cập nhật người dùng
class UserUpdate(BaseModel):
    name: Optional[str] = None
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    is_active: Optional[bool] = None

# Dữ liệu trả về người dùng
class UserOut(BaseModel):
    user_id: str
    name: str
    email: EmailStr
    is_teacher: bool
    is_active: bool
    phone: Optional[str] = None
    class_id: Optional[str] = None
    department: Optional[str] = None
    # Face metadata
    has_face: Optional[bool] = False
    last_face_image: Optional[str] = None

    class Config:
        #do pydantic v2 đổi tên từ orm_mode -> from_attributes
        from_attributes = True


class BulkUploadResult(BaseModel):
    # created list may contain User ORM objects that could have invalid/legacy
    # email strings during batch imports. Use List[Any] to avoid strict
    # validation here while keeping UserOut strict for other endpoints.
    created: List[Any]
    errors: List[Dict[str, Any]]

    class Config:
        from_attributes = True
