# Danh sách endpoint HTTP (router)

Tài liệu này tóm tắt tất cả các endpoint API triển khai dưới `app/api/routers/`.
Với mỗi endpoint: phương thức HTTP, đường dẫn đầy đủ, ghi chú xác thực, tham số và mô tả ngắn.

Tiền tố gốc: `/api/v1`

---

## Xác thực (Auth)

### POST /api/v1/login
- Phương thức: POST
- Xác thực: công khai (trả về token)
- Body: JSON { user_id, password, is_teacher? }
- Response: { access_token, token_type }
- Mô tả: Xác thực người dùng và trả về Bearer token. Tham số tùy chọn `is_teacher` có thể dùng để yêu cầu token cho vai trò giảng viên.

---

## Người dùng (/users)

### POST /api/v1/users
- Phương thức: POST
- Xác thực: yêu cầu quyền giảng viên (teacher) (phụ thuộc `get_teacher_user`)
- Body: `UserCreate` (user_id, name, email, password, is_teacher)
- Response: user vừa tạo
- Mô tả: Tạo người dùng mới (chỉ giảng viên được phép).

### GET /api/v1/users
- Phương thức: GET
- Xác thực: yêu cầu giảng viên
- Query: none
- Response: danh sách user (sinh viên)
- Mô tả: Trả về tất cả người dùng không phải giảng viên (sinh viên).

### GET /api/v1/users/{user_id}
- Phương thức: GET
- Xác thực: user hiện tại hoặc giảng viên (phụ thuộc `get_current_user`)
- Path param: user_id
- Response: object user
- Mô tả: Lấy profile user. Cho phép user đó hoặc giảng viên truy cập.

### PUT /api/v1/users/{user_id}
- Phương thức: PUT
- Xác thực: user hiện tại hoặc giảng viên
- Path param: user_id
- Body: payload `UserUpdate`
- Response: user đã được cập nhật
- Mô tả: Cập nhật thông tin user (bản thân hoặc giảng viên).

### DELETE /api/v1/users/{user_id}
- Phương thức: DELETE
- Xác thực: yêu cầu giảng viên
- Path param: user_id
- Mô tả: Xóa user (chỉ giảng viên).

### POST /api/v1/users/{user_id}/register-face
- Phương thức: POST (multipart/form-data)
- Xác thực: chủ sở hữu (user đó) hoặc giảng viên
- Path param: user_id
- Body: form-data với `file` (UploadFile) — ảnh
- Response: { message, image_url, embedding_len }
- Mô tả: Tải ảnh lên và đăng ký khuôn mặt cho user (upload lên Cloudinary, tính embedding qua DeepFace nếu có, lưu FaceEncoding). Endpoint chấp nhận file và sẽ cố gắng dùng bất kỳ key file nào được gửi.

### GET /api/v1/notifications
- Phương thức: GET
- Xác thực: user hiện tại
- Query: only_unread (bool), limit, offset
- Response: { notifications: [...], total }
- Mô tả: Trả về mảng notifications cho user hiện tại (lưu trong `users.notifications` dưới dạng JSONB).

### PATCH /api/v1/notifications/{notification_id}/read
- Phương thức: PATCH
- Xác thực: user hiện tại
- Path param: notification_id
- Mô tả: Đánh dấu notification là đã đọc cho user hiện tại. Sử dụng khoá hàng (SELECT ... FOR UPDATE) để tránh race condition khi cập nhật JSONB.

### DELETE /api/v1/notifications/{notification_id}
- Phương thức: DELETE
- Xác thực: user hiện tại
- Path param: notification_id
- Mô tả: Xóa một notification khỏi mảng notifications của user hiện tại.

### GET /api/v1/debug/users/{user_id}/notifications
- Phương thức: GET
- Xác thực: yêu cầu giảng viên
- Path param: user_id
- Mô tả: Endpoint debug trả về JSON thô của notifications lưu cho user cụ thể (chỉ giảng viên mới gọi được).

---

## Khóa học (Courses)

### POST /api/v1/courses
- Phương thức: POST
- Xác thực: giảng viên
- Body: `CourseCreate` (course_id, name, num_sessions, ...)
- Response: { course_id, message }
- Mô tả: Tạo khoá học. Chỉ giảng viên được tạo.

### POST /api/v1/courses/{course_id}/enroll
- Phương thức: POST
- Xác thực: giảng viên chủ sở hữu khoá học (kiểm tra `course.teacher_id`)
- Path param: course_id
- Body: JSON { user_id }
- Mô tả: Ghi danh sinh viên vào khoá học. Sử dụng `enrollment_service.create_enrollment`.

### GET /api/v1/courses
- Phương thức: GET
- Xác thực: công khai
- Response: danh sách khoá học
- Mô tả: Liệt kê các khoá học có sẵn.

### GET /api/v1/courses/{course_id}
- Phương thức: GET
- Xác thực: công khai
- Path param: course_id
- Mô tả: Lấy chi tiết khoá học.

### GET /api/v1/courses/{course_id}/students
- Phương thức: GET
- Xác thực: yêu cầu giảng viên
- Path param: course_id
- Mô tả: Trả về sinh viên đã ghi danh trong khoá học.

### PUT /api/v1/courses/{course_id}
- Phương thức: PUT
- Xác thực: giảng viên chủ sở hữu khoá học
- Body: CourseUpdate
- Mô tả: Cập nhật thông tin khoá học (chỉ owner có quyền).

### DELETE /api/v1/courses/{course_id}
- Phương thức: DELETE
- Xác thực: giảng viên chủ sở hữu khoá học
- Mô tả: Xóa khoá học (owner-only).

### POST /api/v1/courses/{course_id}/request-attendance
- Phương thức: POST
- Xác thực: giảng viên chủ sở hữu khoá học
- Path param: course_id
- Query param: debug (bool)
- Response: { message, notified } (hoặc debug: thông tin chi tiết cho từng user)
- Mô tả: Tăng `course.current_session`, tạo một `AttendanceSession` qua `attendance_service`, và thêm các object notification cho từng sinh viên đã ghi danh (sử dụng SELECT ... FOR UPDATE + append JSONB). Trả về số lượng sinh viên được thông báo.

### POST /api/v1/courses/{course_id}/resend-missing-notifications
- Phương thức: POST
- Xác thực: giảng viên chủ sở hữu khoá học
- Path param: course_id
- Mô tả: Thêm lại các notifications bị thiếu cho các session đã qua tới `course.current_session` cho từng sinh viên (công cụ sửa lỗi).

### POST /api/v1/courses/{course_id}/force-notifications
- Phương thức: POST
- Xác thực: giảng viên chủ sở hữu khoá học
- Path param: course_id
- Mô tả: Ghi đè (force) notifications cho sinh viên đã ghi danh (xóa notifications hiện tại cho khoá học này, sau đó tạo lại cho các session 1..current_session). Dùng cẩn thận (hành động admin).

---

## Nhận diện (Recognition)

### POST /api/v1/recognize
- Phương thức: POST (multipart/form-data)
- Xác thực: không (webhook camera) — handler hiện công khai; có thể bảo vệ trong production
- Form fields: course_id (str), camera_id (tùy chọn), session_number (int, tùy chọn), file (UploadFile)
- Mô tả: Webhook camera. Upload ảnh lên Cloudinary (nếu cấu hình), gọi `face_recognition.find_best_match` trên toàn ảnh (POC), ghi `RecognitionLog`, và đảm bảo `AttendanceSession` tồn tại cho session_number nếu có.
- Response: { message: "Received", match: {...} }

### POST /api/v1/recognize/class
- Phương thức: POST (multipart/form-data)
- Xác thực: yêu cầu giảng viên
- Form fields: course_id, session_number (tùy chọn), file (UploadFile)
- Mô tả: Nhận diện ảnh lớp do giảng viên upload. Upload ảnh lên Cloudinary, detect nhiều mặt bằng `app.services.detector.detect_faces` (ưu tiên ultralytics YOLO, fallback OpenCV Haar), crop từng mặt, gọi `face_recognition.find_best_match` cho mỗi mặt, và tạo một `RecognitionLog` cho mỗi mặt khớp. Trả về mảng `matches` (mỗi match gồm `user_id`, `confidence` và `bbox` nếu có).
- Ghi chú: Nếu thư viện detector không cài, sẽ fallback về nhận diện một mặt. Để bật multi-face detection, xem `docs/DETECTION_SETUP.md`.

### POST /api/v1/recognize/late
- Phương thức: POST
- Xác thực: yêu cầu giảng viên
- Body/form: user_id, course_id, session_number
- Mô tả: Giảng viên xác nhận học sinh đến muộn — ủy quyền cho `attendance_service.mark_late` để cập nhật hoặc tạo RecognitionLog và đặt `attendance_status='late'` cùng `approved_by`.
- Response: { message: "Marked late", log_id }

### GET /api/v1/attendance/{course_id}/{session_number}
- Phương thức: GET
- Xác thực: yêu cầu giảng viên
- Path params: course_id, session_number
- Mô tả: Trả về danh sách điểm danh cho một session. Thu thập RecognitionLog cho session và trả về `user_id`, `status` (tính từ `attendance_status` hoặc heuristics), `confidence`, và `log_id`.
- Ghi chú: Hiện chưa hoàn thiện phần tính toán cho sinh viên không có log; endpoint trả về các users có log (present) thôi.

### POST /api/v1/manual-recognize
- Phương thức: POST
- Xác thực: yêu cầu giảng viên
- Form fields: course_id, user_id, file (tùy chọn)
- Mô tả: Tạo RecognitionLog thủ công cho một user (audit/manual). Trả về `log_id` vừa tạo.

---

## Ghi chú, tiện ích và hành vi
- Nhiều endpoint sử dụng Cloudinary qua `app/services/cloudinary_helper.py` để upload ảnh; ở chế độ DEBUG helper có thể trả về mock URL.
- Face matching được implement trong `app/services/face_recognition.py`. Nó cố dùng DeepFace nếu được cài; nếu không phần POC có thể trả None (no match) hoặc dùng các embedding đã lưu trong `face_encodings`.
- Multi-face detection hỗ trợ qua `app/services/detector.py` (ưu tiên ultralytics YOLO; fallback OpenCV Haar cascade).
- Notifications lưu trong cột `users.notifications` kiểu JSONB. Code sử dụng `SELECT ... FOR UPDATE` để tránh lost-update khi append JSONB.
- Các file migration Alembic nằm trong `alembic/versions/` — chạy migration trước khi sử dụng tính năng attendance/recognition.

---

Nếu bạn muốn, tôi có thể:
- Xuất danh sách này sang định dạng OpenAPI / Swagger (tóm tắt) hoặc tự động tạo collection Postman, hoặc
- Thêm mẫu yêu cầu / phản hồi cho từng endpoint vào `docs/LIST_ROUTER.md`.
