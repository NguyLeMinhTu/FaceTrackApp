# 🧪 PERSON 3: Tester Side (Kiểm thử)

## 1. Entry Point & Core (Shared)
```
✓ main.jsx
✓ App.jsx
✓ axios.js
```

## 2. Contexts Tester (5/5)
```
✅ StudentContext.jsx
✅ historyContext.jsx
✅ courseContext.jsx
✅ userContext.jsx
✅ AttendanceContext.jsx
```

## 3. Pages - Các Trang Tester (8/8)
```
✅ Login.jsx
✅ Student.jsx
✅ StudentAttendance.jsx
✅ History.jsx
✅ Attendance.jsx
✅ Management.jsx
✅ Course.jsx
✅ Notifications.jsx
```

## 4. Components - UI Components Tester (10/10)
```
✅ AttendanceCard.jsx
✅ Sidebar.jsx
✅ Navbar.jsx
✅ CourseStepper.jsx
✅ ModalAddUser.jsx
✅ ModalAddCourse.jsx
✅ BulkImportStudents.jsx
✅ FilterBar.jsx
✅ ProtectedRoute.jsx
✅ ui/Button.jsx
```

## 5. API Routers & Backend (4/4)
```
✅ app/api/routers/auth.py
✅ app/api/routers/users.py
✅ app/api/routers/courses.py
✅ app/api/routers/recognize.py
```

## 6. Test Scenarios (Gợi ý cho Tester)
- Đăng nhập đúng/sai tài khoản
- Truy cập các trang với từng role (student/teacher)
- Điểm danh bằng ảnh đúng/sai
- Điểm danh bằng camera trên mobile/desktop
- Thử upload ảnh của sinh viên khác (bảo mật)
- Kiểm tra hiển thị lịch sử điểm danh
- Kiểm tra chức năng quản lý lớp, thêm/xóa sinh viên
- Kiểm tra import/export dữ liệu
- Kiểm tra lỗi giao diện trên các thiết bị khác nhau
- Kiểm tra thông báo, toast, lỗi API

## 📋 Checklist Giai Đoạn Phát Triển - Tester

### Giai đoạn 1: Nhận yêu cầu & chuẩn bị test
- [x] Đọc tài liệu, checklist từng nhóm
- [x] Xác định các chức năng cần kiểm thử
- [x] Chuẩn bị tài khoản test, dữ liệu mẫu

### Giai đoạn 2: Kiểm thử chức năng
- [x] Test đăng nhập đúng/sai
- [x] Test điểm danh đúng/sai, upload ảnh, camera
- [x] Test phân quyền, truy cập các trang
- [x] Test import/export, quản lý lớp

### Giai đoạn 3: Kiểm thử giao diện & bảo mật
- [x] Test responsive, mobile/desktop
- [x] Test toast/thông báo, lỗi API
- [x] Test bảo mật nhận diện đúng user

### Giai đoạn 4: Tổng hợp & báo cáo
- [x] Ghi nhận bug, feedback cho dev
- [x] Tổng hợp kết quả test, checklist
- [x] Bàn giao báo cáo test cuối cùng
