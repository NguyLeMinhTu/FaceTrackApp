# Frontend File Documentation

## Entry Point & Core Files

### src/main.jsx
**Tác dụng:** Entry point React, cấu hình React DOM, BrowserRouter, Context Providers

**Chức năng:**
- Khởi tạo React DOM root từ `#root`
- Cấu hình BrowserRouter để routing
- Bao quanh App với các Providers:
  - CourseProvider ~ Quản lí khóa học
  - UserProvider ~ Quản lí người dùng
  - AttendanceProvider ~ Quản lí điểm danh
  - StudentProvider ~ Quản lí hồ sơ sinh viên
  - HistoryProvider ~ Quản lí lịch sử điểm danh
- Xử lý global error handler cho unhandled rejections và runtime errors

---

### src/App.jsx
**Tác dụng:** Component chính, cấu hình routing, layout (Sidebar + main), xác thực

**Chức năng:**
- Phân tích JWT token để xác định vai trò (teacher/student)
- Cấu hình các routes (Attendance, Management, Courses, History, Student, StudentAttendance, Notifications, Login)
- Kiểm tra quyền truy cập qua ProtectedRoute
- Hiển thị Sidebar cho teacher, navbar cho mobile
- Cấp toast notifications (react-hot-toast)

**Routes:**
- `/` (teacher) ~ Attendance page
- `/management` (teacher) ~ Management page
- `/courses` (teacher) ~ Course page
- `/history` (teacher) ~ History page
- `/student` (student) ~ Student profile page
- `/student/attendance` (student) ~ StudentAttendance page
- `/notifications` (student) ~ Notifications page
- `/login` ~ Login page (public)

---

## API Configuration

### src/api/axios.js
**Tác dụng:** Cấu hình axios instance chung cho tất cả API requests

**Chức năng:**
- Tạo axios instance với baseURL: `http://127.0.0.1:8000/api/v1/`
- Cấu hình headers: `Content-Type: application/json`
- Thêm interceptor để tự động thêm JWT token vào Authorization header

---

## Context Providers (src/context/)

### userContext.jsx
**Tác dụng:** Context quản lí danh sách người dùng (users), CRUD users, enrollment

**Trạng thái:**
- `users` ~ Danh sách tất cả người dùng (sinh viên)
- `loading` ~ Loading state khi fetch

**Các hàm:**
- `fetchUsers()` ~ Lấy danh sách người dùng từ /users (chỉ giáo viên)
- `createUser(payload)` ~ Tạo người dùng mới
- `updateUser(user_id, payload, options)` ~ Cập nhật thông tin người dùng (silent option)
- `deleteUser(user_id)` ~ Xóa người dùng
- `enrollUser(course_id, user_id, options)` ~ Đăng ký sinh viên vào khóa học
- `fetchStudentsForCourse(course_id)` ~ Lấy danh sách sinh viên của khóa học
- `toggleUserActive(user_id, currentStatus)` ~ Bật/Tắt trạng thái kích hoạt người dùng

---

### courseContext.jsx
**Tác dụng:** Context quản lí danh sách khóa học, CRUD courses, xuất báo cáo

**Trạng thái:**
- `courses` ~ Danh sách tất cả khóa học
- `loading` ~ Loading state khi fetch

**Các hàm:**
- `fetchCourses()` ~ Lấy danh sách khóa học từ /courses
- `createCourse(payload)` ~ Tạo khóa học mới
- `updateCourse(course_id, payload)` ~ Cập nhật thông tin khóa học
- `deleteCourse(course_id)` ~ Xóa khóa học
- `exportAttendance(course_id)` ~ Xuất báo cáo điểm danh dạng Excel
- `downloadReport(course_id)` ~ Tải báo cáo khóa học dạng Excel
- `regenerateReport(course_id, sessionNumber)` ~ Ghi lại báo cáo phiên hiện tại
- `uploadReportTemplate(course_id, file)` ~ Tải lên template báo cáo tùy chỉnh
- `fetchReportTemplate(course_id)` ~ Kiểm tra xem có template báo cáo không

---

### StudentContext.jsx
**Tác dụng:** Context quản lí thông tin sinh viên, đăng ký khuôn mặt, webcam/file upload

**Trạng thái:**
- `profile` ~ Thông tin hồ sơ sinh viên hiện tại
- `loading` ~ Loading state khi fetch profile
- `uploading` ~ Loading state khi tải lên ảnh
- `file` ~ File ảnh đã chọn
- `preview` ~ URL preview ảnh
- `showCamera` ~ Trạng thái mở camera modal

**Các hàm:**
- `fetchProfile()` ~ Lấy thông tin sinh viên hiện tại từ /users/{userId}
- `registerFace(file)` ~ Đăng ký khuôn mặt từ ảnh file (POST /users/{userId}/register-face)
- `onFileChange(e)` ~ Xử lý khi chọn file ảnh
- `removeFile()` ~ Xóa file ảnh đã chọn
- `openCamera()` ~ Mở camera (getUserMedia)
- `attachStream(videoEl)` ~ Gắn stream camera vào video element
- `closeCamera()` ~ Đóng camera
- `capturePhoto(videoEl)` ~ Chụp ảnh từ camera

---

### AttendanceContext.jsx
**Tác dụng:** Context quản lí điểm danh, nhận diện khuôn mặt, camera streaming

**Trạng thái:**
- `attendanceList` ~ Danh sách sinh viên điểm danh cho phiên hiện tại
- `loading` ~ Loading state
- `streaming` ~ Trạng thái camera đang chạy
- `scanning` ~ Trạng thái scan liveface đang chạy
- `recognized` ~ Danh sách nhận diện từ camera
- `attendanceSessionList` ~ Danh sách phiên điểm danh trong phòng học

**Các hàm:**
- `requestAttendance(course_id, debug)` ~ Gửi yêu cầu điểm danh (tạo phiên)
- `fetchAttendance(course_id, session_number)` ~ Lấy danh sách điểm danh của phiên
- `clear()` ~ Xóa danh sách điểm danh
- `startStream(videoEl)` ~ Khởi động camera stream
- `stopStream(videoEl)` ~ Dừng camera stream
- `captureFrame(videoEl)` ~ Chụp frame từ camera
- `sendFrameToClass({videoEl, course_id, session_number})` ~ Gửi frame tới server nhận diện (POST /recognize/class)
- `startLiveScan({videoEl, course_id, session_number, intervalMs})` ~ Bắt đầu scan liên tục từ camera
- `stopLiveScan()` ~ Dừng scan liên tục
- `clearRecognition()` ~ Xóa kết quả nhận diện
- `markLate(userId, course_id, session_number)` ~ Đánh dấu sinh viên trễ (POST /recognize/late)
- `confirmRecognition(userId, course_id, session_number, logId)` ~ Xác nhận nhận diện sinh viên (POST /recognize/confirm)
- `toggleSession(course_id)` ~ Kết thúc phiên hiện tại, tạo phiên tiếp theo (POST /courses/{course_id}/sessions/toggle)

---

### historyContext.jsx
**Tác dụng:** Context quản lí lịch sử điểm danh, tìm kiếm phiên, danh sách sinh viên

**Trạng thái:**
- `sessions` ~ Danh sách tất cả phiên điểm danh của khóa học
- `attendance` ~ Danh sách sinh viên điểm danh cho phiên được chọn
- `studentsMap` ~ Map user_id -> thông tin sinh viên
- `loadingSessions` ~ Loading state khi fetch sessions
- `loadingAttendance` ~ Loading state khi fetch attendance

**Các hàm:**
- `fetchSessions(course_id)` ~ Lấy danh sách phiên điểm danh của khóa học (GET /attendance/{course_id})
- `fetchStudents(course_id)` ~ Lấy danh sách sinh viên của khóa học (GET /courses/{course_id}/students)
- `fetchAttendance(course_id, session_number)` ~ Lấy lịch sử điểm danh của phiên cụ thể (GET /attendance/{course_id}/{session_number})
- `clear()` ~ Xóa tất cả dữ liệu lịch sử

---

## Pages (src/pages/)

### Login.jsx
**Tác dụng:** Trang đăng nhập, hỗ trợ cả giáo viên (username/password) và sinh viên (user_id + chọn khóa)

**Chức năng:**
- Form đăng nhập sinh viên (mặc định): nhập user_id, tự động dùng user_id làm password, chọn khóa học
- Form đăng nhập giáo viên (bổ sung): nhập user_id và password
- Gửi request POST /api/v1/login
- Lưu JWT token vào localStorage
- Điều hướng theo vai trò (teacher -> /, student -> /student)
- Kiểm tra token sẵn có khi load trang

---

### Attendance.jsx
**Tác dụng:** Trang điểm danh chính cho giáo viên, hỗ trợ nhận diện khuôn mặt real-time

**Chức năng:**
- Chọn khóa học, lấy danh sách sinh viên
- Tạo phiên điểm danh mới (request-attendance)
- Hiển thị danh sách phiên đã tạo
- Tìm kiếm sinh viên theo tên/ID
- Nhận diện khuôn mặt liveface từ camera (streaming)
- Xác nhận/đánh dấu trễ sinh viên
- Lưu báo cáo phiên (thêm feedback, nội dung bài giảng)
- Xem chi tiết phiên
- Chuyển sang phiên tiếp theo
- Hiển thị trạng thái: on_time, late, absent

**Trạng thái:**
- `selectedCourse` ~ Khóa học được chọn
- `students` ~ Danh sách sinh viên của khóa
- `query` ~ Từ khóa tìm kiếm
- `sessions` ~ Danh sách phiên của khóa
- `selectedSessionNumber` ~ Phiên hiện tại
- `recognized` ~ Danh sách nhận diện từ camera
- `attendanceList` ~ Danh sách sinh viên đã điểm danh

---

### Management.jsx
**Tác dụng:** Trang quản lí người dùng (sinh viên) cho giáo viên

**Chức năng:**
- Chọn khóa học, lấy danh sách sinh viên của khóa
- CRUD người dùng (Create, Read, Update, Delete)
- Tải lên hàng loạt người dùng từ file (CSV/Excel)
- Đăng ký sinh viên vào khóa học
- Lọc sinh viên theo trạng thái khuôn mặt (có/không)
- Lọc sinh viên theo trạng thái tài khoản (hoạt động/bị khóa)
- Tìm kiếm sinh viên theo tên
- Xem ảnh khuôn mặt đã đăng ký
- Bật/Tắt tài khoản sinh viên
- Modal thêm/sửa sinh viên

---

### Course.jsx
**Tác dụng:** Trang quản lí khóa học cho giáo viên

**Chức năng:**
- CRUD khóa học (Create, Read, Update, Delete)
- Hiển thị danh sách khóa học với số lượng sinh viên
- Tìm kiếm và lọc khóa học
- Xuất báo cáo điểm danh (Excel)
- Tải báo cáo khóa học
- Ghi lại báo cáo phiên hiện tại
- Tải lên/tải xuống template báo cáo
- Modal thêm/sửa khóa học

---

### History.jsx
**Tác dụng:** Trang xem lịch sử điểm danh cho giáo viên

**Chức năng:**
- Chọn khóa học từ dropdown
- Chọn phiên điểm danh để xem chi tiết
- Hiển thị danh sách sinh viên và trạng thái điểm danh (on_time/late/absent)
- Tìm kiếm sinh viên theo tên
- Phân trang danh sách
- Hiển thị thông tin phiên (ngày/giờ bắt đầu-kết thúc, số người)

---

### Student.jsx
**Tác dụng:** Trang hồ sơ sinh viên, đăng ký khuôn mặt qua camera/file upload

**Chức năng:**
- Hiển thị thông tin hồ sơ sinh viên (ID, tên, email, khóa học)
- Hiển thị trạng thái đăng ký khuôn mặt (có/không)
- Tải ảnh khuôn mặt từ file
- Chụp ảnh khuôn mặt từ camera webcam
- Preview ảnh trước khi đăng ký
- Gửi ảnh lên server đăng ký khuôn mặt
- Đăng xuất
- Hiển thị thông báo khóa học đã đăng ký

---

### StudentAttendance.jsx
**Tác dụng:** Trang xem danh sách phiên điểm danh và điểm danh cho sinh viên

**Chức năng:**
- Lấy danh sách phiên điểm danh của khóa học sinh viên
- Hiển thị trạng thái điểm danh cho mỗi phiên (on_time/late/absent/not_started)
- Cho phép sinh viên tải ảnh/camera để điểm danh
- Hiển thị kết quả nhận diện
- Sắp xếp phiên theo số hiệu (mới nhất trước)
- Auto-select khóa học của sinh viên

---

### Notifications.jsx
**Tác dụng:** Trang thông báo cho sinh viên (hiện tại disabled, chuyển hướng về home)

**Ghi chú:** Hiện tại tất cả request tới trang này sẽ redirect về home page.

---

## Components (src/components/)

### ui/Button.jsx
**Tác dụng:** Component Button tái sử dụng

**Được sử dụng:** Attendance.jsx

---

### ProtectedRoute.jsx
**Tác dụng:** Component bảo vệ route, kiểm tra xác thực token & vai trò

**Chức năng:**
- Kiểm tra JWT token có tồn tại không
- Giải mã token để lấy thông tin vai trò (is_teacher)
- Enforce vai trò yêu cầu (teacher hoặc student)
- Redirect tới /login nếu không có token
- Redirect tới /student nếu teacher cố gắng truy cập student-only route
- Redirect tới / nếu student cố gắng truy cập teacher-only route

**Props:**
- `children` ~ Component React sẽ hiển thị nếu authorized
- `requiredRole` ~ 'teacher' hoặc 'student' (optional)

**Được sử dụng:** App.jsx

---

### Navbar.jsx
**Tác dụng:** Component header navigation bar (mobile + desktop)

**Chức năng:**
- Hiển thị logo FaceTrack
- Hiển thị menu links khác nhau theo vai trò:
  - Giáo viên: Điểm danh, Quản lí, Khóa học, Lịch sử
  - Sinh viên: Sinh viên, Điểm danh
- Nút đăng xuất
- Responsive design: desktop header + mobile navbar

**Được sử dụng:** App.jsx (desktop layout)

---

### Sidebar.jsx
**Tác dụng:** Component sidebar navigation cho desktop, collapsible menu cho tablet/mobile

**Chức năng:**
- Hiển thị menu chính với icons
- Menu khác nhau theo vai trò:
  - Giáo viên: Điểm danh, Quản lí, Khóa học, Lịch sử
  - Sinh viên: Sinh viên, Điểm danh, Thông báo
- Toggle collapse/expand trên desktop (< 1024px)
- Mobile menu (hamburger) cho < 768px
- Nút đăng xuất
- Highlight link hiện tại
- Auto-close menu khi chuyển route (mobile)

**Được sử dụng:** App.jsx (desktop layout khi không phải Login)

---

### FilterBar.jsx
**Tác dụng:** Component filter checkboxes để lọc danh sách sinh viên

**Chức năng:**
- 4 filter options: All | Active + Registered | Active + No Face | Inactive
- Chỉ cho phép chọn 1 nhóm filter tại một lần
- Nếu chọn "All" sẽ uncheck các filter khác
- Nếu chọn filter cụ thể sẽ uncheck "All"
- Gọi callback onChange khi filter thay đổi

**Props:**
- `filters` ~ { all, activeRegistered, activeNoFace, inactive }
- `onChange` ~ Callback function khi filter thay đổi

**Được sử dụng:** Management.jsx

---

### ModalAddUser.jsx
**Tác dụng:** Modal thêm/sửa người dùng (sinh viên)

**Chức năng:**
- Form tạo người dùng mới (user_id, tên, email, mật khẩu)
- Form sửa thông tin người dùng (tên, email)
- Dropdown chọn khóa học để đăng ký sinh viên
- Hiển thị trạng thái đăng ký của từng khóa (checked = đã đăng ký)
- Nút đăng ký/hủy đăng ký sinh viên vào từng khóa
- Gọi createUser hoặc updateUser từ UserContext

**Props:**
- `open` ~ Trạng thái mở/đóng modal
- `onClose` ~ Callback đóng modal
- `initial` ~ User object để sửa (null = tạo mới)
- `defaultClassId` ~ Khóa học mặc định khi tạo
- `onSaved` ~ Callback sau khi save thành công

**Được sử dụng:** Management.jsx

---

### ModalAddCourse.jsx
**Tác dụng:** Modal thêm/sửa khóa học

**Chức năng:**
- Form tạo khóa học mới (course_id, tên, ngày bắt đầu, ngày kết thúc, số buổi)
- Form sửa thông tin khóa học
- Validation: current_session không được > num_sessions
- Gọi createCourse hoặc updateCourse từ CourseContext

**Props:**
- `open` ~ Trạng thái mở/đóng modal
- `onClose` ~ Callback đóng modal
- `initial` ~ Course object để sửa (null = tạo mới)

**Được sử dụng:** Course.jsx

---

### BulkImportStudents.jsx
**Tác dụng:** Component tải lên hàng loạt sinh viên từ file Excel/CSV

**Chức năng:**
- Drag & drop hoặc chọn file Excel/CSV
- Preview dữ liệu từ file
- Mapping cột: user_id, ten_dem (middle name), ten (first name), email
- Chọn khóa học để đăng ký hàng loạt
- Tải lên file qua form-data
- Hiển thị kết quả (created/errors)
- Hỗ trợ chọn sheet name và header row

**Props:**
- `previewUrl` ~ URL endpoint xem preview file
- `uploadUrl` ~ URL endpoint tải lên file
- `apiUrl` ~ Legacy alias cho uploadUrl
- `courses` ~ Danh sách khóa học
- `defaultClassId` ~ Khóa học mặc định
- `onUploaded` ~ Callback sau khi upload thành công

**Được sử dụng:** Management.jsx

---

### AttendanceCard.jsx
**Tác dụng:** Card component hiển thị một phiên điểm danh cho sinh viên

**Chức năng:**
- Hiển thị thông tin phiên (số hiệu, thời gian bắt đầu/kết thúc)
- Hiển thị trạng thái phiên (ongoing/ended) và trạng thái sinh viên (on_time/late/absent)
- Nút tải ảnh từ file
- Nút mở camera để chụp ảnh
- Modal camera: preview, chụp, gửi ảnh
- Gửi ảnh lên server /recognize để điểm danh
- Hiển thị kết quả nhận diện

**Props:**
- `session` ~ Object phiên { session_number, started_at, ended_at, status, my_status }
- `courseId` ~ ID khóa học
- `onUploaded` ~ Callback sau khi upload thành công

**Được sử dụng:** StudentAttendance.jsx

---

### CourseStepper.jsx
**Tác dụng:** Component hiển thị progress bar/stepper của khóa học

**Chức năng:**
- Hiển thị progress bar theo tiến độ buổi học (current_session / num_sessions)
- Hiển thị markers (circles) cho mỗi buổi
- Click vào buổi để chuyển sang buổi đó (nếu onSetCurrent callback được truyền)
- Highlight buổi hiện tại
- Hiển thị thông tin ngày bắt đầu/kết thúc khóa
- Hỗ trợ không giới hạn số buổi (nếu num_sessions = 0)

**Props:**
- `numSessions` ~ Tổng số buổi
- `currentSession` ~ Buổi hiện tại
- `startDate` ~ Ngày bắt đầu khóa
- `endDate` ~ Ngày kết thúc khóa
- `onSetCurrent` ~ Callback click vào buổi (optional)
- `className` ~ Class CSS tùy chỉnh

**Được sử dụng:** Attendance.jsx (phần top info)

---

## Kiến trúc ứng dụng

### Sơ đồ cấu trúc thư mục:
```
src/
├── main.jsx              # Entry point
├── App.jsx               # Component chính, routing
├── index.css             # Global styles
├── api/
│   └── axios.js          # Axios configuration
├── context/              # Context Providers
│   ├── userContext.jsx
│   ├── courseContext.jsx
│   ├── StudentContext.jsx
│   ├── AttendanceContext.jsx
│   └── historyContext.jsx
├── pages/                # Page components (routes)
│   ├── Login.jsx
│   ├── Attendance.jsx
│   ├── Management.jsx
│   ├── Course.jsx
│   ├── History.jsx
│   ├── Student.jsx
│   ├── StudentAttendance.jsx
│   └── Notifications.jsx
├── components/           # Reusable components
│   ├── Navbar.jsx
│   ├── Sidebar.jsx
│   ├── ProtectedRoute.jsx
│   ├── ModalAddUser.jsx
│   ├── ModalAddCourse.jsx
│   ├── BulkImportStudents.jsx
│   ├── FilterBar.jsx
│   ├── AttendanceCard.jsx
│   ├── CourseStepper.jsx
│   └── ui/
│       └── Button.jsx
└── assets/               # Static assets (images, icons)
```

### Authentication Flow:
1. User truy cập `/login` (public route)
2. Nhập credentials (teacher: user_id + password, student: user_id + select course)
3. POST `/api/v1/login` → nhận JWT token
4. Lưu token vào localStorage
5. ProtectedRoute kiểm tra token & vai trò cho các routes khác
6. Dispatch `authChanged` event để contexts refresh data

### Data Flow:
1. Component dispatch action qua context hook (e.g., `useAttendance()`)
2. Context gọi API qua axios
3. Response lưu vào state context
4. Component re-render với data mới
5. Toast notification hiển thị kết quả

### Camera/Recognition Flow:
1. Student mở camera trên `/student` để đăng ký khuôn mặt
2. Chụp/chọn ảnh → gửi POST `/users/{userId}/register-face`
3. Teacher mở camera trên `/` (Attendance) để nhận diện real-time
4. Frame stream gửi qua POST `/recognize/class` hoặc `/recognize`
5. Server trả về matched user + confidence
6. Teacher xác nhận hoặc đánh dấu trễ

### UI State Management:
- React hooks (useState) cho local component state
- Context API cho global state (courses, users, attendance, etc.)
- LocalStorage cho JWT token persistence
- React Hot Toast cho notifications

---

## Dependencies

### Main Dependencies:
- `react` ~ UI framework
- `react-router-dom` ~ Routing
- `axios` ~ HTTP client
- `react-hot-toast` ~ Toast notifications
- `lucide-react` ~ Icon library
- `tailwindcss` ~ CSS framework

### Build Tools:
- `vite` ~ Build tool
- `eslint` ~ Linting

---

## Best Practices

1. **Naming Convention:**
   - Pages: PascalCase (Login.jsx, Attendance.jsx)
   - Components: PascalCase (Navbar.jsx, FilterBar.jsx)
   - Context: camelCase (userContext.jsx, courseContext.jsx)
   - Hooks: start with `use` (useUsers, useCourses, useAttendance)

2. **Component Structure:**
   - Import statements at top
   - Component definition
   - Hooks (useState, useEffect, useContext)
   - Helper functions
   - Return JSX

3. **Error Handling:**
   - Try-catch blocks cho async operations
   - Toast notifications cho user feedback
   - Console.error cho debugging

4. **Performance:**
   - useEffect cleanup for event listeners
   - Memoization cho expensive computations
   - Lazy loading routes (optional)

5. **Responsive Design:**
   - Mobile-first approach with Tailwind
   - Breakpoints: sm (640px), md (768px), lg (1024px), xl (1280px)
   - Sidebar collapses on mobile
   - Navbar for mobile, Sidebar for desktop
