Recommended setup for face detection (Windows)

This project supports two detection approaches for class photos:

1) ultralytics (YOLOv8) — recommended for class photos
   - Pros: accurate for crowded/class photos, actively maintained
   - Cons: requires PyTorch; choose CPU or GPU wheel appropriate for your machine

2) face_recognition (dlib) — lightweight API
   - Pros: simple API (face_locations), quick prototype
   - Cons: dlib can be painful to install on Windows; condas or prebuilt wheels are recommended

Install ultralytics (recommended path)

Open PowerShell and run:

```powershell
python -m pip install --upgrade pip
python -m pip install pillow numpy opencv-python
# Install CPU-only torch (adjust if you have GPU)
python -m pip install --index-url https://download.pytorch.org/whl/cpu torch torchvision
python -m pip install ultralytics
```

Verify in Python:

```python
import ultralytics
from ultralytics import YOLO
print('ultralytics ok')
```

If you prefer face_recognition (dlib), use conda (recommended on Windows):

```powershell
# Using conda (recommended)
conda install -c conda-forge dlib face_recognition
python -m pip install pillow numpy
```

Notes:
- If you run into PyTorch wheel compatibility on Windows, pick the correct wheel from the PyTorch installation page and install it explicitly.
- After installing the detector dependencies, restart the FastAPI server and retry `POST /api/v1/recognize/class`.
 
OpenCV fallback
----------------
If you don't want to install PyTorch/ultralytics, the code now supports an OpenCV Haar-cascade fallback which works out-of-the-box with `opencv-python` and `numpy`.

Install OpenCV + imaging libs:

```powershell
python -m pip install pillow numpy opencv-python
```

The fallback is less accurate than YOLO but is lightweight and often good enough for frontal face photos.
