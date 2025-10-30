"""Init DB script for FACETRACK backend.

Run this script to create tables and (attempt to) enable pgvector extension on Postgres.
Example:
    .\.venv\Scripts\Activate.ps1
    python scripts/init_db.py
"""
import sys
from pathlib import Path

# Ensure project root is on sys.path so `import app` works when running this script
PROJECT_ROOT = Path(__file__).resolve().parents[1]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from sqlalchemy import inspect, text
from sqlalchemy.exc import SQLAlchemyError
from app.config import settings
from app.database import engine, Base


def enable_pgvector(conn):
    """Tạo pgvector extension trên Postgres.

    Chạy trong AUTOCOMMIT (không có giao dịch xung quanh) để tránh để lại
    session trong một giao dịch bị hủy nếu việc tạo extension thất bại.
    """
    try:
        # Sử dụng một kết nối autocommit riêng để lỗi không làm hỏng công việc sau này
        with engine.connect().execution_options(isolation_level="AUTOCOMMIT") as autocommit_conn:
            autocommit_conn.exec_driver_sql("CREATE EXTENSION IF NOT EXISTS vector;")
            print("pgvector extension ensured (if running Postgres and privileges allow).")
    except Exception as e:
        # Cảnh báo nếu không thể tạo pgvector extension
        print("Message:", e)
        print("Hint: the 'vector' extension must be installed on the PostgreSQL server host.")
        print("If you are running Postgres locally on Windows, consider using a Docker image that includes pgvector:")
        print("  e.g. ankane/pgvector:postgres-17")


def main():
    print("DATABASE_URL:", settings.DATABASE_URL)

    import traceback

    try:
        # Đăng ký tất cả các model với Base.metadata
        try:
            import app.models  # noqa: F401 - import for side-effects (model registration)
        except Exception:
            pass

        # Nếu sử dụng Postgres, cố gắng tạo pgvector extension (bên ngoài giao dịch)
        if settings.DATABASE_URL.startswith("postgres"):
            enable_pgvector(None)

        with engine.begin() as conn:
            print("Creating tables from SQLAlchemy metadata...")
            # Sử dụng kết nối hiện tại cho create_all để tránh các kết nối ngầm định mới
            Base.metadata.create_all(bind=conn)

            inspector = inspect(conn)
            tables = inspector.get_table_names()
            print("Đã tạo / bảng:")
            for t in tables:
                print(" -", t)

    except SQLAlchemyError as e:
        print("SQLAlchemy lỗi khi tạo bảng:")
        traceback.print_exc()
    except Exception as e:
        print("Message:", e)
        traceback.print_exc()


if __name__ == "__main__":
    main()
