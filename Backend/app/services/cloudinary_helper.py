'''
cloudinary_helper.py ~ Helper functions tải lên/xóa ảnh từ Cloudinary

Các hàm:
- upload_image() ~ Tải lên ảnh bytes lên Cloudinary, trả về {url, public_id}
- delete_image() ~ Xóa ảnh theo public_id từ Cloudinary
- _ensure_configured() ~ Kiểm tra cấu hình Cloudinary có hợp lệ không
'''
# cloudinary_helper.py ~ Helper functions to upload/delete images to/from Cloudinary
from typing import Optional
from app.config import settings

_cloudinary_available = False
_uploader = None

try:
    import cloudinary
    import cloudinary.uploader as _u
    _cloudinary_available = True
    _uploader = _u
except Exception:
    _cloudinary_available = False


def _ensure_configured():
    if not _cloudinary_available:
        raise RuntimeError(
            "cloudinary package not installed. Install 'cloudinary' or set up a mock for local dev."
        )
    if not (settings.CLOUDINARY_NAME and settings.CLOUDINARY_API_KEY and settings.CLOUDINARY_API_SECRET):
        raise RuntimeError("Cloudinary config missing: set CLOUDINARY_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET in .env")


def upload_image(file_bytes: bytes, public_id: Optional[str] = None, folder: Optional[str] = None) -> dict:
    """Upload image bytes to Cloudinary. Returns {'url': secure_url, 'public_id': public_id}.

    In DEBUG mode (when CLOUDINARY not configured) returns a mock response.
    """
    # If cloudinary isn't available but we're in debug, return deterministic mock
    if not _cloudinary_available:
        if settings.DEBUG:
            mock_id = public_id or "mock/" + (folder or "dev") + "/img_1"
            return {"url": f"https://res.cloudinary.com/{settings.CLOUDINARY_NAME or 'demo'}/image/upload/{mock_id}.jpg", "public_id": mock_id}
        _ensure_configured()

    # configure cloudinary with settings
    cloudinary.config(
        cloud_name=settings.CLOUDINARY_NAME,
        api_key=settings.CLOUDINARY_API_KEY,
        api_secret=settings.CLOUDINARY_API_SECRET,
        secure=True,
    )

    upload_opts = {"resource_type": "image"}
    if public_id:
        upload_opts["public_id"] = public_id
    if folder:
        upload_opts["folder"] = folder

    resp = _uploader.upload(file_bytes, **upload_opts)
    return {"url": resp.get("secure_url"), "public_id": resp.get("public_id"), "raw": resp}


def delete_image(public_id: str) -> dict:
    """Delete an image by public_id. Returns uploader.destroy response."""
    if not _cloudinary_available:
        if settings.DEBUG:
            return {"result": "not_found"}
        _ensure_configured()

    cloudinary.config(
        cloud_name=settings.CLOUDINARY_NAME,
        api_key=settings.CLOUDINARY_API_KEY,
        api_secret=settings.CLOUDINARY_API_SECRET,
        secure=True,
    )
    resp = _uploader.destroy(public_id, resource_type="image")
    return resp
