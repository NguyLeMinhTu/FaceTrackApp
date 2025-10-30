# List of HTTP endpoints (routers)

This document summarizes all API endpoints implemented under `app/api/routers/`.
For each endpoint: HTTP method, full path, authorization notes, parameters and a short description.

Base prefix: `/api/v1`

---

## Auth

### POST /api/v1/login
- Method: POST
- Auth: public (returns token)
- Body: JSON { user_id, password, is_teacher? }
- Response: { access_token, token_type }
- Description: Authenticate a user and return a Bearer token. Optional `is_teacher` can be used to request teacher-role token.

---

## Users (/users)

### POST /api/v1/users
- Method: POST
- Auth: teacher required (Depends get_teacher_user)
- Body: `UserCreate` (user_id, name, email, password, is_teacher)
- Response: created user
- Description: Create a new user (teacher-only).

### GET /api/v1/users
- Method: GET
- Auth: teacher required
- Query: none
- Response: list of student users
- Description: Return all non-teacher users (students).

### GET /api/v1/users/{user_id}
- Method: GET
- Auth: current user or teacher (Depends get_current_user)
- Path param: user_id
- Response: user object
- Description: Read user profile. Allowed for the user themself or teachers.

### PUT /api/v1/users/{user_id}
- Method: PUT
- Auth: current user or teacher
- Path param: user_id
- Body: `UserUpdate` payload
- Response: updated user
- Description: Update user information (self or teacher).

### DELETE /api/v1/users/{user_id}
- Method: DELETE
- Auth: teacher required
- Path param: user_id
- Description: Delete a user (teacher-only).

### POST /api/v1/users/{user_id}/register-face
- Method: POST (multipart/form-data)
- Auth: owner (user themselves) or teacher (Depends get_current_user)
- Path param: user_id
- Body: form-data with `file` (UploadFile) — image
- Response: { message, image_url, embedding_len }
- Description: Upload and register a face for a user (uploads to Cloudinary, computes embedding via DeepFace if available, stores FaceEncoding). Endpoint accepts a file or will attempt to pick any uploaded file key.

### GET /api/v1/notifications
- Method: GET
- Auth: current user (Depends get_current_user)
- Query: only_unread (bool), limit, offset
- Response: { notifications: [...], total }
- Description: Return notifications JSON array for the current user (stored in `users.notifications` JSONB).

### PATCH /api/v1/notifications/{notification_id}/read
- Method: PATCH
- Auth: current user
- Path param: notification_id
- Description: Mark a notification as read for the current user. Uses row-level locking (SELECT ... FOR UPDATE) to append/update JSONB safely.

### DELETE /api/v1/notifications/{notification_id}
- Method: DELETE
- Auth: current user
- Path param: notification_id
- Description: Remove a notification from current user's notifications array.

### GET /api/v1/debug/users/{user_id}/notifications
- Method: GET
- Auth: teacher required (Depends get_teacher_user)
- Path param: user_id
- Description: Debug endpoint to return raw notifications JSON stored for a specific user (teacher-only).

---

## Courses (/courses)

### POST /api/v1/courses
- Method: POST
- Auth: teacher (Depends get_current_user, checks `current_user.is_teacher`)
- Body: `CourseCreate` (course_id, name, num_sessions, ...)
- Response: { course_id, message }
- Description: Create a course. Only teachers can create courses.

### POST /api/v1/courses/{course_id}/enroll
- Method: POST
- Auth: course owner teacher (Depends get_current_user and checks course.teacher_id)
- Path param: course_id
- Body: JSON { user_id }
- Description: Enroll a student into the course. Uses `enrollment_service.create_enrollment`.

### GET /api/v1/courses
- Method: GET
- Auth: public
- Response: list of courses
- Description: List available courses.

### GET /api/v1/courses/{course_id}
- Method: GET
- Auth: public
- Path param: course_id
- Description: Get course details.

### GET /api/v1/courses/{course_id}/students
- Method: GET
- Auth: teacher required
- Path param: course_id
- Description: Return students enrolled in the course.

### PUT /api/v1/courses/{course_id}
- Method: PUT
- Auth: course owner teacher
- Body: CourseUpdate
- Description: Update course details (owner-only).

### DELETE /api/v1/courses/{course_id}
- Method: DELETE
- Auth: course owner teacher
- Description: Delete the course (owner-only).

### POST /api/v1/courses/{course_id}/request-attendance
- Method: POST
- Auth: course owner teacher
- Path param: course_id
- Query param: debug (bool)
- Response: { message, notified } (or debug: per_user detail)
- Description: Increment `course.current_session`, create an `AttendanceSession` via `attendance_service`, and append notification objects per enrolled student (uses SELECT ... FOR UPDATE + per-row JSONB append). Returns how many students were notified.

### POST /api/v1/courses/{course_id}/resend-missing-notifications
- Method: POST
- Auth: course owner teacher
- Path param: course_id
- Description: Append missing notifications for sessions up to `course.current_session` for each enrolled student (repair tool).

### POST /api/v1/courses/{course_id}/force-notifications
- Method: POST
- Auth: course owner teacher
- Path param: course_id
- Description: Force-overwrite notifications for enrolled students (delete existing notifications for this course, then create fresh ones for sessions 1..current_session). Use with care (admin operation).

---

## Recognition (/recognize)

### POST /api/v1/recognize
- Method: POST (multipart/form-data)
- Auth: none (camera webhook) — handler currently public; may be protected in production
- Form fields: course_id (str), camera_id (optional), session_number (int, optional), file (UploadFile)
- Description: Camera webhook. Uploads image to Cloudinary (if configured), calls `face_recognition.find_best_match` on the whole image (POC), writes a `RecognitionLog`, and ensures an `AttendanceSession` exists for the provided session_number.
- Response: { message: "Received", match: {...} }

### POST /api/v1/recognize/class
- Method: POST (multipart/form-data)
- Auth: teacher required (Depends get_teacher_user)
- Form fields: course_id, session_number (optional), file (UploadFile)
- Description: Teacher-only class photo recognition. Uploads class image to Cloudinary, detects multiple faces using `app.services.detector.detect_faces` (ultralytics YOLO preferred, OpenCV Haar fallback), crops each face, runs `face_recognition.find_best_match` per face, and creates one `RecognitionLog` per matched face. Returns `matches` array (each match includes `user_id`, `confidence` and `bbox` if available).
- Notes: If detector libraries are not installed it falls back to single-image matching. To enable multi-face detection see `docs/DETECTION_SETUP.md`.

### POST /api/v1/recognize/late
- Method: POST
- Auth: teacher required (Depends get_current_user; checks `is_teacher`)
- Form/body: user_id, course_id, session_number
- Description: Teacher approves a late student — delegates to `attendance_service.mark_late` which updates or creates a RecognitionLog and sets `attendance_status='late'` and `approved_by`.
- Response: { message: "Marked late", log_id }

### GET /api/v1/attendance/{course_id}/{session_number}
- Method: GET
- Auth: teacher required
- Path params: course_id, session_number
- Description: Return attendance list for a session. Collects RecognitionLog rows for the session and returns `user_id`, `status` (computed from `attendance_status` or heuristics), `confidence`, and `log_id`.
- Notes: Currently absent computation (students without logs) is TODO; the endpoint returns present users only.

### POST /api/v1/manual-recognize
- Method: POST
- Auth: teacher required
- Form fields: course_id, user_id, file (optional)
- Description: Create a manual RecognitionLog for a given user (audit/manual logging). Returns created `log_id`.

---

## Notes, utilities and behavior
- Many endpoints use Cloudinary via `app/services/cloudinary_helper.py` for image uploads; in DEBUG mode the helper may return mock URLs.
- Face matching is implemented in `app/services/face_recognition.py`. It tries to use DeepFace when installed; otherwise the POC may return None (no match) or rely on precomputed embeddings stored in `face_encodings`.
- Multi-face detection is supported via `app/services/detector.py` (ultralytics YOLO preferred; OpenCV Haar cascade fallback).
- Notifications are stored inside `users.notifications` JSONB column. Code uses SELECT ... FOR UPDATE to avoid lost-update race conditions when appending notifications.
- Alembic migration files are in `alembic/versions/` — ensure DB migrations are applied before using attendance/recognition features.

---

## Reports (/reports)

This section describes endpoints to work with Excel report templates (attendance-style forms like the provided image) and to generate or update reports programmatically.

### GET /api/v1/reports/template
- Method: GET
- Auth: teacher required
- Query: `name` (optional) — template name, default `default_attendance.xlsx`
- Response: file download (application/vnd.openxmlformats-officedocument.spreadsheetml.sheet)
- Description: Return a stored Excel template file for teachers to download and fill or to let the frontend use as a base when generating reports.

### POST /api/v1/reports/update
- Method: POST
- Auth: teacher required
- Body: JSON {
	"template": "default_attendance.xlsx",            # optional template name or path
	"start_row": 11,                                   # Excel 1-based start row to write rows
	"rows": [ {"1": 1, "2": "2025-10-18", "5": "Bài giảng"}, ... ]  # list of objects mapping 1-based column index -> value
}
- Response: file download (updated xlsx)
- Description: Load the requested template, write the provided rows using numeric column indexes and return the updated workbook as a file attachment.

### POST /api/v1/reports/generate
- Method: POST
- Auth: teacher required
- Body: JSON {
	"template": "default_attendance.xlsx",
	"header_row": 10,                                  # optional: header row to map headers
	"start_row": 11,
	"rows": [ {"Buổi thứ":1, "Ngày/ tháng/ năm":"2025-10-18", "Tên bài giảng và nội dung":"Intro"}, ... ]
}
- Response: file download (generated xlsx)
- Description: Load template, detect headers from `header_row`, map each object keys to the corresponding column and write rows starting at `start_row`. Useful when the client prefers header-name mapping instead of column numbers.

Notes:
- All report endpoints return the updated workbook as an attachment. For large files or long-running generation tasks we can instead return a job id and provide a GET endpoint to fetch the result when ready.
- The endpoints will validate the template exists and return 404 if not. Unknown header names in `rows` are ignored (tolerant behavior).


If you want, I can:
- Export this list into an OpenAPI / Swagger-friendly summary (or generate a small Postman collection automatically), or
- Add sample request/response snippets for each endpoint to `docs/LIST_ROUTER.md`.

 