'''
embedding_utils.py ~ Các tiện ích tuần tự hóa/giải tuần tự hóa vector embedding khuôn mặt

Các hàm:
- serialize_embedding() ~ Chuyển đổi danh sách float thành định dạng lưu trữ (list)
- deserialize_embedding() ~ Chuyển đổi định dạng lưu trữ thành danh sách float
'''
# utils/embedding_utils.py - Các tiện ích để tuần tự hóa và giải tuần tự hóa nhúng
from typing import List, Any

# Serialize_embedding ~ Hàm tuần tự hóa nhúng (danh sách float thành định dạng lưu trữ)
def serialize_embedding(embedding: List[float]) -> Any:
    return list(embedding)

# Deserialize_embedding ~ Hàm giải tuần tự hóa nhúng (định dạng lưu trữ thành danh sách float)
def deserialize_embedding(value: Any) -> List[float]:
    if value is None:
        return []
    return [float(x) for x in value]
from typing import List, Any

# serialize_embedding ~ Hàm tuần tự hóa nhúng (danh sách float thành định dạng lưu trữ)
def serialize_embedding(emb: List[float]) -> Any:
    if emb is None:
        return None
    return [float(x) for x in emb]

# deserialize_embedding ~ Hàm giải tuần tự hóa nhúng (định dạng lưu trữ thành danh sách float)
def deserialize_embedding(value: Any) -> List[float]:
    if value is None:
        return []
    return [float(x) for x in value]
