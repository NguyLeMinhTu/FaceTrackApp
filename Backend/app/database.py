'''
database.py ~ Cấu hình kết nối database PostgreSQL, tạo session factory và Base ORM

Các hàm:
- create_tables() ~ Tạo tất cả các bảng trong database dựa trên metadata của Base

Các biến module:
- engine ~ SQLAlchemy engine kết nối PostgreSQL
- SessionLocal ~ Session factory để tạo DB sessions
- Base ~ Declarative base cho tất cả ORM models
'''
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base
from app.config import settings


DATABASE_URL = settings.DATABASE_URL

# Tạo engine và session factory
engine = create_engine(DATABASE_URL, future=True)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()


def create_tables() -> None:
    """Tạo tất cả các bảng trong cơ sở dữ liệu dựa trên metadata của Base."""
    Base.metadata.create_all(bind=engine)
