'''
detector.py ~ Wrapper phát hiện khuôn mặt, ưu tiên YOLO rồi fallback OpenCV Haar cascades

Các hàm:
- detect_faces() ~ Phát hiện khuôn mặt từ ảnh bytes, trả về danh sách bounding boxes (left, top, right, bottom)
'''
"""Detector wrapper: tries ultralytics (YOLO) first and falls back to OpenCV Haar cascades.

Public:
  detect_faces(image_bytes) -> list of (left, top, right, bottom)

The function is tolerant: it attempts the fastest / most accurate method available. If neither
ultralytics nor OpenCV are available it raises ImportError so callers can fall back to single-image
matching.
"""
from typing import List, Tuple


def detect_faces(image_bytes: bytes) -> List[Tuple[int, int, int, int]]:
    """Detect faces and return list of bounding boxes (left, top, right, bottom).

    Priority:
      1. ultralytics (YOLO) if installed
      2. OpenCV Haar cascade fallback

    Raises ImportError if no supported detector is available.
    """
    # Try ultralytics first (recommended). Keep imports local so missing packages don't break startup.
    try:
        # Local imports so missing deps don't break module import
        import io
        from PIL import Image
        import numpy as np
        from ultralytics import YOLO

        # Cache the model to avoid reloading on each call
        global _yolo_model, _yolo_device, _yolo_half  # type: ignore
        try:
            _yolo_model
        except NameError:
            _yolo_model = YOLO('yolov8n.pt')
            # detect if CUDA is available and attempt to use it
            try:
                _yolo_device = 'cuda:0'
                # try a lightweight device move - may fail depending on ultralytics API
                _yolo_model.model.to('cuda:0')
                _yolo_half = True
            except Exception:
                _yolo_device = 'cpu'
                _yolo_half = False

        img = Image.open(io.BytesIO(image_bytes)).convert('RGB')

        # Resize to a reasonable max dimension for speed while keeping aspect ratio
        try:
            max_dim = 640
            w, h = img.size
            scale = min(1.0, float(max_dim) / max(w, h))
            if scale < 1.0:
                img = img.resize((int(w * scale), int(h * scale)), resample=Image.BILINEAR)
        except Exception:
            # if any failure, continue with original image
            pass

        arr = np.array(img)

        # Run inference; use device hint and half precision if available for speed
        try:
            if _yolo_device != 'cpu':
                results = _yolo_model(arr, device=_yolo_device, imgsz=640, half=_yolo_half)
            else:
                results = _yolo_model(arr, imgsz=640)
        except Exception:
            # fallback to basic call
            results = _yolo_model(arr, imgsz=640)

        boxes = []
        for r in results:
            for b in getattr(r, 'boxes', []):
                xy = None
                try:
                    if hasattr(b, 'xyxy'):
                        # b.xyxy can be a tensor-like with shape (n,4)
                        val = b.xyxy
                        # val may be indexable
                        try:
                            xy = val[0].cpu().numpy()
                        except Exception:
                            try:
                                xy = val.cpu().numpy()
                            except Exception:
                                xy = None
                except Exception:
                    xy = None

                if xy is None:
                    continue

                x1, y1, x2, y2 = map(int, xy[:4])
                boxes.append((x1, y1, x2, y2))

        return boxes
    except Exception:
        # Either ultralytics or imaging libs missing, fall through to OpenCV fallback
        pass

    # OpenCV Haar-cascade fallback (more likely available and lightweight)
    try:
        import cv2
        import numpy as np

        # decode image bytes
        arr = np.frombuffer(image_bytes, dtype=np.uint8)
        img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
        if img is None:
            raise ValueError('Could not decode image bytes')

        gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
        cascade_path = cv2.data.haarcascades + 'haarcascade_frontalface_default.xml'
        detector = cv2.CascadeClassifier(cascade_path)
        faces = detector.detectMultiScale(gray, scaleFactor=1.1, minNeighbors=5, minSize=(30, 30))

        boxes = []
        for (x, y, w, h) in faces:
            boxes.append((int(x), int(y), int(x + w), int(y + h)))

        return boxes
    except Exception as e:
        # No detector available
        raise ImportError('No supported detector is available (ultralytics or OpenCV)') from e

