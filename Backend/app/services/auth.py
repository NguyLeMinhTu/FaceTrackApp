'''
auth.py ~ Các dịch vụ xác thực, mã hóa mật khẩu và quản lý JWT token

Các hàm:
- hash_password() ~ Mã hóa mật khẩu sử dụng pbkdf2_sha256
- verify_password() ~ Xác minh mật khẩu với hash đã lưu
- create_access_token() ~ Tạo JWT token access
- decode_token() ~ Giải mã JWT token
'''
from datetime import datetime, timedelta
from typing import Optional
import jwt
from passlib.context import CryptContext
from app.config import settings

# Cấu hình passlib để hỗ trợ nhiều thuật toán băm
pwd_context = CryptContext(
    schemes=["pbkdf2_sha256", "bcrypt_sha256", "bcrypt"], 
    deprecated="auto"
)

# Băm mật khẩu người dùng
'''
    - Mã hóa mật khẩu sử dụng pbkdf2_sha256 (pbkdf2_sha256 là thuật toán an toàn và hỗ trợ mật khẩu dài hơn 72 ký tự.)
    - Hỗ trợ mật khẩu dài hơn 72 ký tự (bcrypt giới hạn)
'''
def hash_password(password: str) -> str:
    # Mã hóa mật khẩu sử dụng pbkdf2_sha256 
    # (pbkdf2_sha256 là thuật toán an toàn và hỗ trợ mật khẩu dài hơn 72 ký tự.)
    # Hỗ trợ mật khẩu dài hơn 72 ký tự (bcrypt giới hạn)
    try:
        return pwd_context.hash(password, scheme="pbkdf2_sha256")
    except Exception:
        # Fallback loại bỏ lỗi nghiêm trọng; người gọi có thể xử lý.
        return pwd_context.hash(password)

# Xác minh mật khẩu người dùng
def verify_password(plain: str, hashed: str) -> bool:
    try:
        return pwd_context.verify(plain, hashed)
    except ValueError:
        '''
            Nguyên nhân phổ biến: backend bcrypt ném ra ValueError cho các mật khẩu >72 byte.
            Trả về False để người gọi coi đây là thông tin xác thực không hợp lệ thay vì lỗi 500.
        '''
        return False
    except Exception:
        return False

# Tạo và giải mã token JWT  
def create_access_token(user_id: str, is_teacher: bool, expires_minutes: Optional[int] = None) -> str:
    now = datetime.utcnow()
    exp = now + timedelta(minutes=(expires_minutes or settings.JWT_EXPIRATION_MINUTES))
    payload = {
        "sub": user_id,
        "is_teacher": is_teacher,
        "exp": int(exp.timestamp()),
    }
    token = jwt.encode(
        payload, 
        settings.JWT_SECRET, 
        algorithm=settings.JWT_ALGORITHM
    )
    return token

# token payload: {'sub': user_id, 'is_teacher': bool, 'exp': timestamp}
def decode_token(token: str) -> dict:
    return jwt.decode(
        token, 
        settings.JWT_SECRET, 
        algorithms=[settings.JWT_ALGORITHM]
    )
