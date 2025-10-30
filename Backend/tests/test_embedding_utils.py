# tests/test_embedding_utils.py - Kiểm tra utils cho nhúng khuôn mặt

import pytest
from app.services.embedding_utils import serialize_embedding, deserialize_embedding


def test_serialize_deserialize_roundtrip():
    emb = [0.1, 0.2, 0.3]
    s = serialize_embedding(emb)
    assert isinstance(s, list)
    assert s == [0.1, 0.2, 0.3]

    d = deserialize_embedding(s)
    assert d == emb
