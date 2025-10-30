## 🧑‍💼 PERSON 1: Teacher Side (Giáo Viên)

## 1. Entry Point & Core (Shared)
```
✓ main.jsx
✓ App.jsx
✓ axios.js
```

## 2. Contexts Giáo Viên (3/5)
```
✅ courseContext.jsx
✅ userContext.jsx
✅ AttendanceContext.jsx
```

## 3. Pages - Các Trang Giáo Viên (4/8)
```
✅ Attendance.jsx (~886 lines)
✅ Management.jsx (~500 lines)
✅ Course.jsx (~323 lines)
✅ History.jsx (~236 lines)
```

## 4. Components - UI Components Giáo Viên (9/10)
```
✅ Sidebar.jsx (~366 lines)
✅ Navbar.jsx (~105 lines)
✅ CourseStepper.jsx
✅ ModalAddUser.jsx (~201 lines)
✅ ModalAddCourse.jsx (~129 lines)
✅ BulkImportStudents.jsx (~313 lines)
✅ FilterBar.jsx
✅ ProtectedRoute.jsx
✅ ui/Button.jsx (shared utility)
```

## 📋 Checklist Giai Đoạn Phát Triển - Teacher Side

### Giai đoạn 1: Khởi tạo & cấu hình cơ bản
- [x] Tạo project React + cấu hình Vite
- [x] Thiết lập axios.js cho API
- [x] Tạo layout cơ bản (App.jsx, main.jsx)
- [x] Tạo courseContext.jsx, userContext.jsx, AttendanceContext.jsx

### Giai đoạn 2: Chức năng quản lý lớp/học phần
- [x] Xây dựng trang Attendance.jsx, Management.jsx, Course.jsx
- [x] Tạo các component Sidebar, Navbar, CourseStepper
- [x] Thêm chức năng thêm/xóa sinh viên, import/export

### Giai đoạn 3: Hoàn thiện UI/UX
- [x] Responsive cho desktop/tablet
- [x] Modal quản lý lớp, filter, bulk import
- [x] Toast/thông báo lỗi, thành công
- [x] Hiển thị lịch sử điểm danh, báo cáo

### Giai đoạn 4: Bảo mật & kiểm thử
- [x] Phân quyền teacher/student
- [x] Kiểm thử trên nhiều trình duyệt, thiết bị
- [x] Kiểm tra lỗi giao diện, toast, API

### Giai đoạn 5: Hoàn thiện & bàn giao
- [x] Tổng hợp checklist, tài liệu hướng dẫn
- [x] Chuẩn hóa code, xóa code thừa
- [x] Bàn giao cho tester kiểm thử cuối