
# DeepFaceApp - Hệ Thống Điểm Danh Nhận Diện Khuôn Mặt

## 1. Tổng quan dự án
DeepFaceApp là hệ thống điểm danh thông minh sử dụng nhận diện khuôn mặt, gồm:
- **Frontend**: ReactJS (Vite, TailwindCSS), giao diện giáo viên/sinh viên, hỗ trợ camera, upload ảnh, responsive.
- **Backend**: FastAPI (Python), PostgreSQL, DeepFace/YOLOv8, xác thực JWT, bảo mật nhận diện đúng user.

## 2. Tính năng chính
- Đăng nhập, phân quyền giáo viên/sinh viên
- Quản lý lớp học, sinh viên, buổi học
- Điểm danh bằng ảnh/camera, nhận diện khuôn mặt
- Bảo mật: chỉ nhận diện đúng sinh viên đang đăng nhập
- Quản lý lịch sử điểm danh, xuất báo cáo
- Responsive UI, hỗ trợ mobile, tablet

---

## 3. Bảng phân công & task

| Thành viên      | Vai trò         | Module/Task chính                                                                 |
|----------------|-----------------|----------------------------------------------------------------------------------|
| **Quang**   |  (FE)  | Quản lý lớp, buổi học, điểm danh, giao diện giáo viên, import/export, báo cáo     |
| **Nhí**   |  (FE)  | Điểm danh, giao diện sinh viên, camera, upload ảnh, xác thực khuôn mặt            |
| **Quý**   | (BE)      | Auth, user, face encoding, JWT, API users/auth, cloudinary                        |
| **Tú**   | (BE + DB)       | Courses, enrollments, attendance, recognition, API courses/recognize, báo cáo     |
| **Tester**     | Kiểm thử        | Test toàn bộ chức năng, bảo mật, giao diện, báo cáo bug, checklist                |

### Chi tiết task từng người
- **Person 1 (FE - Giáo viên):** main.jsx, App.jsx, context, Attendance.jsx, Management.jsx, Course.jsx, Sidebar, Navbar, ModalAddUser, BulkImportStudents...
- **Person 2 (FE - Sinh viên):** main.jsx, App.jsx, StudentContext, Login.jsx, StudentAttendance.jsx, AttendanceCard (camera, upload, nhận diện)...
- **Person 1 (Backend A):** models user/face_encoding, schemas user/auth, services auth/user/embedding_utils, api/routers auth/users, cloudinary_helper...
- **Person 2 (Backend B):** main.py, config.py, database.py, models course/enrollments/attendance_session, services course/enrollment/attendance/recognition...
- **Tester:** Đọc checklist, test chức năng, bảo mật, giao diện, ghi nhận bug, feedback, tổng hợp báo cáo.

---

## 4. Hướng dẫn cài đặt & chạy dự án

### 4.1. Chuẩn bị môi trường
- Python 3.8+ (khuyến nghị 3.10+)
- Node.js 18+
- PostgreSQL 12+
- Git

### 4.2. Cài đặt Backend
```bash
git clone <repository-url>
cd DeepFaceApp/Backend
python -m venv venv
venv\Scripts\activate  # Windows
pip install -r requirements.txt
# Tạo file .env và cấu hình DATABASE_URL, JWT_SECRET, ...
# Khởi tạo DB nếu cần: python scripts/init_db.py
```

#### Cấu hình môi trường (.env ví dụ)
```env
DATABASE_URL=postgresql://username:password@localhost:5432/facetrack
JWT_SECRET=your-super-secret-key-here
USE_DEEPFACE=false
DEBUG=true
```

### 4.3. Setup Database
```sql
CREATE DATABASE facetrack;
CREATE USER facetrack_user WITH PASSWORD 'your_password';
GRANT ALL PRIVILEGES ON DATABASE facetrack TO facetrack_user;
```
```bash
# Chạy migrations
alembic upgrade head
# Seed data (tùy chọn)
python scripts/seed_teacher.py --user-id admin --name "Administrator" --email admin@example.com --password admin123
```

### 4.4. Chạy Backend
```bash
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
# Production: gunicorn app.main:app -w 4 -k uvicorn.workers.UvicornWorker --bind 0.0.0.0:8000
```

### 4.5. Cài đặt & chạy Frontend
```bash
cd ../../Frontend
npm install
npm run dev
# Truy cập: https://<IP-server>:5173 (VD: https://192.168.1.75:5173)
# Chấp nhận cảnh báo certificate (self-signed)
```

---

### 4.6. Chạy nhanh
```bash
.\run.ps1
```

## 5. Testing & checklist
- Xem file TESTER_TASKS.md để biết các kịch bản test, checklist
- Đảm bảo test trên nhiều thiết bị, trình duyệt
- Kiểm tra bảo mật nhận diện đúng user

### Chạy unit tests backend
```bash
pytest
pytest --cov=app --cov-report=html
```

---

## 6. Cấu trúc thư mục dự án

```
DeepFaceApp/
├── Backend/
│   ├── app/ (api, models, schemas, services, utils)
│   ├── scripts/
│   ├── tests/
│   ├── alembic/
│   ├── requirements.txt
│   └── RUN_BACKEND.md
├── Frontend/
│   ├── src/ (components, pages, context, api, ...)
│   ├── public/
│   ├── package.json
│   └── README.md
├── README.md (file này)
├── TESTER_TASKS.md, FRONTEND1.md, FRONTEND2.md, BACKEND1.md, BACKEND2.md
└── ...
```

---

## 7. Troubleshooting

1. **ImportError: No module named 'pydantic_settings'**
	```bash
	pip install pydantic-settings
	```
2. **Database connection failed**
	- Kiểm tra DATABASE_URL trong .env
	- Đảm bảo PostgreSQL đang chạy
	- Kiểm tra user/password
3. **CUDA out of memory**
	- Giảm batch size trong config
	- Sử dụng CPU thay vì GPU: set USE_DEEPFACE=false
4. **DeepFace model download failed**
	- Kiểm tra kết nối internet
	- Download models thủ công vào thư mục weights/

---

## 8. Giao diện / Screenshots

### Giao diện giáo viên
![Đăng nhập](image/1.png)
![Điểm danh](image/2.png)
![Quản lý](image/3.png)
![Khoá học](image/4.png)
![Lịch sử điểm danh](image/5.png)

### Giao diện sinh viên
![Hồ sơ cá sinh viên](image/6.png)
![Điểm danh sinh viên](image/7.png)

---

## 9. Tài liệu liên quan
- Backend: `Backend/RUN_BACKEND.md`
- Frontend: `FRONTEND1.md`, `FRONTEND2.md`
- Backend modules: `BACKEND1.md`, `BACKEND2.md`
- Tester: `TESTER_TASKS.md`

---

## 10. Ghi chú
- Nếu gặp lỗi port, hãy kill process node/python cũ
- Nếu gặp lỗi HTTPS, chấp nhận certificate self-signed
- Nếu gặp lỗi API, kiểm tra backend đã chạy đúng IP/port
- Đảm bảo frontend và backend cùng LAN để sinh viên truy cập

---

**Mọi thắc mắc, liên hệ nhóm phát triển hoặc xem tài liệu chi tiết trong repo!**
