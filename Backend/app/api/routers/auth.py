'''
auth.py ~ Các endpoints (routers) xác thực người dùng

Các endpoints:
- POST /api/v1/login ~ Đăng nhập người dùng, trả về JWT access token
'''
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.schemas.auth import LoginRequest, Token
from app.dependencies import get_db
from app.services.user import get_user_by_user_id
from app.services.auth import verify_password, create_access_token

router = APIRouter(prefix="/api/v1", tags=["auth"])

# Endpoint đăng nhập và lấy token
@router.post("/login", response_model=Token)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    user = get_user_by_user_id(db, payload.user_id)

    # Nếu không tìm thấy người dùng hoặc mật khẩu không đúng, trả về lỗi 401
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, 
            detail="Lỗi xác thực"
            )

    # Nếu mật khẩu không đúng, trả về lỗi 401
    if not verify_password(payload.password, user.password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Lỗi xác thực"
        )

    # Nếu yêu cầu vai trò giáo viên, kiểm tra xem người dùng có phải là giáo viên không
    if payload.is_teacher is not None and bool(payload.is_teacher) != bool(user.is_teacher):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Lỗi xác thực cho vai trò yêu cầu",
        )

    token = create_access_token(user.user_id, user.is_teacher)
    
    return {
        "access_token": token, 
        "token_type": "bearer"
        }
