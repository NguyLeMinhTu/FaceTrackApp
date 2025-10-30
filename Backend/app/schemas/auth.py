'''
auth.py ~ Pydantic schemas cho xác thực JWT và yêu cầu đăng nhập

Các lớp:
- Token ~ Schema trả về access token (access_token, token_type)
- TokenPayload ~ Schema nội dung của JWT token (sub, is_teacher, exp)
- LoginRequest ~ Schema yêu cầu đăng nhập (user_id, password, is_teacher)
'''
# schemas/auth.py - Các schema Pydantic cho xác thực và ủy quyền

from pydantic import BaseModel
from typing import Optional

# Ủy quyền và xác thực
class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"

# Nội dung của token
class TokenPayload(BaseModel):
    sub: str
    is_teacher: bool = False
    exp: Optional[int]

# Dữ liệu đăng nhập
class LoginRequest(BaseModel):
    user_id: str
    password: str
    # Optional: if provided, server will ensure the account has this role
    is_teacher: Optional[bool] = None
