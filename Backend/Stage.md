# Các giai đoạn triển khai
- Dự án được chia thành các giai đoạn logic để đảm bảo phát triển dần dần, từ setup cơ bản đến tích hợp đầy đủ và testing. 
- Mỗi giai đoạn có mục tiêu rõ ràng, các file cần tạo và chỉnh sửa.

## Giai đoạn 1: Thiết lập môi trường và cấu trúc dự án [DONE]
### Mục tiêu:
- Tạo nền tảng cơ bản cho ứng dụng FastAPI,
- Thiết lập dependencies, và cấu trúc thư mục. 
- Đảm bảo app có thể run với một endpoint hello world.

### Tạo file: (ĐÃ HOÀN THÀNH)
- `app/__init__.py`,
- `app/main.py`,
- `app/config.py`,
- `requirements.txt`,
- `.env` (tạo/ghi mẫu `.env.example` / khuyến nghị chỉnh sửa), 

### Ghi chú trạng thái
- Phase 1 files scaffolded: app package, minimal `app/main.py` with `/health`, `app/config.py` (Pydantic settings), `requirements.txt` and `.env` template. Ready for Phase 2.

### Chỉnh sửa file:
> Không có (giai đoạn đầu).

## Giai đoạn 2: Thiết lập cơ sở dữ liệu và models
### Mục tiêu:
- Kết nối PostgreSQL, 
- Định nghĩa models cho các bảng (users, face_encodings, recognition_logs, system_config, courses),
- Setup migrations để tạo bảng.

### Tạo file:
- `app/database.py`,
- `app/models/__init__.py`,
- `app/models/user.py`,
- `app/models/face_encoding.py`,
- `app/models/recognition_log.py`,
- `app/models/system_config.py`,
- `app/models/course.py`,
### Chỉnh sửa file:
- `app/main.py` 
- (thêm DB session dependency),requirements.txt (thêm sqlalchemy, psycopg2).

### Trạng thái: ĐÃ HOÀN THÀNH (DEV-READY)

- Phase 2 đã scaffold xong và đủ để phát triển tính năng tiếp theo: đã tạo `app/database.py`, các model (`app/models/*.py`), script tiện ích `scripts/init_db.py`, và `app/main.py` đã được cập nhật để tạo bảng ở startup (với cơ chế fallback an toàn).
- Lưu ý quan trọng: để tránh lỗi trên các máy Postgres không có extension pgvector, trường `face_encodings.embedding` hiện lưu dưới dạng JSON (dễ phát triển local). Việc chuyển sang `VECTOR(512)` và tạo index HNSW được giữ lại cho môi trường production hoặc khi dùng Postgres có pgvector (xem phần gợi ý Docker trong repository).

### Công việc còn lại (để production-ready)
- Thiết lập Alembic và tạo migration initial (khuyến nghị). Hiện tại `create_all()` được dùng cho dev.
- Nếu cần dùng pgvector ở dev, dùng Docker image có pgvector (ví dụ `ankane/pgvector:postgres-17`) và cập nhật model `face_encodings` để dùng `pgvector.Vector(512)` rồi tạo migration chuyển JSON→VECTOR và index HNSW.
- Thêm các CHECK constraints chi tiết và migration để đảm bảo ràng buộc DB ở mức SQL (ví dụ confidence BETWEEN 0 AND 1, status IN (...)).


## Giai đoạn 3: Triển khai authentication và user management APIs
### Mục tiêu:
- Xử lý login với JWT, 
- CRUD cho users (tạo, lấy, cập nhật, xóa user), 
- bao gồm đăng ký/cập nhật khuôn mặt,
- Triển khai phân quyền dựa trên is_teacher.
- Sau khi đã viết api cho user sẽ thực hiện kiểm thử tính năng CRUD của users dự án

### Tạo file:
- `app/schemas/__init__.py`,
- `app/schemas/user.py`,
- `app/schemas/auth.py`,

- `app/services/__init__.py`,
- `app/services/auth.py`,
- `app/services/user.py`,

- `app/dependencies.py`,

- `app/api/__init__.py`,
- `app/api/routers/__init__.py`,
- `app/api/routers/users.py`,
- `app/api/routers/auth.py`.
### Chỉnh sửa file:
- `app/main.py` (include routers),
- `app/config.py` (thêm JWT secret),
- `requirements.txt` (thêm pyjwt, passlib[bcrypt]).

### Trạng thái: ĐÃ HOÀN THÀNH (DEV-READY)

- Các endpoint authentication và user CRUD đã được triển khai: `/api/v1/login`, `/api/v1/users` (POST, GET list, GET/{id}, PUT/{id}, DELETE/{id}).
- Logic hashing/verification (password), JWT tạo/giải mã, và dependency kiểm tra quyền (`get_current_user`, `get_teacher_user`) đã có.
- Một số vấn đề tương thích (bcrypt 72-byte, Pydantic v2 `orm_mode`) đã được xử lý.

### Ghi chú / công việc còn lại (khuyến nghị)
- Thêm unit/integration tests cho auth và user CRUD (pytest + httpx) để đảm bảo ổn định.
- Thêm Postman collection hoặc ví dụ trong README để QA thủ công nhanh.
- Cải thiện xử lý lỗi DB (bắt IntegrityError cho unique constraints) và log chi tiết hơn.


## Giai đoạn 4: Tích hợp mô hình AI và recognition APIs
### Mục tiêu:
- Tích hợp `DeepFace + YOLOv8` cho recognition, anti-spoofing, phát hiện kính;
- Triển khai `endpoints /recognize` và `/manual-recognize`; 
- Lưu logs vào DB.

### DeepFace:
- Model: VGG-Face
- Weight: weights/deepface/vgg-face-weights.h5

### YOLOv8 (cho phát hiện đeo kính và chống giả mạo):
- Weight: weights/yolov8/best.pt
- Nhãn: ["face_without_glasses", "face_with_glasses"]

### Tạo file:
- `app/schemas/recognize.py`,
- `app/services/face_recognition.py`,
- `app/services/logging.py`,
- `app/api/routers/recognize.py`,
- `weights/deepface/` (thư mục), #ĐÃ CÓ
- `weights/yolov8/` (thư mục). # ĐÃ CÓ

### Chỉnh sửa file:
- `app/main.py` (include recognize router),
- `app/dependencies.py` (thêm file upload handling),
- `requirements.txt` (thêm deepface, ultralytics, opencv-python).

## Giai đoạn 5: Testing, optimization và deployment
### Mục tiêu:
- Viết tests cho các endpoints, 
- Tối ưu (e.g., rate limiting, thresholds từ system_config), 
- Chuẩn bị deployment (Docker).

### Tạo file:
- `tests/__init__.py`,
- `tests/test_users.py`,
- `tests/test_auth.py`,
- `tests/test_recognize.py`,
- `Dockerfile`, 
- `docker-compose.yml`.

### Chỉnh sửa file:
- `app/config.py` (thêm rate limit config),
- `app/dependencies.py` (thêm rate limiter),
- `requirements.txt` (thêm pytest, httpx cho testing).