# tests/conftest.py - Cấu hình chung cho các bài kiểm tra

import sys
from pathlib import Path

# Kiểm tra gốc dự án (Backend/) có trên sys.path để các bài kiểm tra có thể nhập gói `app`
ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))
