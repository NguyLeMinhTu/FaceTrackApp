# Stage4 Report — Course & Notifications

Tài liệu này tóm tắt các endpoint liên quan đến "request attendance" và notifications, những file đã chỉnh sửa trong Stage 4, luồng xử lý, cách kiểm thử nhanh (Postman), và khuyến nghị vận hành.

## 1. Tổng quan endpoints mới / đã chỉnh sửa

- POST /api/v1/courses/{course_id}/request-attendance
  - Mô tả: Giảng viên yêu cầu mở buổi điểm danh tiếp theo cho khoá.
  - Hành vi: tăng `course.current_session`; append 1 notification cho sinh viên đã enroll (một thông báo cho buổi mới).
  - Quyền: teacher owner của khóa.
  - Query param: `?debug=true` — trả thêm `per_user` + `errors` (dành cho dev).
  - Response (sản phẩm): { message, notified }

- POST /api/v1/courses/{course_id}/resend-missing-notifications
  - Mô tả: tool admin/teacher để bù các notifications còn thiếu (append-only).
  - Hành vi: tính các session còn thiếu cho từng student và append từng notification cho mỗi session thiếu.
  - Quyền: teacher owner.
  - Response: { message, created, per_user }

- POST /api/v1/courses/{course_id}/force-notifications
  - Mô tả: (power tool) ghi đè notifications cho khoá — xoá các notifications cũ liên quan tới khoá và tạo mới các entries session 1..current_session.
  - Quyền: teacher owner (đây là thao tác mạnh — cân nhắc hạn chế hoặc chuyển thành maintenance script).
  - Response: { message, created, per_user }

- GET /api/v1/notifications
  - Mô tả: Sinh viên lấy danh sách notification của chính họ.
  - Query params: `only_unread` (bool), `limit`, `offset`.
  - Response: { notifications: [...], total }

- PATCH /api/v1/notifications/{notification_id}/read
  - Mô tả: Đánh dấu một notification là read cho current user (SELECT ... FOR UPDATE + cập nhật JSONB).

- DELETE /api/v1/notifications/{notification_id}
  - Mô tả: Xoá một notification khỏi mảng `users.notifications` của current user.

- GET /api/v1/debug/users/{user_id}/notifications
  - Mô tả: Debug endpoint (teacher-only) trả mảng notifications nguyên gốc của user.
  - Lưu ý: bảo vệ / disable trên production nếu cần.

## 2. Các file đã chỉnh sửa / tạo và mô tả thay đổi

Dưới đây là các file đã chỉnh sửa hoặc thêm trong Stage 4 (liệt kê chủ yếu về phần course/notifications):

- `app/models/user.py`
  - Thêm cột `notifications` (JSONB, default `'[]'::jsonb`) để lưu mảng notification cho user.

- `app/models/course.py`
  - Thêm 2 cột: `num_sessions` (int, server_default 0) và `current_session` (int, server_default 0).

- `alembic/versions/0004_add_course_user_fields.py`
  - Migration template: thêm cột `notifications` cho users, thêm `num_sessions` và `current_session` cho courses.

- `app/api/routers/courses.py` (chỉnh sửa lớn)
  - Endpoint: POST `/courses/{course_id}/request-attendance` (tăng session + append notifications).
  - Endpoint: POST `/courses/{course_id}/resend-missing-notifications` (append các notification còn thiếu).
  - Endpoint: POST `/courses/{course_id}/force-notifications` (ghi đè notifications cho course).
  - Logic append an toàn: sử dụng SELECT ... FOR UPDATE để lock row user và append mảng JSONB ở phía Python, commit và refresh.
  - Hỗ trợ `?debug=true` để trả thêm chi tiết per_user/errors trong response (dành cho dev).

- `app/api/routers/users.py`
  - Endpoint: GET `/notifications` (lấy notifications của user hiện tại).
  - Endpoint: PATCH `/notifications/{id}/read` (mark-as-read).
  - Endpoint: DELETE `/notifications/{id}` (xóa notification).
  - Endpoint debug: GET `/debug/users/{user_id}/notifications` (teacher-only).

- `app/services/course.py`
  - Chỉnh `create_course` để chấp nhận `num_sessions` từ payload.

- (Tạm thời) Các thay đổi nhỏ khác: tests, scripts có thể được cập nhật sau.

## 3. Luồng xử lý chính (teacher request-attendance)

1. Giảng viên (teacher) gọi POST /courses/{course_id}/request-attendance với Bearer token.
2. Backend kiểm tra quyền owner (teacher của khóa).
3. Tính `next_session = course.current_session + 1` (kiểm tra num_sessions nếu giới hạn).
4. Ghi `course.current_session = next_session` và commit.
5. Lấy danh sách sinh viên thuộc khóa (bằng bảng enrollments).
6. Với mỗi student: SELECT user row WITH FOR UPDATE -> append notification object -> commit.
7. Tính `notified` = số student được cập nhật thành công.
8. Nếu `debug=true` trả thêm `per_user`/`errors`; mặc định trả {message, notified}.
9. Nếu `notified < expected` (có thể do lỗi một số append), admin có thể gọi `resend-missing-notifications` hoặc người quản trị có thể gọi `force-notifications` (chỉ dùng trong tình huống khẩn cấp).

## 4. Notification object shape

Mỗi notification (mảng trong `users.notifications`) có dạng JSON:

```
{
  "id": "<uuid>",
  "message": "Yêu cầu điểm danh buổi X cho khóa Y",
  "course_id": "TEST123",
  "session": 5,
  "read": false,
  "created_at": "2025-10-01T16:29:24.048543Z"
}
```

## 5. Kiểm thử (Postman) — quick checklist

- Teacher flows:
  1. POST /api/v1/login (teacher) -> lấy token
  2. POST /api/v1/courses -> create course (num_sessions)
  3. POST /api/v1/courses/{course_id}/enroll -> enroll student
  4. POST /api/v1/courses/{course_id}/request-attendance -> kiểm tra response {notified}
  5. Nếu cần debug: POST /api/v1/courses/{course_id}/request-attendance?debug=true
  6. Nếu thiếu notification: POST /api/v1/courses/{course_id}/resend-missing-notifications
  7. (Emergency) POST /api/v1/courses/{course_id}/force-notifications

- Student flows:
  1. POST /api/v1/login (student) -> token
  2. GET /api/v1/notifications -> verify notification list
  3. PATCH /api/v1/notifications/{id}/read -> mark read
  4. DELETE /api/v1/notifications/{id} -> delete

- Debug:
  - GET /api/v1/debug/users/{user_id}/notifications (teacher-only) để xác minh DB raw JSONB

## 6. Lý do một số quyết định kỹ thuật

- Lưu notifications ở `users.notifications` (JSONB) cho nhanh, phù hợp khi số notifications nhỏ/moderate. Tuy nhiên thao tác append đòi hỏi rewrite column (JSONB rewrite) và có rủi ro race; do đó implementation dùng row-level locking (SELECT ... FOR UPDATE) để tránh lost-update.

- `resend-missing-notifications` là append-only repair tool: an toàn hơn `force-notifications`.

- `force-notifications` là công cụ mạnh, ghi đè: chỉ dùng khi thực sự cần. Khuyến nghị: bảo vệ endpoint này hoặc chuyển thành script maintenance.

## 7. Khuyến nghị (ngắn hạn & dài hạn)

- Ngắn hạn:
  - Bật monitoring/logging cho `request-attendance` (log expected vs notified).
  - Giữ `resend-missing-notifications` làm công cụ admin.
  - Bảo vệ `debug` và `force` endpoint (chỉ admin) hoặc xóa `force` endpoint khỏi môi trường production.

- Trung / dài hạn:
  - Migrate `notifications` sang bảng riêng (`notifications` table): mỗi notification là một row (id, user_id, course_id, session, read, created_at). Lợi ích: insert nhanh (INSERT), dễ index, tránh rewrite JSONB, dễ mở rộng.
  - Sau migration, cập nhật endpoints để dùng table mới (INSERT, SELECT, UPDATE, DELETE) và deprecate JSONB.

## 8. Files changed (quick diff summary)

- app/models/user.py: add `notifications = Column(JSONB, ...)`
- app/models/course.py: add `num_sessions`, `current_session`
- alembic/versions/0004_add_course_user_fields.py: migration template
- app/api/routers/courses.py: added request-attendance, resend-missing-notifications, force-notifications logic (plus debug flag)
- app/api/routers/users.py: added GET /notifications, PATCH read, DELETE, debug endpoint
- app/services/course.py: accept num_sessions during create

## 9. Next steps tôi có thể thực hiện giúp bạn

- Implement auto-fallback inside `request-attendance` (khi notified < expected, gọi resend automatically).
- Harden `force-notifications` (require admin role + confirm flag) or remove it.
- Implement notifications table migration (alembic + copy script) and switch endpoints to use it.
- Add unit/integration tests for these flows.

---

Nếu bạn muốn, tôi có thể ngay lập tức:
- Bật auto-fallback vào `request-attendance` (an toàn) — hoặc
- Xóa hoặc giới hạn `force-notifications` (production-safe), hoặc
- Bắt đầu scaffold migration sang `notifications` table.

Cho tôi biết lựa chọn tiếp theo của bạn hoặc nếu cần tôi xuất file này ra nơi khác. Nếu muốn tắt tính năng debug, hoặc ghi log, mình sẽ cập nhật tiếp.

## 10. Recent fixes & migration notes

- Enrolled-at-session behavior: When a student enrolls while a course is already in progress, the backend now records the session number they joined in `enrollments.enrolled_at_session` and immediately appends a notification to the student's `users.notifications` array indicating the course and the session they joined. This is implemented in `app/services/enrollment.py` and requires the `enrolled_at_session` column (see migration below).

- Safe JSONB append: To avoid lost-updates and driver JSON binding issues, notification appends are implemented with a row-level lock: the code SELECTs the user row WITH FOR UPDATE, modifies the notifications array in Python, writes it back and commits. This pattern is used both when enrolling a student and when sending attendance requests.

- Alembic migration fixes you may need to know about:
  - A previous migration file used a revision identifier longer than 32 characters which caused PostgreSQL to raise a "value too long for type character varying(32)" error when Alembic tried to update the `alembic_version` table. To resolve this we introduced a short canonical migration file `0005_add_enrolled_at_session.py` (revision id length <= 32) and adjusted the extra file so the migration history is linear. If you encounter errors, follow the verification steps below.

- Verification / rescue commands (run in `Backend`/PowerShell):

```powershell
cd D:\DeepFaceApp\Backend
# show Alembic heads
alembic heads
# show current DB revision
alembic current
# upgrade to head (after confirming single head)
alembic upgrade head
```

- If Alembic reports multiple heads, run `alembic heads` and upgrade to the specific head id shown:

```powershell
alembic upgrade <head-revision-id>
```

- If a previous failed upgrade left an inconsistent value in the DB, check the alembic_version table and (only if you understand DB state) set it back to the last successful revision before retrying:

```sql
-- run in psql or via your DB client
SELECT * FROM alembic_version;
-- (as last-resort) update the value to the previous known-good revision:
-- UPDATE alembic_version SET version_num = '0004_add_course_user_fields';
```

- Migration files created/updated for this change:
  - `alembic/versions/0005_add_enrolled_at_session.py` — adds `enrolled_at_session` column to `enrollments`.
  - (A duplicate/old 0005 file was adjusted/renamed internally during troubleshooting to prevent alembic writing a >32 char revision id.)

If you'd like, I can also:
- Add a small unit test that verifies `create_enrollment` sets `enrolled_at_session` and appends a notification.
- Convert the notifications storage to a normalized `notifications` table (recommended for scale).

