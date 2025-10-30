## 🎓 PERSON 2: Student Side (Sinh Viên)

## 1. Entry Point & Core (Shared)
```
✓ main.jsx
✓ App.jsx
✓ axios.js
```

## 2. Contexts Sinh Viên (2/5)
```
✅ StudentContext.jsx
✅ historyContext.jsx
```

## 3. Pages - Các Trang Sinh Viên (4/8)
```
✅ Login.jsx (~157 lines)
✅ Student.jsx (~257 lines)
✅ StudentAttendance.jsx (~97 lines)
✅ History.jsx (Shared)
```

## 4. Components - UI Components Sinh Viên (1/10)
```
✅ AttendanceCard.jsx (~300+ lines) [MAJOR]
   - Individual attendance session card
   - Session info display
   - File upload for attendance
   - Camera capture modal (full UI)
   - Live video preview + capture
   - Upload to /recognize endpoint
   - Result display & confirmation
   - Used in StudentAttendance.jsx (main component for students)

✅ Core Components:
   ├─ ProtectedRoute.jsx
   ├─ Navbar.jsx (shared)
   └─ ui/Button.jsx (shared utility)
```

## 📋 Checklist Giai Đoạn Phát Triển - Student Side

### Giai đoạn 1: Khởi tạo & cấu hình cơ bản
- [x] Tạo project React + cấu hình Vite
- [x] Thiết lập axios.js cho API
- [x] Tạo layout cơ bản (App.jsx, main.jsx)
- [x] Tạo StudentContext.jsx, historyContext.jsx

### Giai đoạn 2: Chức năng điểm danh cơ bản
- [x] Xây dựng trang Login.jsx
- [x] Xây dựng StudentAttendance.jsx (hiển thị buổi học, trạng thái)
- [x] Tạo AttendanceCard.jsx (upload file, chụp ảnh, gửi ảnh)
- [x] Kết nối API /recognize

### Giai đoạn 3: Hoàn thiện UI/UX
- [x] Responsive cho mobile/tablet
- [x] Modal camera tối ưu cho điện thoại
- [x] Toast/thông báo lỗi, thành công
- [x] Hiển thị kết quả nhận diện

### Giai đoạn 4: Bảo mật & kiểm thử
- [x] Chặn nhận diện sai tài khoản (chỉ nhận diện đúng sinh viên đang đăng nhập)
- [x] Kiểm thử trên nhiều thiết bị, trình duyệt
- [x] Kiểm tra lỗi giao diện, toast, API

### Giai đoạn 5: Hoàn thiện & bàn giao
- [x] Tổng hợp checklist, tài liệu hướng dẫn
- [x] Chuẩn hóa code, xóa code thừa
- [x] Bàn giao cho tester kiểm thử cuối