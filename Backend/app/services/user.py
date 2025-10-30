'''
user.py ~ Các dịch vụ (services) xử lý logic của người dùng (CRUD operations)

Các hàm:
- get_user_by_user_id() ~ Lấy người dùng theo user_id từ database
- create_user() ~ Tạo người dùng mới với hashed password
- update_user() ~ Cập nhật thông tin người dùng
- delete_user() ~ Xóa người dùng và các face encodings liên quan
'''
# services/user.py - Các dịch vụ liên quan đến người dùng (tạo, đọc, cập nhật, xóa)
from typing import Optional
import logging
from sqlalchemy.orm import Session
from app import models
from app.services.auth import hash_password

# get_user_by_user_id ~ Lấy người dùng theo user_id
def get_user_by_user_id(db: Session, user_id: str) -> Optional[models.user.User]:
    return db.query(models.user.User).filter(models.user.User.user_id == user_id).first()

# create_user ~ Tạo người dùng mới
def create_user(db: Session, *, user_id: str, name: str, email: str, password: str, is_teacher: bool = False, class_id: str | None = None):
    user = models.user.User(
        user_id=user_id,
        name=name,
        email=email,
        password=hash_password(password),
        is_teacher=is_teacher,
        class_id=class_id,
    )
    try:
        logging.getLogger(__name__).debug('create_user called: user_id=%s, class_id=%r', user_id, class_id)
    except Exception:
        pass
    db.add(user)
    db.commit()
    db.refresh(user)
    try:
        logging.getLogger(__name__).debug('create_user persisted: user_id=%s, saved_class_id=%r', user.user_id, user.class_id)
    except Exception:
        pass
    return user

# update_user ~ Cập nhật thông tin người dùng
def update_user(db: Session, user: models.user.User, data: dict):
    for k, v in data.items():
        setattr(user, k, v)
    db.add(user)
    db.commit()
    db.refresh(user)
    return user

# delete_user ~ Xóa người dùng
def delete_user(db: Session, user: models.user.User):
    # Explicitly delete related face encodings to ensure cleanup
    from app.models.face_encoding import FaceEncoding
    db.query(FaceEncoding).filter(FaceEncoding.user_id == user.user_id).delete()
    
    db.delete(user)
    db.commit()
