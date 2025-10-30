'''
config.py ~ Cấu hình ứng dụng sử dụng Pydantic Settings, tải biến môi trường từ .env

Các lớp:
- Settings ~ Lớp Pydantic chứa tất cả cài đặt ứng dụng (DB_URL, JWT, thresholds, CORS, Cloudinary, v.v.)

Các biến module:
- settings ~ Instance Settings global được tạo để sử dụng trong toàn bộ ứng dụng
'''
try:
    # Phiên bản pydantic v2.11+ đã chuyển BaseSettings sang gói pydantic-settings
    # Ví dụ: https://pydantic.dev/latest/migration/#migrating-to-pydantic-settings
    from pydantic_settings import BaseSettings

except Exception:
    # Đối với các phiên bản pydantic cũ hơn
    from pydantic import BaseSettings
from pathlib import Path


class Settings(BaseSettings):
    # Database - kết nối PostgreSQL
    DATABASE_URL: str = "postgresql://postgres:123456@localhost:5432/facetrack"  # default for quick local dev (override in .env)

    # JWT
    JWT_SECRET: str = "supersecretkey"  # Thay đổi giá trị mặc định này trong .env cho môi trường production
    JWT_ALGORITHM: str = "HS256"        # Thuật toán mã hóa JWT
    JWT_EXPIRATION_MINUTES: int = 1440  # Giới hạn thời gian sử dụng của JWT (1 ngày)

    # Recognition thresholds
    RECOGNITION_THRESHOLD: float = 0.5  # Ngưỡng nhận diện khuôn mặt
    SPOOF_THRESHOLD: float = 0.4        # Ngưỡng phát hiện giả mạo

    # Rate limiting
    RATE_LIMIT_PER_MINUTE: int = 100    # Giới hạn số yêu cầu mỗi phút

    DEBUG: bool = True                  # Chế độ gỡ lỗi (debug mode)
    ALLOWED_ORIGINS: str = "*"          # CORS - cho phép tất cả các nguồn (thay đổi trong .env cho production)

    # Đường dẫn gốc của dự án
    PROJECT_ROOT: Path = Path(__file__).resolve().parents[1]

    # Cấu hình để pydantic tự động tải biến môi trường từ file .env
    class Config:
        env_file = Path(__file__).resolve().parents[1] / ".env"

    # Cloudinary configuration (optional)
    CLOUDINARY_NAME: str | None = None
    CLOUDINARY_API_KEY: str | None = None
    CLOUDINARY_API_SECRET: str | None = None
    # Feature flag: enable/disable DeepFace-based embedding computation
    USE_DEEPFACE: bool = False

# Tạo một instance của Settings để sử dụng trong toàn bộ ứng dụng
settings = Settings()
