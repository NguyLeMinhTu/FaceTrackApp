'''
dependencies.py ~ Các phụ thuộc (dependencies) chung cho các tuyến đường FastAPI, xác thực token

Các hàm:
- get_db() ~ Phụ thuộc lấy DB session cho mỗi request
- get_current_user() ~ Phụ thuộc lấy người dùng hiện tại từ JWT token
- get_teacher_user() ~ Phụ thuộc kiểm tra người dùng hiện tại có phải là giáo viên

Các biến module:
- security ~ HTTPBearer cho xác thực token "Bearer"
'''
# dependencies.py - Các phụ thuộc chung cho các tuyến đường FastAPI
from fastapi import Depends, HTTPException, status, Request
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session

from app.database import SessionLocal
from app.services.auth import decode_token
from app.services.user import get_user_by_user_id
from app.config import settings
import logging

# Bảo mật HTTP Bearer cho xác thực token "Bearer"
security = HTTPBearer()

# get_db ~ Phụ thuộc để lấy phiên DB
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

# get_current_user ~ Phụ thuộc để lấy người dùng hiện tại từ token
def get_current_user(request: Request, credentials: HTTPAuthorizationCredentials | None = Depends(security), db: Session = Depends(get_db)):
    # When running in DEBUG mode, allow a dev shortcut: if no Authorization header is present
    # but an X-Dev-User header is provided, load that user directly to simplify local frontend testing.
    if credentials is None:
        if getattr(settings, "DEBUG", False):
            dev_user = request.headers.get("x-dev-user")
            if dev_user:
                # load user by id
                user = get_user_by_user_id(db, dev_user)
                if user and user.is_active:
                    return user
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Missing Authorization credentials")

    token = credentials.credentials
    try:
        payload = decode_token(token)
    except Exception:
        # Log the exception for debugging purposes
        logging.exception("Failed to decode token")
        # In DEBUG mode include the exception message to help debugging client issues
        if getattr(settings, "DEBUG", False):
            # Attempt to decode again to get the error message
            try:
                decode_token(token)
            except Exception as e:
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail=f"Token không hợp lệ: {e}"
                )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token không hợp lệ"
        )

    user_id = payload.get("sub")
    if not user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, 
            detail="Payload token không hợp lệ"
        )

    user = get_user_by_user_id(db, user_id)
    if not user or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, 
            detail="Người dùng không tìm thấy hoặc không hoạt động"
        )
    return user


def get_teacher_user(current_user = Depends(get_current_user)):
    if not current_user.is_teacher:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, 
            detail="Chỉ giáo viên mới có thể thực hiện hành động này"
            )
    return current_user
