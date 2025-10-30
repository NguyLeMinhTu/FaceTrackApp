'''
face_recognition.py ~ Dịch vụ nhận diện khuôn mặt sử dụng DeepFace với fallback

Các hàm:
- find_best_match() ~ Tìm người dùng phù hợp nhất cho ảnh đã cho, trả về {user_id, confidence} hoặc None
- _get_embedding_from_deepface() ~ Lấy vector embedding từ DeepFace
- _cosine_similarity() ~ Tính toán cosine similarity giữa hai vectors
- _load_face_encodings() ~ Tải tất cả face encodings từ database để so khớp
'''
"""Face recognition service (scaffold). ~ Nhận diện khuôn mặt.

Cung cấp giao diện đơn giản:
- find_best_match(image_bytes, db, threshold) -> {user_id, confidence} or None ~ Tìm người dùng phù hợp nhất cho ảnh đã cho
  - Sử dụng DeepFace nếu có, hoặc trả về None nếu không có DeepFace

- Module này sử dụng optional-import cho DeepFace. 
- Nếu DeepFace không khả dụng, nó sẽ quay lại một bộ so khớp giả mạo
- Luôn trả về không khớp hoặc các kết quả giả định có thể đoán trước cho việc kiểm tra.
"""
from typing import Optional, Dict, List
from app.config import settings
import logging
import math
from threading import Lock

# Có DeepFace không?
_has_deepface = False
try:
    from deepface import DeepFace  # type: ignore
    _has_deepface = True
except Exception:
    _has_deepface = False

# Tính toán cosine similarity giữa hai vector
def _cosine_similarity(a: List[float], b: List[float]) -> float:
    """Compute cosine similarity. Use numpy if available (much faster for large vectors).

    Returns -1.0 on invalid input or mismatch.
    """
    if not a or not b or len(a) != len(b):
        return -1.0
    try:
        import numpy as _np
        va = _np.asarray(a, dtype=_np.float32)
        vb = _np.asarray(b, dtype=_np.float32)
        na = _np.linalg.norm(va)
        nb = _np.linalg.norm(vb)
        if na == 0 or nb == 0:
            return -1.0
        return float(_np.dot(va, vb) / (na * nb))
    except Exception:
        # Fallback to pure-python implementation
        dot = 0.0
        na = 0.0
        nb = 0.0
        for x, y in zip(a, b):
            dot += x * y
            na += x * x
            nb += y * y
        if na == 0 or nb == 0:
            return -1.0
        return dot / (math.sqrt(na) * math.sqrt(nb))

# Lấy embedding từ DeepFace
def _get_embedding_from_deepface(image_bytes: bytes) -> Optional[List[float]]:
    import tempfile, os
    # If DeepFace usage is disabled via config, don't attempt to import or run it
    if not getattr(settings, 'USE_DEEPFACE', False):
        # Return a deterministic placeholder embedding length 512 of zeros so DB is valid
        return [0.0] * 512

    try:
        tmp = tempfile.NamedTemporaryFile(delete=False, suffix='.jpg')
        try:
            tmp.write(image_bytes)
            tmp.flush()
            tmp.close()
            # Use global model caching where DeepFace allows heavy model reuse. DeepFace's API
            # doesn't expose a public model object easily, so we still call represent but
            # try to ensure DeepFace import happens only once.
            emb = DeepFace.represent(img_path=tmp.name, model_name='VGG-Face', enforce_detection=False)
            # Debug: log brief info about returned embedding structure
            try:
                import logging
                if isinstance(emb, list):
                    logging.getLogger(__name__).debug(f"DeepFace.represent returned list of length {len(emb)}")
                    # if nested list, log inner length
                    if len(emb) > 0 and isinstance(emb[0], (list, tuple)):
                        logging.getLogger(__name__).debug(f"First element length: {len(emb[0])}")
                else:
                    logging.getLogger(__name__).debug(f"DeepFace.represent returned object of type {type(emb)}")
            except Exception:
                pass
            # DeepFace.represent can return several shapes depending on backend/version:
            # - a list of floats (embedding)
            # - a list of lists (multiple embeddings)
            # - a list of dicts like [{'embedding': [...], ...}]
            # Normalize these into a single list[float] or None on failure.
            # If first element is a dict with key 'embedding', extract it.
            if isinstance(emb, list) and len(emb) > 0 and isinstance(emb[0], dict) and 'embedding' in emb[0]:
                inner = emb[0].get('embedding')
                try:
                    return list(map(float, inner)) if inner is not None else None
                except Exception:
                    logging.getLogger(__name__).exception('Failed to convert nested embedding to floats')
                    return None
            if isinstance(emb, list) and len(emb) > 0 and isinstance(emb[0], (list, tuple)):
                return list(map(float, emb[0]))
            elif isinstance(emb, (list, tuple)):
                try:
                    return list(map(float, emb))
                except Exception:
                    logging.getLogger(__name__).exception('Failed to convert embedding sequence to floats')
                    return None
            else:
                try:
                    return [float(x) for x in emb]
                except Exception:
                    logging.getLogger(__name__).exception('Failed to convert embedding object to floats')
                    return None
        finally:
            try:
                os.unlink(tmp.name)
            except Exception:
                pass
    except Exception:
        logging.exception("DeepFace embedding failed")
        return None

# Tìm người dùng phù hợp nhất cho ảnh đã cho
def find_best_match(image_bytes: bytes, db, threshold: float = None) -> Optional[Dict]:
    """
    Tìm người dùng phù hợp nhất cho ảnh đã cho.

    Trả về None nếu không có khớp nào vượt qua ngưỡng.
    Hợp lệ trả về: {'user_id': ..., 'confidence': ..., 'distance': ...} hoặc None.
    Sử dụng DeepFace nếu có, hoặc trả về None nếu không có DeepFace.
    """
    
    th = threshold if threshold is not None else settings.RECOGNITION_THRESHOLD

    # Get embedding either via DeepFace (if available) or fail
    embedding = None
    if _has_deepface:
        embedding = _get_embedding_from_deepface(image_bytes)
    else:
        # No DeepFace: cannot compute real embedding; return None
        return None

    if not embedding:
        return None

    # Load (and cache) all face encodings from DB to avoid querying on every frame.
    # Simple in-memory cache with a lock; callers can clear the cache by setting
    # `find_best_match._cache_refresh = True` (useful after enrollment changes).
    try:
        from app.models.face_encoding import FaceEncoding
        # Initialize cache structures on first use
        global _emb_cache, _emb_cache_lock
        try:
            _emb_cache
        except NameError:
            _emb_cache = []  # list of tuples (user_id, embedding)
            # additional numpy-backed cache for fast vector ops
            _emb_cache_mat = None  # numpy array of shape (N, D)
            _emb_cache_ids = []
            _emb_cache_lock = Lock()
            # allow external refresh
            find_best_match._cache_refresh = False

        # Refresh if requested or cache empty
        with _emb_cache_lock:
            if getattr(find_best_match, '_cache_refresh', False) or not _emb_cache:
                try:
                    rows = db.query(FaceEncoding).all()
                except Exception:
                    logging.exception("Failed to load face encodings from DB")
                    return None
                _emb_cache = []
                _emb_cache = []
                _emb_cache_ids = []
                for r in rows:
                    try:
                        stored = r.embedding or []
                        if not isinstance(stored, list):
                            continue
                        _emb_cache.append((r.user_id, stored))
                        _emb_cache_ids.append(r.user_id)
                    except Exception:
                        continue
                # build numpy matrix once for fast batch similarity if numpy present
                try:
                    import numpy as _np
                    if len(_emb_cache) > 0:
                        _emb_cache_mat = _np.asarray([e for (_, e) in _emb_cache], dtype=_np.float32)
                    else:
                        _emb_cache_mat = _np.zeros((0, 0), dtype=_np.float32)
                except Exception:
                    _emb_cache_mat = None
                # reset refresh flag
                find_best_match._cache_refresh = False

        # Now compute similarity against cached embeddings
        best = None
        best_sim = -1.0
        # Try to vectorize: convert cache embeddings to numpy array once if numpy present
        try:
            import numpy as _np
            query_vec = _np.asarray(embedding, dtype=_np.float32)
            # Prefer using cached numpy matrix if available
            cache_mat = None
            try:
                cache_mat = _emb_cache_mat
            except NameError:
                cache_mat = None
            if cache_mat is None or cache_mat.size == 0:
                cache_mat = _np.asarray([e for (_, e) in _emb_cache], dtype=_np.float32)
            if cache_mat.size == 0:
                return None
            # normalize
            q_norm = query_vec / (_np.linalg.norm(query_vec) + 1e-8)
            c_norms = cache_mat / (_np.linalg.norm(cache_mat, axis=1, keepdims=True) + 1e-8)
            sims = (c_norms @ q_norm).astype(_np.float32)
            # find best
            idx = int(_np.argmax(sims))
            best_sim = float(sims[idx])
            best = _emb_cache[idx]
            best_user_id = _emb_cache_ids[idx] if len(_emb_cache_ids) > idx else best[0]
            best_user_id = best[0] if best is not None else None
        except Exception:
            # Fallback to python loop
            for user_id, stored in _emb_cache:
                try:
                    sim = _cosine_similarity(embedding, stored)
                    if sim > best_sim:
                        best_sim = sim
                        best_user_id = user_id
                        best = (user_id, stored)
                except Exception:
                    continue
        # adapt best to original row-like object for return compatibility
        if best is not None and isinstance(best, tuple):
            # best is (user_id, stored_embedding)
            class _Dummy:
                pass
            dummy = _Dummy()
            dummy.user_id = best[0]
            dummy.embedding = best[1]
            best = dummy
    except Exception:
        logging.exception("Failed to load or cache face encodings from DB")
        return None

    # interpret similarity as confidence (0..1); ensure threshold
    if best is None or best_sim < th:
        return None

    return {"user_id": best.user_id, "confidence": float(best_sim), "distance": float(1.0 - best_sim)}
