'''
main.py ~ Tạo ứng dụng FastAPI chính, cấu hình CORS, đăng ký routers, khởi tạo database

Các hàm:
- create_app() ~ Tạo instance FastAPI với middleware CORS và đăng ký routers
- on_startup() ~ Event startup để tự động tạo các bảng DB khi ứng dụng khởi động
'''
from fastapi import FastAPI
from app.config import settings
from fastapi.middleware.cors import CORSMiddleware 

from app.database import create_tables as create_tables
# Thêm create_tables để tự động tạo bảng khi khởi động ứng dụng trong môi trường phát triển
# (chỉ khi sử dụng cơ sở dữ liệu cục bộ để tránh rủi ro trong môi trường production)

# Routers
from app.api.routers import auth as auth_router
from app.api.routers import users as users_router
from app.api.routers import courses as courses_router
from app.api.routers import recognize as recognize_router

try:
    create_tables = create_tables
except Exception:
    create_tables = None


def create_app() -> FastAPI:
    app = FastAPI(title="FACETRACK Backend", debug=settings.DEBUG)

    # Configure CORS so browser preflight (OPTIONS) requests are accepted in development
    try:
        CORSMiddleware  # ensure CORSMiddleware is available

        # settings.ALLOWED_ORIGINS may be '*' or a comma-separated list
        if isinstance(settings.ALLOWED_ORIGINS, str) and settings.ALLOWED_ORIGINS.strip() == '*':
            allow_origins = ['*']
        else:
            allow_origins = [o.strip() for o in str(settings.ALLOWED_ORIGINS).split(',') if o.strip()]

        app.add_middleware(
            CORSMiddleware,
            allow_origins=allow_origins,
            allow_credentials=True,
            allow_methods=['*'],
            allow_headers=['*'],
        )
    except Exception:
        # If CORS middleware can't be added for some reason, continue without failing
        pass

    @app.get("/health")
    def health():
        return {"status": "ok"}

    # register routers for auth and users (phase 3)
    try:
        app.include_router(auth_router.router)
        app.include_router(users_router.router)
        app.include_router(courses_router.router)
        app.include_router(recognize_router.router)
    except Exception:
        pass  # nếu routers không có sẵn trong một số môi trường thì bỏ qua
    return app


app = create_app()


@app.on_event("startup")
def on_startup():
    if create_tables is not None:
        try:
            # Thêm models để chúng đăng ký với Base.metadata
            try:
                import app.models  # noqa: F401
            except Exception:
                pass

            create_tables()
        except Exception:
            # ignore DB create errors in environments where DB is not configured
            pass


if __name__ == "__main__":
    import uvicorn
    try:
        # recommend using CLI `uvicorn app.main:app --reload` in dev; this block allows running as script too
        uvicorn.run("app.main:app", host="0.0.0.0", port=8000, reload=settings.DEBUG, lifespan='on')
    except KeyboardInterrupt:
        # allow clean exit on Ctrl+C
        pass
    except Exception:
        # ensure we don't crash with unhandled exceptions during shutdown
        try:
            raise
        except Exception:
            pass
    # uvicorn app.main:app --reload
