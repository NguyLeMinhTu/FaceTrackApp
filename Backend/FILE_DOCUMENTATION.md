# Backend File Documentation

## Core Application Files

### app/main.py
**Tác dụng:** Tạo ứng dụng FastAPI chính, cấu hình CORS, đăng ký routers, khởi tạo database

**Các hàm:**
- `create_app()` ~ Tạo instance FastAPI với middleware CORS và đăng ký routers
- `on_startup()` ~ Event startup để tự động tạo các bảng DB khi ứng dụng khởi động

---

### app/config.py
**Tác dụng:** Cấu hình ứng dụng sử dụng Pydantic Settings, tải biến môi trường từ .env

**Các lớp:**
- `Settings` ~ Lớp Pydantic chứa tất cả cài đặt ứng dụng (DB_URL, JWT, thresholds, CORS, Cloudinary, v.v.)

**Các biến module:**
- `settings` ~ Instance Settings global được tạo để sử dụng trong toàn bộ ứng dụng

---

### app/database.py
**Tác dụng:** Cấu hình kết nối database PostgreSQL, tạo session factory và Base ORM

**Các hàm:**
- `create_tables()` ~ Tạo tất cả các bảng trong database dựa trên metadata của Base

**Các biến module:**
- `engine` ~ SQLAlchemy engine kết nối PostgreSQL
- `SessionLocal` ~ Session factory để tạo DB sessions
- `Base` ~ Declarative base cho tất cả ORM models

---

### app/dependencies.py
**Tác dụng:** Các phụ thuộc (dependencies) chung cho các tuyến đường FastAPI, xác thực token

**Các hàm:**
- `get_db()` ~ Phụ thuộc lấy DB session cho mỗi request
- `get_current_user()` ~ Phụ thuộc lấy người dùng hiện tại từ JWT token
- `get_teacher_user()` ~ Phụ thuộc kiểm tra người dùng hiện tại có phải là giáo viên

**Các biến module:**
- `security` ~ HTTPBearer cho xác thực token "Bearer"

---

## Database Models (app/models/)

### app/models/user.py
**Tác dụng:** Model SQLAlchemy cho bảng "users", lưu thông tin người dùng (sinh viên, giáo viên)

**Các lớp:**
- `User` ~ Model ORM đại diện cho bảng users với các cột: id, user_id, name, email, phone, password, is_teacher, class_id, department, is_active, has_face, last_face_image, created_at, updated_at, notifications

---

### app/models/course.py
**Tác dụng:** Model SQLAlchemy cho bảng "courses", lưu thông tin khóa học

**Các lớp:**
- `Course` ~ Model ORM đại diện cho bảng courses với các cột: id, course_id, name, teacher_id, start_date, end_date, num_sessions, current_session, created_at, updated_at

---

### app/models/enrollments.py
**Tác dụng:** Model SQLAlchemy cho bảng "enrollments", lưu quan hệ sinh viên - khóa học

**Các lớp:**
- `Enrollment` ~ Model ORM đại diện cho bảng enrollments với các cột: id, student_id, course_id, created_at, enrolled_at_session, unique_enrollment (ràng buộc)

---

### app/models/face_encoding.py
**Tác dụng:** Model SQLAlchemy cho bảng "face_encodings", lưu vector embedding khuôn mặt

**Các lớp:**
- `FaceEncoding` ~ Model ORM đại diện cho bảng face_encodings với các cột: id, user_id, embedding, image_path, has_glasses, created_at, updated_at

---

### app/models/attendance_session.py
**Tác dụng:** Model SQLAlchemy cho bảng "attendance_sessions", lưu thông tin phiên điểm danh

**Các lớp:**
- `AttendanceSession` ~ Model ORM đại diện cho bảng attendance_sessions với các cột: id, course_id, session_number, started_at, ended_at, metadata_, mode, status

---

### app/models/recognition_log.py
**Tác dụng:** Model SQLAlchemy cho bảng "recognition_logs", lưu nhật ký nhận diện khuôn mặt

**Các lớp:**
- `RecognitionLog` ~ Model ORM đại diện cho bảng recognition_logs với các cột: id, timestamp, user_id, course_id, confidence, location, camera_id, image_path, session_number, has_glasses, is_spoofed, status, attendance_status, approved_by

---

## Pydantic Schemas (app/schemas/)

### app/schemas/user.py
**Tác dụng:** Pydantic schemas cho xác thực và phản hồi dữ liệu người dùng

**Các lớp:**
- `UserCreate` ~ Schema tạo người dùng mới (user_id, name, email, password, is_teacher)
- `UserUpdate` ~ Schema cập nhật thông tin người dùng (name, email, phone, is_active)
- `UserOut` ~ Schema trả về thông tin người dùng (user_id, name, email, is_teacher, is_active, phone, class_id, department, has_face, last_face_image)
- `BulkUploadResult` ~ Schema kết quả tải lên hàng loạt (created, errors)

---

### app/schemas/course.py
**Tác dụng:** Pydantic schemas cho xác thực và phản hồi dữ liệu khóa học

**Các lớp:**
- `CourseCreate` ~ Schema tạo khóa học mới (course_id, name, start_date, end_date, num_sessions)
- `CourseOut` ~ Schema trả về thông tin khóa học (course_id, name, teacher_id, start_date, end_date, num_sessions, current_session)
- `CourseUpdate` ~ Schema cập nhật thông tin khóa học (name, start_date, end_date, num_sessions, current_session)

---

### app/schemas/auth.py
**Tác dụng:** Pydantic schemas cho xác thực JWT và yêu cầu đăng nhập

**Các lớp:**
- `Token` ~ Schema trả về access token (access_token, token_type)
- `TokenPayload` ~ Schema nội dung của JWT token (sub, is_teacher, exp)
- `LoginRequest` ~ Schema yêu cầu đăng nhập (user_id, password, is_teacher)

---

### app/schemas/attendance.py
**Tác dụng:** Pydantic schemas cho xác thực và phản hồi dữ liệu phiên điểm danh

**Các lớp:**
- `AttendanceSessionOut` ~ Schema trả về thông tin phiên điểm danh (id, course_id, session_number, mode, status)
- `AttendanceStatusUpdate` ~ Schema cập nhật trạng thái điểm danh (status)

---

## Business Logic Services (app/services/)

### app/services/user.py
**Tác dụng:** Các dịch vụ (services) xử lý logic của người dùng (CRUD operations)

**Các hàm:**
- `get_user_by_user_id()` ~ Lấy người dùng theo user_id từ database
- `create_user()` ~ Tạo người dùng mới với hashed password
- `update_user()` ~ Cập nhật thông tin người dùng
- `delete_user()` ~ Xóa người dùng và các face encodings liên quan

---

### app/services/auth.py
**Tác dụng:** Các dịch vụ xác thực, mã hóa mật khẩu và quản lý JWT token

**Các hàm:**
- `hash_password()` ~ Mã hóa mật khẩu sử dụng pbkdf2_sha256
- `verify_password()` ~ Xác minh mật khẩu với hash đã lưu
- `create_access_token()` ~ Tạo JWT token access
- `decode_token()` ~ Giải mã JWT token

---

### app/services/course.py
**Tác dụng:** Các dịch vụ (services) xử lý logic của khóa học (CRUD operations)

**Các hàm:**
- `create_course()` ~ Tạo khóa học mới
- `get_course_by_id()` ~ Lấy khóa học theo course_id
- `list_courses()` ~ Liệt kê tất cả khóa học (có pagination)
- `update_course()` ~ Cập nhật thông tin khóa học
- `delete_course()` ~ Xóa khóa học
- `update_attendance_session_status()` ~ Cập nhật trạng thái phiên điểm danh

---

### app/services/enrollment.py
**Tác dụng:** Các dịch vụ xử lý logic của đăng ký học phần (enrollment)

**Các hàm:**
- `create_enrollment()` ~ Tạo đăng ký học phần cho sinh viên vào khóa học, kiểm tra ràng buộc single-course, ghi notifications

---

### app/services/attendance.py
**Tác dụng:** Các dịch vụ xử lý logic của điểm danh (attendance) và nhật ký nhận diện

**Các hàm:**
- `request_attendance()` ~ Tạo phiên điểm danh mới, tăng số hiệu phiên của khóa học
- `mark_late()` ~ Đánh dấu một sinh viên trễ trong phiên điểm danh
- `confirm_recognition()` ~ Xác nhận một mục nhận diện khuôn mặt

---

### app/services/face_recognition.py
**Tác dụng:** Dịch vụ nhận diện khuôn mặt sử dụng DeepFace với fallback

**Các hàm:**
- `find_best_match()` ~ Tìm người dùng phù hợp nhất cho ảnh đã cho, trả về {user_id, confidence} hoặc None
- `_get_embedding_from_deepface()` ~ Lấy vector embedding từ DeepFace
- `_cosine_similarity()` ~ Tính toán cosine similarity giữa hai vectors
- `_load_face_encodings()` ~ Tải tất cả face encodings từ database để so khớp

---

### app/services/embedding_utils.py
**Tác dụng:** Các tiện ích tuần tự hóa/giải tuần tự hóa vector embedding khuôn mặt

**Các hàm:**
- `serialize_embedding()` ~ Chuyển đổi danh sách float thành định dạng lưu trữ (list)
- `deserialize_embedding()` ~ Chuyển đổi định dạng lưu trữ thành danh sách float

---

### app/services/detector.py
**Tác dụng:** Wrapper phát hiện khuôn mặt, ưu tiên YOLO rồi fallback OpenCV Haar cascades

**Các hàm:**
- `detect_faces()` ~ Phát hiện khuôn mặt từ ảnh bytes, trả về danh sách bounding boxes (left, top, right, bottom)

---

### app/services/cloudinary_helper.py
**Tác dụng:** Helper functions tải lên/xóa ảnh từ Cloudinary

**Các hàm:**
- `upload_image()` ~ Tải lên ảnh bytes lên Cloudinary, trả về {url, public_id}
- `delete_image()` ~ Xóa ảnh theo public_id từ Cloudinary
- `_ensure_configured()` ~ Kiểm tra cấu hình Cloudinary có hợp lệ không

---

### app/services/report.py
**Tác dụng:** Các dịch vụ tạo báo cáo điểm danh và xuất file Excel

**Các hàm:**
- `get_course_report_rows()` ~ Lấy dữ liệu báo cáo cho khóa học (sessions, rows)
- `generate_course_report_excel()` ~ Tạo file Excel báo cáo điểm danh khóa học
- `_resolve_recognition_rows()` ~ Giải quyết trạng thái điểm danh từ nhật ký nhận diện

---

## API Routes (app/api/routers/)

### app/api/routers/auth.py
**Tác dụng:** Các endpoints (routers) xác thực người dùng

**Các endpoints:**
- `POST /api/v1/login` ~ Đăng nhập người dùng, trả về JWT access token

---

### app/api/routers/users.py
**Tác dụng:** Các endpoints (routers) CRUD cho người dùng (users), đăng ký khuôn mặt, tải lên ảnh

**Các endpoints:**
- `POST /api/v1/users` ~ Tạo người dùng mới (chỉ giáo viên)
- `GET /api/v1/users` ~ Liệt kê danh sách sinh viên (chỉ giáo viên)
- `GET /api/v1/users/{user_id}` ~ Lấy thông tin người dùng (chính họ hoặc giáo viên)
- `PUT /api/v1/users/{user_id}` ~ Cập nhật người dùng (chính họ hoặc giáo viên)
- `DELETE /api/v1/users/{user_id}` ~ Xóa người dùng (chỉ giáo viên)
- `POST /api/v1/users/{user_id}/register-face` ~ Đăng ký ảnh khuôn mặt
- `POST /api/v1/users/bulk-upload` ~ Tải lên hàng loạt người dùng từ file

---

### app/api/routers/courses.py
**Tác dụng:** Các endpoints (routers) CRUD cho khóa học, đăng ký học viên, điểm danh, báo cáo

**Các endpoints:**
- `POST /api/v1/courses` ~ Tạo khóa học mới (chỉ giáo viên)
- `GET /api/v1/courses` ~ Liệt kê khóa học
- `GET /api/v1/courses/{course_id}` ~ Lấy thông tin khóa học
- `PUT /api/v1/courses/{course_id}` ~ Cập nhật khóa học
- `DELETE /api/v1/courses/{course_id}` ~ Xóa khóa học
- `POST /api/v1/courses/{course_id}/enroll` ~ Đăng ký sinh viên vào khóa học
- `POST /api/v1/courses/{course_id}/start-attendance` ~ Bắt đầu phiên điểm danh
- `GET /api/v1/courses/{course_id}/report` ~ Tải báo cáo điểm danh dưới dạng Excel

---

### app/api/routers/recognize.py
**Tác dụng:** Các endpoints (routers) nhận diện khuôn mặt, xử lý webhook camera

**Các endpoints:**
- `POST /api/v1/recognize` ~ Webhook nhận ảnh từ camera, chạy nhận diện, lưu nhật ký
- `POST /api/v1/recognize/batch` ~ Tải lên ảnh lớp học với nhiều khuôn mặt, xử lý hàng loạt

---

## Tóm tắt Kiến trúc

### Cấu trúc thư mục:
```
app/
├── main.py                 # Entry point FastAPI
├── config.py              # Cấu hình ứng dụng
├── database.py            # Kết nối database
├── dependencies.py        # Các dependencies chung
├── models/                # ORM models (User, Course, etc.)
├── schemas/               # Pydantic schemas (validation, serialization)
├── services/              # Business logic
│   ├── user.py           # User operations
│   ├── auth.py           # Authentication & JWT
│   ├── course.py         # Course operations
│   ├── enrollment.py     # Enrollment logic
│   ├── attendance.py     # Attendance management
│   ├── face_recognition.py # Face recognition
│   ├── detector.py       # Face detection
│   ├── cloudinary_helper.py # Image upload/delete
│   ├── embedding_utils.py   # Embedding serialization
│   └── report.py         # Report generation
└── api/routers/           # API endpoints
    ├── auth.py           # Auth endpoints
    ├── users.py          # User CRUD endpoints
    ├── courses.py        # Course endpoints
    └── recognize.py      # Face recognition endpoints
```

### Quy trình xác thực:
1. Client gửi `POST /api/v1/login` với user_id & password
2. `auth.py` router gọi `verify_password()` từ `auth.py` service
3. Nếu thành công, `create_access_token()` tạo JWT token
4. Client sử dụng token trong header `Authorization: Bearer <token>`
5. `get_current_user()` dependency kiểm tra token cho mỗi protected endpoint

### Quy trình nhận diện khuôn mặt:
1. Camera gửi ảnh tới `POST /api/v1/recognize`
2. Ảnh được tải lên Cloudinary
3. `face_recognition.find_best_match()` so khớp embedding với database
4. Kết quả lưu vào `recognition_logs`
5. Điểm danh được ghi nhận (on_time/late/absent)
