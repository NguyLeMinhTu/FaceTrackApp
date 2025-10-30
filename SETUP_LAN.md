# SETUP_LAN - Hướng dẫn Cấu hình DeepFaceApp cho Mạng LAN

## 📋 Tổng quan

Hướng dẫn này giúp bạn cấu hình DeepFaceApp để hoạt động trên mạng LAN (Local Area Network), cho phép sinh viên truy cập từ nhiều máy tính khác nhau.

---

## 1️⃣ Xác định IP mạng LAN hiện tại

### Windows
```powershell
ipconfig
# Tìm IPv4 Address, ví dụ: 192.168.1.75
```

### Linux / Mac
```bash
ifconfig
# hoặc
ip addr
# Tìm inet addr, ví dụ: 192.168.1.75
```

**Lưu ý IP này để dùng sau!** (ví dụ: `192.168.1.75`)

---

## 2️⃣ Cấu hình Backend (FastAPI)

### Bước 1: Tạo/Cập nhật `Backend/.env`

```env
# Database
DATABASE_URL=postgresql://username:password@localhost:5432/facetrack

# JWT
JWT_SECRET=your-super-secret-key-here

# LAN Configuration (Thay IP theo mạng của bạn)
BACKEND_HOST=0.0.0.0
BACKEND_PORT=8000
FRONTEND_URL=https://192.168.1.75:5173

# CORS (cho phép sinh viên từ IP LAN)
ALLOWED_ORIGINS=https://192.168.1.75:5173,http://192.168.1.75:5173

# Other configs
USE_DEEPFACE=false
DEBUG=true
```

### Bước 2: Chạy Backend

```powershell
cd D:\DeepFaceApp\Backend
venv\Scripts\activate
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

**Output mong đợi:**
```
INFO:     Uvicorn running on http://0.0.0.0:8000
INFO:     Application startup complete
```

**Kiểm tra:** Mở trình duyệt → `http://192.168.1.75:8000/docs` (Swagger UI)

---

## 3️⃣ Cấu hình Frontend (React/Vite)

### Bước 1: Tạo `Frontend/.env.local`

```env
# API URL (thay IP theo mạng của bạn)
VITE_API_URL=http://192.168.1.75:8000
```

### Bước 2: Cập nhật `Frontend/vite.config.js`

```javascript
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',  // Nghe tất cả IP
    port: 5173,
    https: true,  // HTTPS cho LAN
    proxy: {
      '/api': {
        // Thay IP theo mạng của bạn
        target: 'http://192.168.1.75:8000',
        changeOrigin: true,
        secure: false,
      }
    }
  },
  define: {
    __API_URL__: JSON.stringify(process.env.VITE_API_URL || 'http://192.168.1.75:8000')
  }
})
```

### Bước 3: Chạy Frontend

```powershell
cd D:\DeepFaceApp\Frontend
npm install  # Nếu chưa cài
npm run dev
```

**Output mong đợi:**
```
VITE v5.x.x  ready in xxx ms

➜  Local:   https://localhost:5173/
➜  Network: https://192.168.1.75:5173/
```

---

## 4️⃣ Cấu hình Cứng chắc (Khuyến nghị)

### Bước 1: Cập nhật `Frontend/src/api/axios.js`

```javascript
import axios from 'axios'

// Lấy từ environment hoặc sử dụng mặc định
const apiBaseUrl = import.meta.env.VITE_API_URL || '/api/v1/'

console.log('🔗 API Base URL:', apiBaseUrl)

const api = axios.create({
    baseURL: apiBaseUrl,
    headers: {
        'Content-Type': 'application/json',
    },
    timeout: 10000,
})

// Thêm interceptor cho token
api.interceptors.request.use((config) => {
    try {
        const token = localStorage.getItem('token')
        if (token) config.headers.Authorization = `Bearer ${token}`
    } catch (e) {
        console.warn('localStorage not available:', e)
    }
    return config
})

export default api
```

### Bước 2: Cập nhật Backend CORS (nếu cần)

**File: `Backend/app/main.py`**

```python
from fastapi.middleware.cors import CORSMiddleware
import os

# Lấy từ environment
allowed_origins = os.getenv('ALLOWED_ORIGINS', 'http://localhost:5173').split(',')

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
```

---

## 5️⃣ Hướng dẫn Sinh viên Truy cập

### Từ máy tính khác trên mạng LAN

1. **Mở trình duyệt** (Chrome, Edge, Firefox)
2. **Nhập địa chỉ:**
   ```
   https://192.168.1.75:5173
   ```
   *(Thay `192.168.1.75` bằng IP server của bạn)*

3. **Chấp nhận cảnh báo SSL** (self-signed certificate)
   - Click "Advanced" → "Proceed to..."

4. **Đăng nhập** bằng tài khoản sinh viên
   - Tài khoản mặc định: `student01 / password123`

---

## 6️⃣ Script PowerShell Tự động (Tùy chọn)

Tạo file: `Backend/setup_lan.ps1`

```powershell
# Lấy IP local tự động
$IP = (Get-NetIPAddress -AddressFamily IPv4 -Type Unicast | Where-Object {$_.IPAddress -like "192.168.*" -or $_.IPAddress -like "10.*"} | Select-Object -First 1).IPAddress

if (-not $IP) {
    Write-Host "❌ Không thể tìm IP LAN. Vui lòng nhập thủ công!" -ForegroundColor Red
    $IP = Read-Host "Nhập IP LAN của bạn"
}

Write-Host "=== DeepFaceApp LAN Setup ===" -ForegroundColor Green
Write-Host "📍 IP LAN phát hiện: $IP" -ForegroundColor Yellow

# Tạo Backend .env
$backendEnv = @"
DATABASE_URL=postgresql://username:password@localhost:5432/facetrack
JWT_SECRET=your-super-secret-key-here
FRONTEND_URL=https://$IP`:5173
ALLOWED_ORIGINS=https://$IP`:5173,http://$IP`:5173
DEBUG=true
USE_DEEPFACE=false
"@

Set-Content -Path "Backend\.env" -Value $backendEnv
Write-Host "✅ Đã tạo Backend\.env" -ForegroundColor Green

# Tạo Frontend .env.local
$frontendEnv = @"
VITE_API_URL=http://$IP`:8000
"@

Set-Content -Path "Frontend\.env.local" -Value $frontendEnv
Write-Host "✅ Đã tạo Frontend\.env.local" -ForegroundColor Green

# Hiển thị thông tin
Write-Host ""
Write-Host "🚀 Thông tin kết nối:" -ForegroundColor Cyan
Write-Host "  Backend:  http://$IP`:8000" -ForegroundColor Yellow
Write-Host "  Frontend: https://$IP`:5173" -ForegroundColor Yellow
Write-Host "  Swagger:  http://$IP`:8000/docs" -ForegroundColor Yellow
Write-Host ""
Write-Host "📌 Hướng dẫn tiếp theo:" -ForegroundColor Cyan
Write-Host "  1. cd Backend && venv\Scripts\activate && uvicorn app.main:app --host 0.0.0.0 --port 8000" -ForegroundColor Gray
Write-Host "  2. cd Frontend && npm run dev" -ForegroundColor Gray
Write-Host "  3. Sinh viên truy cập: https://$IP`:5173" -ForegroundColor Gray
```

**Chạy:**
```powershell
cd D:\DeepFaceApp
.\Backend\setup_lan.ps1
```

---

## 7️⃣ Troubleshooting

### ❌ "Không kết nối được Backend"

**Kiểm tra:**
1. Backend có đang chạy không?
   ```powershell
   netstat -ano | findstr :8000
   ```

2. Firewall có chặn port 8000 không?
   - Windows Defender → Cho phép port 8000 qua firewall

3. IP backend đúng không?
   - Mở `Frontend/.env.local` → kiểm tra `VITE_API_URL`

### ❌ "CORS Error"

**Giải pháp:**
1. Cập nhật `Backend/.env`:
   ```env
   ALLOWED_ORIGINS=https://192.168.1.75:5173,http://192.168.1.75:5173
   ```

2. Restart backend

### ❌ "SSL Certificate Error"

**Bình thường!** Vite dùng self-signed certificate trên LAN:
- Click "Advanced" → "Proceed anyway"
- Hoặc tạo certificate thật (nâng cao)

### ❌ "Sinh viên không truy cập được"

**Kiểm tra:**
1. Máy sinh viên có kết nối cùng mạng LAN không?
2. IP backend đúng không?
3. Port 5173 & 8000 có bị firewall chặn không?

---

## 8️⃣ Checklist Triển khai LAN

- [ ] Xác định IP LAN hiện tại (ví dụ: `192.168.1.75`)
- [ ] Cập nhật `Backend/.env` với IP mới
- [ ] Cập nhật `Frontend/.env.local` với IP mới
- [ ] Chạy backend: `uvicorn app.main:app --host 0.0.0.0 --port 8000`
- [ ] Chạy frontend: `npm run dev`
- [ ] Test từ máy chủ: `https://localhost:5173` ✅
- [ ] Test từ máy khác: `https://192.168.1.75:5173` ✅
- [ ] Kiểm tra API: `http://192.168.1.75:8000/docs` ✅
- [ ] Sinh viên test đăng nhập ✅

---

## 9️⃣ Khi chuyển sang mạng LAN khác

1. Xác định IP mới
2. Chạy `setup_lan.ps1` hoặc cập nhật `.env` files
3. Restart backend & frontend
4. Sinh viên dùng IP mới để truy cập

---

## 🔟 Tài liệu liên quan

- [README.md](./README.md) - Tổng quan dự án
- [Backend/RUN_BACKEND.md](./Backend/RUN_BACKEND.md) - Hướng dẫn backend chi tiết
- [TESTER_TASKS.md](./TESTER_TASKS.md) - Kiểm thử
- [DEPLOY_TO_LAN.md](./DEPLOY_TO_LAN.md) - Triển khai (nếu có)

---

**✨ Chúc bạn triển khai thành công!**
