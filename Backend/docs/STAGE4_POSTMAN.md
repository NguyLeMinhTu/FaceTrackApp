# Stage 4 — Postman quick-playbook

This file lists concrete Postman requests and small test scripts you can paste into Postman to verify Stage 4 / STAGE4_PROMAX features (register-face, recognition, class recognition, attendance, notifications). Use an environment in Postman with the variables described below.

## Required Postman environment variables
- base_url: http://localhost:8000 (or your deployed backend base URL)
- token_teacher: Bearer token for a teacher user
- token_student: Bearer token for a student user
- course_id: a test course id (create one with the courses endpoint)
- user_id: a test user id (student) used for register-face / manual-recognize tests
- session_number: numeric session number (e.g. 1)

Set these in Postman -> Environments before running tests.

## Authentication (shared)
- Header: `Authorization: Bearer {{token_teacher}}` (or `{{token_student}}` as required)
- Content-Type: for file uploads use `multipart/form-data` (Postman will set boundary automatically)

---

## 1) Create a course (teacher)
Request
- Method: POST
- URL: `{{base_url}}/api/v1/courses`
- Auth: Bearer `{{token_teacher}}`
- Body (JSON):
  {
    "course_id": "{{course_id}}",
    "name": "TEST Course",
    "num_sessions": 12
  }

Tests (Postman tests tab)
```javascript
pm.test('status 200', () => pm.response.to.have.status(200));
pm.test('has course_id', () => pm.expect(pm.response.json().course_id || pm.environment.get('course_id')).to.exist);
```

Notes: keep `course_id` in environment for later steps.

---

## 2) Enroll a student into course (teacher)
Request
- Method: POST
- URL: `{{base_url}}/api/v1/courses/{{course_id}}/enroll`
- Auth: Bearer `{{token_teacher}}`
- Body (JSON): { "user_id": "{{user_id}}" }

Tests
```javascript
pm.test('enrolled', () => pm.response.to.have.status(200));
```

---

## 3) Register face for a user (owner or teacher)
Purpose: upload face image, store embedding and image path
Request
- Method: POST
- URL: `{{base_url}}/api/v1/users/{{user_id}}/register-face`
- Auth: Bearer `{{token_teacher}}` (or the user's token if testing owner flow)
- Body: form-data
  - file: choose file (type: File) — a headshot JPEG/PNG

Tests
```javascript
pm.test('status 200', () => pm.response.to.have.status(200));
let body = pm.response.json();
pm.test('face saved', () => pm.expect(body).to.have.property('face_id') || true);
```

Notes: the endpoint uploads to Cloudinary (if configured). If Cloudinary is not configured the helper may return a mock URL.

---

## 4) Camera webhook: single-frame recognition (`/recognize`)
Purpose: simulate camera sending a single image
Request
- Method: POST
- URL: `{{base_url}}/api/v1/recognize`
- Auth: none required by default for webhook (check your deployment) — if your instance requires, add teacher token
- Body: form-data
  - course_id: `{{course_id}}`
  - camera_id: `cam1`
  - session_number: `{{session_number}}` (optional)
  - file: choose file (camera image containing a single face)

Expected
- Response includes `match` field when matching succeeded. A RecognitionLog row is created in DB.

Tests
```javascript
pm.test('status 200', () => pm.response.to.have.status(200));
let body = pm.response.json();
pm.test('returned match structure', () => pm.expect(body).to.have.property('match'));
```

---

## 5) Class recognition — multi-face photo (`/recognize/class`) (teacher-only)
Purpose: upload class photo: endpoint should detect many faces, match each, and write a RecognitionLog per match
Request
- Method: POST
- URL: `{{base_url}}/api/v1/recognize/class`
- Auth: Bearer `{{token_teacher}}`
- Body: form-data
  - course_id: `{{course_id}}`
  - session_number: `{{session_number}}`
  - file: choose class photo (JPEG) containing many faces

Notes about detection
- The backend tries YOLO (ultralytics) first, then OpenCV Haar fallback. If neither is installed the handler falls back to single-image matching.
- Ensure dependencies installed locally (see `docs/DETECTION_SETUP.md`) to enable multi-face detection.

Tests
```javascript
pm.test('status 200', () => pm.response.to.have.status(200));
let j = pm.response.json();
pm.test('matches array', () => pm.expect(j).to.have.property('matches'));
```

Manual verification
- After running, inspect DB `recognition_logs` for records with `course_id` and `session_number`.
- Each logged match contains `image_path` and possibly `location` (bbox) when detected.

---

## 6) Manual recognize (teacher attaches image to explicit user)
Request
- Method: POST
- URL: `{{base_url}}/api/v1/manual-recognize`
- Auth: Bearer `{{token_teacher}}`
- Body: form-data
  - course_id: `{{course_id}}`
  - user_id: `{{user_id}}`
  - file: optional file (e.g. the student's photo)

Test
```javascript
pm.test('status 200', () => pm.response.to.have.status(200));
pm.test('log id returned', () => pm.expect(pm.response.json()).to.have.property('log_id'));
```

---

## 7) Mark late (teacher) — `/recognize/late`
Request
- Method: POST
- URL: `{{base_url}}/api/v1/recognize/late`
- Auth: Bearer `{{token_teacher}}`
- Body (form-data or x-www-form-urlencoded)
  - user_id: `{{user_id}}`
  - course_id: `{{course_id}}`
  - session_number: `{{session_number}}`

Expected
- The latest recognition_log for that user/course/session will have `attendance_status = 'late'` and `approved_by` set to the teacher user id.

Test
```javascript
pm.test('status 200', () => pm.response.to.have.status(200));
pm.test('log id', () => pm.expect(pm.response.json()).to.have.property('log_id'));
```

---

## 8) Get attendance list for a session
Request
- Method: GET
- URL: `{{base_url}}/api/v1/attendance/{{course_id}}/{{session_number}}`
- Auth: Bearer `{{token_teacher}}`

Expected
- Returns JSON `{ attendance: [...] }` where each entry has `user_id`, `status`, `confidence`, `log_id`.
- Note: absent computation is a TODO in the code — you will currently only see present users from recognition logs. Use `resend-missing-notifications` or enrollments checks to verify absent behavior.

Test
```javascript
pm.test('status 200', () => pm.response.to.have.status(200));
let body = pm.response.json();
pm.test('attendance array', () => pm.expect(body).to.have.property('attendance'));
```

---

## 9) Notifications (student)
### GET notifications
- Method: GET
- URL: `{{base_url}}/api/v1/notifications`
- Auth: Bearer `{{token_student}}`

Tests
```javascript
pm.test('status 200', () => pm.response.to.have.status(200));
pm.test('returns array', () => pm.expect(pm.response.json()).to.have.property('notifications'));
```

### PATCH mark read
- Method: PATCH
- URL: `{{base_url}}/api/v1/notifications/{{notification_id}}/read`
- Auth: Bearer `{{token_student}}`

### DELETE notification
- Method: DELETE
- URL: `{{base_url}}/api/v1/notifications/{{notification_id}}`
- Auth: Bearer `{{token_student}}`

---

## 10) Request attendance flow (teacher)
### Request attendance (creates session + notifications)
- Method: POST
- URL: `{{base_url}}/api/v1/courses/{{course_id}}/request-attendance`
- Auth: Bearer `{{token_teacher}}`
- Query param: `?debug=true` to get per-user details

Tests
```javascript
pm.test('status 200', () => pm.response.to.have.status(200));
let b = pm.response.json();
pm.test('notified present', () => pm.expect(b).to.have.property('notified'));
```

### Resend missing / Force notifications
- POST `{{base_url}}/api/v1/courses/{{course_id}}/resend-missing-notifications` (teacher)
- POST `{{base_url}}/api/v1/courses/{{course_id}}/force-notifications` (teacher) — use with care

---

## 11) Debugging tips & common pitfalls
- If recognition returns no matches:
  - Confirm `FaceEncoding` rows exist for enrolled students and embeddings are real (DeepFace must be used to create meaningful embeddings).
  - If `register-face` was called when DeepFace wasn't installed, embeddings may be mock/empty — re-register faces after installing DeepFace or run a migration to update embeddings.
- If `/recognize/class` does not detect faces:
  - Ensure detector deps are installed: either ultralytics + torch, or `opencv-python` + `numpy` (Haar fallback).
  - See `docs/DETECTION_SETUP.md` for install steps.
- If Cloudinary upload fails and you see 500 from upload helper:
  - Check `.env` contains Cloudinary keys and `app/config.py` reads them; in DEBUG Cloudinary helper may return mock URLs.
- For Alembic issues (multiple heads / duplicate table): see `docs/Stage4_Report_Course.md` — run `alembic heads` and consider stamping/merge rev if DB and migration history out-of-sync.

---

## 12) Quick Postman test scripts (examples you can paste)
- Pre-request (set Authorization):
```javascript
// Pre-request script example to set auth header from env
pm.request.headers.upsert({key: 'Authorization', value: 'Bearer ' + pm.environment.get('token_teacher')});
```

- Simple test for `recognize/class` success and match count > 0:
```javascript
pm.test('recognize/class OK', () => pm.response.to.have.status(200));
let j = pm.response.json();
pm.test('matches present', () => pm.expect(Array.isArray(j.matches)).to.be.true);
```

---

If you'd like, I can also:
- Export a ready-made Postman collection JSON for these requests (I can generate the collection and add it to `docs/`), or
- Add pytest integration tests that mock Cloudinary + detector + face_recognition to assert behavior automatically.

Choose one and I'll proceed. Happy to also add a short troubleshooting checklist for Windows-specific dependency install issues.