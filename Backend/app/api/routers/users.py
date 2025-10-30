'''
users.py ~ Các endpoints (routers) CRUD cho người dùng (users), đăng ký khuôn mặt, tải lên ảnh

Các endpoints:
- POST /api/v1/users ~ Tạo người dùng mới (chỉ giáo viên)
- GET /api/v1/users ~ Liệt kê danh sách sinh viên (chỉ giáo viên)
- GET /api/v1/users/{user_id} ~ Lấy thông tin người dùng (chính họ hoặc giáo viên)
- PUT /api/v1/users/{user_id} ~ Cập nhật người dùng (chính họ hoặc giáo viên)
- DELETE /api/v1/users/{user_id} ~ Xóa người dùng (chỉ giáo viên)
- POST /api/v1/users/{user_id}/register-face ~ Đăng ký ảnh khuôn mặt
- POST /api/v1/users/bulk-upload ~ Tải lên hàng loạt người dùng từ file
'''
# roueters/users.py - Các endpoint Create, Read, Update, Delete (CRUD) cho người dùng

from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File, Request, Form
import logging
from sqlalchemy.orm import Session
from typing import List
import io
from app.dependencies import get_db, get_current_user, get_teacher_user
from app.schemas.user import UserCreate, UserOut, UserUpdate
from app.services import user as user_service
from app.services import enrollment as enrollment_service
from app.services.cloudinary_helper import upload_image, delete_image
from app import models
from app.database import SessionLocal

router = APIRouter(prefix="/api/v1", tags=["users"])

# CRUD User endpoints

# Tạo user (chỉ giáo viên mới có quyền)
@router.post("/users", response_model=UserOut)
def create_user(payload: UserCreate, db: Session = Depends(get_db), _=Depends(get_teacher_user)):
    # Chỉ giáo viên mới có quyền tạo người dùng
    existing = user_service.get_user_by_user_id(db, payload.user_id)
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, 
            detail="User ID đã tồn tại"
            )
    
    user = user_service.create_user(
        db, 
        user_id=payload.user_id,        # ID của người dùng
        name=payload.name,              # Tên của người dùng
        email=payload.email,            # Email của người dùng
        password=payload.password,      # Mật khẩu của người dùng
        is_teacher=payload.is_teacher   # Quyền giáo viên của người dùng
    )
    return user

# Lấy danh sách người dùng (chỉ giáo viên mới có quyền)
@router.get("/users", response_model=List[UserOut])
def list_students(db: Session = Depends(get_db), _=Depends(get_teacher_user)):
    # Trả về danh sách người dùng (is_teacher=False)
    # Return all users where is_teacher == False (students)
    q = db.query(models.user.User).filter(models.user.User.is_teacher == False).all()
    return q

# Lấy thông tin người dùng (cho phép chính họ hoặc giáo viên)
@router.get("/users/{user_id}", response_model=UserOut)
def get_user(user_id: str, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    # Cho phép chính họ hoặc giáo viên
    user = user_service.get_user_by_user_id(db, user_id)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Nguời dùng không tồn tại"
        )
    if current_user.user_id != user_id and not current_user.is_teacher:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, 
            detail="Không có quyền truy cập"
        )
    return user

# Cập nhật thông tin người dùng (cho phép chính họ hoặc giáo viên)
@router.put("/users/{user_id}", response_model=UserOut)
def update_user(user_id: str, payload: UserUpdate, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    user = user_service.get_user_by_user_id(db, user_id)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Nguời dùng không tồn tại"
        )
    if current_user.user_id != user_id and not current_user.is_teacher:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Không có quyền truy cập"
        )
    # apply updates below (handled by the second update_user handler)
    data = payload.dict(exclude_unset=True)
    updated = user_service.update_user(db, user, data)
    return updated

# (update_user endpoint defined above)

# Xóa người dùng (chỉ giáo viên mới có quyền)
@router.delete("/users/{user_id}")
def delete_user(user_id: str, db: Session = Depends(get_db), _=Depends(get_teacher_user)):
    user = user_service.get_user_by_user_id(db, user_id)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Nguời dùng không tồn tại"
        )
    user_service.delete_user(db, user)
    return {"message": "Xóa người dùng thành công"}


@router.post("/users/{user_id}/register-face")
async def register_face(user_id: str, request: Request, file: UploadFile | None = File(None), db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    # Require owner or teacher
    if current_user.user_id != user_id and not current_user.is_teacher:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, 
            detail="Không có quyền thực hiện hành động này"
            )

    user = user_service.get_user_by_user_id(db, user_id)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, 
            detail="User not found"
            )

    if not file:
        try:
            form = await request.form()
            for v in form.values():
                if hasattr(v, "filename") and hasattr(v, "read"):
                    file = v
                    break
        except Exception:
            file = None

    if not file:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=[{"type": "missing", "loc": ["body", "file"], "msg": "Field required", "input": None}]
        )

    # read uploaded bytes (async)
    try:
        contents = await file.read()
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, 
            detail=f"Failed to read uploaded file: {e}"
            )

    # upload to cloudinary (wrapper handles DEBUG/mock behavior)
    try:
        upload_resp = upload_image(contents, folder=f"faces/{user_id}")
        image_url = upload_resp.get("url") if isinstance(upload_resp, dict) else None
        public_id = upload_resp.get("public_id") if isinstance(upload_resp, dict) else None
    except Exception as e:
        logging.exception("Tải ảnh lên Cloudinary thất bại")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, 
            detail=f"Đã xảy ra lỗi khi tải ảnh lên: {e}")

    from app.config import settings
    embedding = None
    if not getattr(settings, 'USE_DEEPFACE', False):
        embedding = [0.0] * 512
    else:
        try:
            # import deepface 
            from deepface import DeepFace  # type: ignore
            import tempfile, os
            tmp = tempfile.NamedTemporaryFile(delete=False, suffix=".jpg")
            try:
                tmp.write(contents)
                tmp.flush()
                tmp.close()
                emb = DeepFace.represent(img_path=tmp.name, model_name='VGG-Face', enforce_detection=False)
                try:
                    if isinstance(emb, list) and len(emb) > 0 and isinstance(emb[0], dict) and 'embedding' in emb[0]:
                        raw = emb[0].get('embedding')
                        embedding = list(map(float, raw)) if raw is not None else None
                    elif isinstance(emb, list) and len(emb) > 0 and isinstance(emb[0], (list, tuple)):
                        embedding = list(map(float, emb[0]))
                    elif isinstance(emb, (list, tuple)):
                        embedding = list(map(float, emb))
                    else:
                        embedding = [float(x) for x in emb]
                except Exception:
                    logging.getLogger(__name__).exception('Hàm DeepFace.represent không thành công: %s', repr(emb))
                    embedding = None
            finally:
                try:
                    os.unlink(tmp.name)
                except Exception:
                    pass
        except Exception:
            logging.exception("Tính toán embedding thất bại")
            embedding = None

    # If embedding computation failed, cleanup uploaded image and return error
    if embedding is None:
        try:
            if 'public_id' in locals() and public_id:
                try:
                    delete_image(public_id)
                except Exception:
                    logging.exception("Xóa ảnh đã tải lên trong quá trình dọn dẹp thất bại")
        except Exception:
            pass
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Tính toán embedding thất bại. Đảm bảo rằng DeepFace và các phụ thuộc của nó đã được cài đặt trên máy chủ."
            )

    # Debug/log embedding summary before persisting
    try:
        if embedding is not None:
            logger = logging.getLogger(__name__)
            logger.debug(f"Embedding length: {len(embedding)}; sample: {embedding[:6]}")
            # detect all-zero embeddings
            if all((float(x) == 0.0 for x in embedding)):
                logger.warning("Embedding is all zeros for user %s", user_id)
    except Exception:
        pass

    # persist to face_encodings table
    try:
        from app.models.face_encoding import FaceEncoding
        enc = FaceEncoding(
            user_id=user_id,
            embedding=embedding,
            image_path=image_url,
            has_glasses=False
        )
        db.add(enc)
        db.commit()
        db.refresh(enc)
        
        try:
            from app.models.user import User
            u = db.query(User).filter(User.user_id == user_id).with_for_update().first()
            if u:
                u.has_face = True
                u.last_face_image = image_url
                db.add(u)
                db.commit()
                db.refresh(u)
        except Exception:
            # non-fatal: we already saved the encoding; log and continue
            logging.exception('Failed to update user face metadata')
    except Exception as e:
        db.rollback()
        logging.exception("Failed to save face encoding, attempting cleanup of uploaded image")
        # attempt to cleanup uploaded image to avoid dangling resources
        try:
            if 'public_id' in locals() and public_id:
                try:
                    delete_image(public_id)
                except Exception:
                    logging.exception("Failed to delete uploaded image during cleanup")
        except Exception:
            pass
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=f"Failed to save face encoding: {e}")

    return {
        "message": "Face registered successfully", 
        "image_url": image_url, 
        "embedding_len": len(embedding)
        }


# Bulk create users (teacher only) - accepts a list of UserCreate
@router.post('/users/bulk', response_model=List[UserOut])
def bulk_create_users(payload: List[UserCreate], db: Session = Depends(get_db), _=Depends(get_teacher_user)):
    created = []
    errors = []
    for idx, item in enumerate(payload):
        # skip if user exists
        existing = user_service.get_user_by_user_id(db, item.user_id)
        if existing:
            errors.append({"index": idx, "user_id": item.user_id, "error": "exists"})
            continue
        try:
            u = user_service.create_user(
                db,
                user_id=item.user_id,
                name=item.name,
                email=item.email,
                password=item.password,
                is_teacher=bool(item.is_teacher)
            )

            created.append(u)
        except Exception as e:
            # capture error and continue
            db.rollback()
            errors.append({
                "index": idx, 
                "user_id": item.user_id, 
                "error": str(e)
                })

    return created



from app.schemas.user import UserCreate, UserOut, UserUpdate, BulkUploadResult


@router.post('/users/bulk-upload', response_model=BulkUploadResult)
async def bulk_upload_users(file: UploadFile = File(...), col_user_id: str | None = Form(None), col_ten_dem: str | None = Form(None), col_ten: str | None = Form(None), col_email: str | None = Form(None), class_id: str | None = Form(None), db: Session = Depends(get_db), _=Depends(get_teacher_user)):
    import io
    try:
        contents = await file.read()
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, 
            detail=f"Thất bại khi đọc tệp đã tải lên: {e}"
            )

    # parse using pandas to support xlsx and csv without trusting JS libs
    try:
        import pandas as pd
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, 
            detail="Pandas is required on the server to parse Excel/CSV files. Install pandas and openpyxl in your environment."
            )

    try:
        try:
            df = pd.read_excel(io.BytesIO(contents))
        except Exception:
            # try csv
            df = pd.read_csv(io.StringIO(contents.decode('utf-8')))
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, 
            detail=f"Failed to parse file: {e}"
            )

    # Start reading data from row 8 (1-based). Many exported Excel files contain
    # report headers in the first 7 rows. Also trim trailing 'Tổng'/'Tổng cộng' rows.
    try:
        if len(df) >= 8:
            df = df.iloc[7:].copy()
        # drop trailing all-NaN rows
        while len(df) > 0 and df.tail(1).isna().all(axis=1).iloc[0]:
            df = df.iloc[:-1]
        # drop trailing rows where any cell contains the word 'tổng' (case-insensitive)
        def row_has_total(row):
            for v in row:
                try:
                    if v is None:
                        continue
                    if isinstance(v, str) and 'tổng' in v.lower():
                        return True
                    if 'tổng' in str(v).lower():
                        return True
                except Exception:
                    continue
            return False

        while len(df) > 0 and row_has_total(df.tail(1).iloc[0]):
            df = df.iloc[:-1]
    except Exception:
        # if trimming fails, keep original df
        pass

    orig_cols = list(df.columns)
    lc_map = {str(c).strip().lower(): c for c in orig_cols}

    # Log helpful debug info: provided class_id and detected columns/rows
    try:
        logger = logging.getLogger(__name__)
        logger.info(
            "bulk_upload_users called: class_id=%r, rows=%d, columns=%s", class_id, len(df), orig_cols)
    except Exception:
        pass

    def get_cell(row, mapping_candidates: list[str]):
        for key in mapping_candidates:
            if key is None:
                continue
            # try exact original name
            if key in row:
                return row.get(key)
            # try lowercase mapped name
            lk = str(key).strip().lower()
            if lk in lc_map:
                return row.get(lc_map[lk])
        return None

    # helper: sanitize a name to use in local-part of email (remove accents, spaces, punctuation)
    def sanitize_for_localpart(s: str) -> str:
        try:
            import unicodedata, re
            if not s:
                return ''
            # normalize and remove accents
            norm = unicodedata.normalize('NFKD', str(s))
            ascii_s = norm.encode('ascii', 'ignore').decode('ascii')
            # remove non-alphanumeric characters
            cleaned = re.sub(r'[^A-Za-z0-9]', '', ascii_s)
            return cleaned.lower()
        except Exception:
            try:
                return ''.join(str(s).split()).lower()
            except Exception:
                return ''

    created = []
    errors = []
    for idx, row in df.iterrows():
        # Stop processing once we hit a summary/total row (e.g. 'Tổng', 'Tổng cộng')
        try:
            if row_has_total(row):
                try:
                    logging.getLogger(__name__).info('bulk_upload_users: encountered total row at index %s - stopping', idx)
                except Exception:
                    pass
                break
        except Exception:
            # if detection fails, continue processing row normally
            pass
        try:
            user_id_val = None
            if col_user_id:
                user_id_val = get_cell(row, [col_user_id])
            if not user_id_val:
                user_id_val = get_cell(row, ['ma_sinh_vien', 'mã_sinh_vien', 'mã sinh viên', 'mssv', 'id'])

            def _normalize_id(v):
                try:
                    if pd.isna(v):
                        return ''
                except Exception:
                    return {
                        "message": "Invalid user_id value (NaN)",
                        "index": int(idx)
                    }
                
                try:
                    import numpy as np
                    if isinstance(v, (float, int, np.floating, np.integer)):
                        try:
                            fv = float(v)
                            if fv.is_integer():
                                return str(int(fv))
                            return str(v)
                        except Exception as e:
                            return {
                                "message": f"Invalid user_id value: {e}",
                                "index": int(idx)
                            }
                except Exception:
                    if isinstance(v, (int, float)):
                        try:
                            if float(v).is_integer():
                                return str(int(v))
                        except Exception as e:
                            return {
                                "message": f"Invalid user_id value: {e}",
                                "index": int(idx)
                            }
                s = str(v).strip()
                # common Excel floats become '12345.0' -> prefer integer string
                if s.endswith('.0') and s[:-2].isdigit():
                    return s[:-2]

                # If the cell contains additional text (e.g. "222995.0 Mã Tuấn222995"),
                # try to extract a leading contiguous digit sequence which is most likely the user id.
                try:
                    import re
                    m = re.search(r"(\d{3,})", s)
                    if m:
                        return m.group(1)
                except Exception:
                    pass

                # fallback: remove whitespace to avoid spaces in emails
                return ''.join(s.split())

            user_id = _normalize_id(user_id_val or '')
            ten_dem_val = None
            if col_ten_dem:
                ten_dem_val = get_cell(row, [col_ten_dem])
            ten_val = None
            if col_ten:
                ten_val = get_cell(row, [col_ten])
            email_val = None
            if col_email:
                email_val = get_cell(row, [col_email])

            ten_dem = str(ten_dem_val or '').strip()
            ten = str(ten_val or '').strip()

            # build name from ten_dem + ten (fallback to user_id)
            name = (ten_dem + ' ' + ten).strip() or user_id

            # build email; prefer a supplied clean email (contains '@' and no spaces),
            # otherwise build as <ten><user_id>@student.nctu.edu.vn using sanitized name
            raw_email = str(email_val or '').strip()
            if raw_email and '@' in raw_email and ' ' not in raw_email:
                email = raw_email
            else:
                # prefer using given name (ten) then ten_dem as prefix; sanitize to ascii alnum
                name_prefix = sanitize_for_localpart(ten or ten_dem or '')
                if not name_prefix:
                    name_prefix = ''
                email_local = f"{name_prefix}{user_id}"
                # final fallback: just user_id if something goes wrong
                if not email_local:
                    email_local = str(user_id)
                email = f"{email_local}@student.nctu.edu.vn"

            if not user_id:
                errors.append({'index': int(idx), 'error': 'missing user_id'})
                continue

            # skip existing
            if user_service.get_user_by_user_id(db, user_id):
                errors.append({'index': int(idx), 'user_id': user_id, 'error': 'exists'})
                continue

            name = (ten_dem + ' ' + ten).strip() or user_id
            # debug log per-row before creation to capture incoming class_id mapping
            try:
                logging.getLogger(__name__).debug('bulk_upload row %d -> creating user_id=%s with class_id=%r (mapped name=%s, email=%s)', idx, user_id, class_id, name, email)
            except Exception:
                # logging should never abort processing; record the exception and continue
                logging.getLogger(__name__).exception('Failed to write debug log for bulk_upload row %s', idx)
            
            try:
                u = user_service.create_user(
                    db, 
                    user_id=user_id, 
                    name=name, 
                    email=email, 
                    password=user_id, 
                    is_teacher=False, 
                    class_id=None
                )
            except Exception as e:
                try:
                    db.rollback()
                except Exception:
                    pass
                errors.append({
                    'index': int(idx), 
                    'user_id': user_id, 
                    'error': f'create_user_failed: {e}'
                    })
                continue
            
            if class_id:
                try:
                    res = enrollment_service.create_enrollment(db, user_id, class_id)
                    if res.get('error'):
                        # record enrollment error but keep the created user in response
                        errors.append({
                            'index': int(idx), 
                            'user_id': user_id, 
                            'error': f"enrollment_error: {res.get('error')}"
                            })
                    else:
                        try:
                            logging.getLogger(__name__).debug('bulk_upload: enrollment created for user %s into %s', user_id, class_id)
                        except Exception:
                            logging.getLogger(__name__).exception('Failed to write debug log for enrollment for user %s', user_id)
                        finally:
                            pass
                except Exception as e:
                    try:
                        db.rollback()
                    except Exception:
                        pass
                    errors.append({
                        'index': int(idx), 
                        'user_id': user_id, 
                        'error': f'enrollment_exception: {e}'
                        })

            created.append(u)
        except Exception as e:
            try:
                db.rollback()
            except Exception:
                pass
            errors.append({'index': int(idx), 'error': str(e)})

    try:
        logging.getLogger(__name__).warning('bulk_upload_users encountered %d errors', len(errors))
    except Exception:
        logging.getLogger(__name__).exception('Failed to log bulk_upload error summary')

    # Serialize created ORM objects to plain dicts using the UserOut schema so
    # the response contains JSON-serializable data and doesn't trigger
    # pydantic_core.PydanticSerializationError when SQLAlchemy models are present.
    created_serialized = []
    for u in created:
        try:
            # pydantic v2: model_validate + model_dump
            if hasattr(UserOut, 'model_validate'):
                out = UserOut.model_validate(u).model_dump()
            else:
                # fallback for pydantic v1 compatibility
                out = UserOut.from_orm(u).dict()
        except Exception:
            try:
                # last-resort fallback: try to use __dict__ but remove SQLAlchemy internals
                d = dict(getattr(u, '__dict__', {}) or {})
                d.pop('_sa_instance_state', None)
                out = d
            except Exception:
                out = {}
        created_serialized.append(out)

    return {"created": created_serialized, "errors": errors}


@router.post('/users/bulk-preview')
async def bulk_preview_users(file: UploadFile = File(...), header_row: int | None = Form(None), sheet_name: str | None = Form(None), db: Session = Depends(get_db), _=Depends(get_teacher_user)):

    # Kiem tra tệp đã tải lên
    try:
        contents = await file.read()
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, 
            detail=f"Đọc tệp tin bị lỗi: {e}"
            )

    # Kiểm tra tệp Excel/CSV sử dụng pandas
    try:
        import pandas as pd
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, 
            detail="pandas is required on the server to parse Excel/CSV files. Install pandas and openpyxl in your environment."
            )

    # Kiểm tra tệp Excel/CSV sử dụng pandas
    try:
        try:
            read_kwargs = {}
            if sheet_name:
                read_kwargs['sheet_name'] = sheet_name
            if header_row:
                # pandas header is 0-based, user supplies 1-based
                try:
                    df = pd.read_excel(io.BytesIO(contents), header=header_row-1, **read_kwargs)
                except Exception:
                    # fallback to default inference
                    df = pd.read_excel(io.BytesIO(contents), **read_kwargs)
            else:
                df = pd.read_excel(io.BytesIO(contents), **read_kwargs)
        except Exception:
            df = pd.read_csv(io.StringIO(contents.decode('utf-8')))
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Đọc tệp tin bị lỗi: {e}"
        )

    # Start reading data from row 8 (1-based). Many exported Excel files contain
    # report headers in the first 7 rows. Also trim trailing 'Tổng'/'Tổng cộng' rows
    try:
        if len(df) >= 8:
            df = df.iloc[7:].copy()
        # drop trailing all-NaN rows
        while len(df) > 0 and df.tail(1).isna().all(axis=1).iloc[0]:
            df = df.iloc[:-1]

        # drop trailing rows where any cell contains the word 'tổng' (case-insensitive)
        def row_has_total(row):
            for v in row:
                try:
                    if v is None:
                        continue
                    if isinstance(v, str) and 'tổng' in v.lower():
                        return True
                    if 'tổng' in str(v).lower():
                        return True
                except Exception:
                    continue
            return False

        while len(df) > 0 and row_has_total(df.tail(1).iloc[0]):
            df = df.iloc[:-1]
    except Exception:
        # if trimming fails, keep original df
        pass

    # produce preview
    cols = list(df.columns)
    preview_rows = []
    for _, r in df.head(10).iterrows():
        # if this row is a total/summary row, stop adding preview rows
        try:
            if row_has_total(r):
                break
        except Exception:
            pass
        row_obj = {}
        for c in cols:
            v = r[c]
            try:
                if pd.isna(v):
                    row_obj[str(c)] = None
                    continue
            except Exception as e:
                return {
                    "message": f"Invalid cell value at column {c}: {e}",
                }
            
            try:
                import numpy as np
                if isinstance(v, (np.floating, np.integer)):
                    fv = float(v)
                    if fv.is_integer():
                        row_obj[str(c)] = str(int(fv))
                        continue

            except Exception:
                # fallback for python native types
                if isinstance(v, (int, float)):
                    try:
                        if float(v).is_integer():
                            row_obj[str(c)] = str(int(v))
                            continue
                    except Exception:
                        pass
            s = str(v)
            if s.endswith('.0') and s[:-2].isdigit():
                row_obj[str(c)] = s[:-2]
            else:
                row_obj[str(c)] = s
        obj = row_obj
        preview_rows.append(obj)

    # build a server-side suggested mapping (helps frontend choose defaults)
    def pick_candidate(candidates):
        for cand in candidates:
            if cand is None:
                continue
            for col in cols:
                try:
                    if str(col).strip().lower() == str(cand).strip().lower():
                        return col
                except Exception:
                    continue
        return ''

    suggested_mapping = {
        'user_id': pick_candidate(['Mã sinh viên','Mã sinh viên', 'ma_sinh_vien', 'mã sinh viên', 'mssv', 'id', 'user_id']),
        'ten_dem': pick_candidate(['Tên đệm','Họ đệm', 'Ho dem', 'ho_dem', 'ten_dem', 'tên đệm', 'tên_đệm', 'middle_name']),
        'ten': pick_candidate(['Tên', 'ten', 'tên', 'last_name', 'given_name']),
        'email': pick_candidate(['email', 'e-mail', 'mail'])
    }

    return {"columns": cols, "rows": preview_rows, "suggested_mapping": suggested_mapping}


@router.get("/notifications")
def get_notifications(only_unread: bool = False, limit: int = 50, offset: int = 0, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    user = user_service.get_user_by_user_id(db, current_user.user_id)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, 
            detail="Không tìm thấy người dùng")

    notifs = user.notifications or []
    # optional filter
    if only_unread:
        notifs = [n for n in notifs if not n.get("read", False)]

    # sort by created_at desc if present
    try:
        notifs.sort(key=lambda x: x.get("created_at", ""), reverse=True)
    except Exception as e:
        return {
            "message": f"Failed to sort notifications: {e}",
        }

    # pagination
    start = offset
    end = offset + limit
    page = notifs[start:end]
    return {"notifications": page, "total": len(notifs)}


@router.patch("/notifications/{notification_id}/read")
def mark_notification_read(notification_id: str, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    from app.models.user import User
    # Lock user's row
    user = db.query(User).filter(User.user_id == current_user.user_id).with_for_update().first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, 
            detail="Không tìm thấy người dùng"
            )

    notifs = user.notifications or []
    for n in notifs:
        if n.get("id") == notification_id:
            n["read"] = True
            n["read_at"] = __import__('datetime').datetime.utcnow().isoformat() + 'Z'
            user.notifications = notifs
            db.add(user)
            db.commit()
            db.refresh(user)
            return {"message": "Marked read", "notification": n}

    raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Notification not found")


@router.delete("/notifications/{notification_id}")
def delete_notification(notification_id: str, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    from app.models.user import User
    user = db.query(User).filter(User.user_id == current_user.user_id).with_for_update().first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, 
            detail="Không tìm thấy người dùng"
        )

    notifs = user.notifications or []
    new_notifs = [n for n in notifs if n.get("id") != notification_id]
    if len(new_notifs) == len(notifs):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Không tìm thấy thông báo")

    user.notifications = new_notifs
    db.add(user)
    db.commit()
    db.refresh(user)
    return {
        "message": "Xóa thông báo thành công", 
        "notification_id": notification_id
        }


@router.get('/debug/users/{user_id}/notifications')
def debug_get_user_notifications(user_id: str, db: Session = Depends(get_db), _=Depends(get_teacher_user)):
    from app.services import user as user_service
    user = user_service.get_user_by_user_id(db, user_id)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Không tìm thấy người dùng"
            )
    
    return {
        "user_id": user.user_id, 
        "notifications": user.notifications or []
        }


@router.get('/users/{user_id}/face-info')
def get_user_face_info(user_id: str, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    if current_user.user_id != user_id and not current_user.is_teacher:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, 
            detail="Không có quyền truy cập"
        )

    # ensure user exists
    from app.services import user as user_service
    user = user_service.get_user_by_user_id(db, user_id)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, 
            detail="Không tìm thấy người dùng"
            )

    try:
        from app.models.face_encoding import FaceEncoding
        q = db.query(FaceEncoding).filter(FaceEncoding.user_id == user_id)
        count = q.count()
        last = q.order_by(FaceEncoding.created_at.desc()).first()
        last_image = last.image_path if last else None
    except Exception:   
        logging.exception("Failed to query face encodings")
        count = 0
        last_image = None

    return {
        "has_face": count > 0, 
        "count": count, 
        "last_image_url": last_image
        }