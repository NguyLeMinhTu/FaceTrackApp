# Hướng dẫn Chạy Backend DeepFaceApp

## Tổng quan

Backend của DeepFaceApp được xây dựng bằng FastAPI với PostgreSQL database, sử dụng SQLAlchemy ORM và hỗ trợ nhận diện khuôn mặt với DeepFace.

## Yêu cầu hệ thống

- **Python**: 3.8+
- **PostgreSQL**: 12+
- **Git**: Để clone repository
- **RAM**: Tối thiểu 8GB (khuyến nghị 16GB+ cho AI models)
- **GPU**: Khuyến nghị có GPU NVIDIA cho xử lý AI nhanh hơn

## Cài đặt

### 1. Clone repository và vào thư mục Backend

```bash
git clone <repository-url>
cd DeepFaceApp/Backend
```

### 2. Tạo virtual environment

```bash
# Windows
python -m venv venv
venv\Scripts\activate

# Linux/Mac
python -m venv venv
source venv/bin/activate
```

### 3. Cài đặt dependencies

```bash
pip install -r requirements.txt
```

> **Lưu ý**: Quá trình cài đặt có thể mất 10-15 phút, đặc biệt là các package AI như torch, tensorflow.

### 4. Cấu hình môi trường

Tạo file `.env` trong thư mục Backend:

```env
# Database
DATABASE_URL=postgresql://username:password@localhost:5432/facetrack

# JWT Secret (thay đổi cho production)
JWT_SECRET=your-super-secret-key-here
JWT_ALGORITHM=HS256
JWT_EXPIRATION_MINUTES=1440

# Recognition thresholds
RECOGNITION_THRESHOLD=0.5
SPOOF_THRESHOLD=0.4

# Rate limiting
RATE_LIMIT_PER_MINUTE=100

# Debug mode
DEBUG=true

# CORS
ALLOWED_ORIGINS=*

# Cloudinary (tùy chọn cho production)
CLOUDINARY_NAME=your-cloud-name
CLOUDINARY_API_KEY=your-api-key
CLOUDINARY_API_SECRET=your-api-secret

# Feature flags
USE_DEEPFACE=false  # Set to true nếu muốn sử dụng DeepFace
```

## Setup Database

### 1. Tạo database PostgreSQL

```sql
CREATE DATABASE facetrack;
CREATE USER facetrack_user WITH PASSWORD 'your_password';
GRANT ALL PRIVILEGES ON DATABASE facetrack TO facetrack_user;
```

### 2. Chạy migrations

```bash
# Tạo tables và constraints
alembic upgrade head

# Hoặc nếu cần tạo migration mới
alembic revision --autogenerate -m "Initial migration"
alembic upgrade head
```

### 3. Seed data (tùy chọn)

```bash
# Tạo tài khoản teacher mặc định
python scripts/seed_teacher.py --user-id admin --name "Administrator" --email admin@example.com --password admin123
```

## Chạy ứng dụng

### Development mode

```bash
# Chạy server với auto-reload
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

### Production mode

```bash
# Sử dụng gunicorn cho production
pip install gunicorn
gunicorn app.main:app -w 4 -k uvicorn.workers.UvicornWorker --bind 0.0.0.0:8000
```

## API Documentation

Khi server đang chạy, truy cập:
- **Swagger UI**: http://localhost:8000/docs
- **ReDoc**: http://localhost:8000/redoc
- **OpenAPI JSON**: http://localhost:8000/openapi.json

## Testing

### Chạy unit tests

```bash
# Chạy tất cả tests
pytest

# Chạy với coverage
pytest --cov=app --cov-report=html

# Chạy tests cụ thể
pytest tests/test_users.py
pytest tests/test_courses.py
```

### Test API endpoints

```bash
# Test bulk upload
python scripts/test_bulk_upload.py

# Kiểm tra database schema
python scripts/check_schema.py
```

## Scripts hữu ích

### Database management

```bash
# Kiểm tra schema database
python scripts/check_schema.py

# Export dữ liệu
python scripts/export_data.py

# Import dữ liệu
python scripts/import_data.py

# Kiểm tra duplicates
python scripts/check_duplicates.py

# Fix enrollments
python scripts/fix_enrollments_for_course.py
```

### Debug tools

```bash
# Debug user notifications
python scripts/debug_check_user.py

# Report bad emails
python scripts/report_bad_emails.py
```

## Troubleshooting

### Lỗi thường gặp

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
   - Download models manually vào thư mục weights/

### Logs và Debug

- Logs được ghi vào console và có thể cấu hình log level
- Sử dụng `--reload` để auto-restart khi code thay đổi
- Kiểm tra `/debug/` endpoints cho thông tin debug

## Cấu trúc thư mục

```
Backend/
├── app/
│   ├── api/routers/     # API endpoints
│   ├── models/          # SQLAlchemy models
│   ├── schemas/         # Pydantic schemas
│   ├── services/        # Business logic
│   └── utils/           # Utilities
├── scripts/             # Utility scripts
├── tests/               # Unit tests
├── alembic/             # Database migrations
├── requirements.txt     # Python dependencies
└── README.md
```

## Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| DATABASE_URL | PostgreSQL connection string | Required |
| JWT_SECRET | Secret key cho JWT | Required |
| USE_DEEPFACE | Enable DeepFace processing | false |
| DEBUG | Debug mode | true |
| RECOGNITION_THRESHOLD | Ngưỡng nhận diện | 0.5 |

## Production Deployment

1. **Security**:
   - Thay đổi JWT_SECRET
   - Cấu hình CORS properly
   - Sử dụng HTTPS
   - Rate limiting

2. **Performance**:
   - Sử dụng gunicorn với multiple workers
   - Cấu hình database connection pooling
   - Enable caching nếu cần

3. **Monitoring**:
   - Logs aggregation
   - Health checks
   - Metrics collection

## Support

Nếu gặp vấn đề, kiểm tra:
1. Logs của ứng dụng
2. Database connections
3. Dependencies versions
4. System resources (RAM, GPU)

## License

[Your License Here]