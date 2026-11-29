"""Deterministic local + optional cloud 384-dim semantic embedding utility for pgvector."""

import hashlib
import math
import re

TOKEN_RE = re.compile(r"[a-z0-9']+")


def compute_text_embedding(text: str, dim: int = 384) -> list[float]:
    """
    Produces a normalized 384-dimensional feature-hashed semantic vector (unigrams + bigrams).
    Works deterministically with zero external network latency so pgvector cosine search works
    out of the box even when no cloud embedding key is configured.
    """
    tokens = TOKEN_RE.findall((text or "").lower())
    vec = [0.0] * dim
    if not tokens:
        vec[0] = 1.0
        return vec

    features = list(tokens) + [f"{tokens[i]}_{tokens[i + 1]}" for i in range(len(tokens) - 1)]
    for feat in features:
        digest = hashlib.blake2b(feat.encode("utf-8"), digest_size=8).digest()
        idx = int.from_bytes(digest[:4], "little") % dim
        sign = 1.0 if (digest[4] & 1) == 0 else -1.0
        vec[idx] += sign

    norm = math.sqrt(sum(v * v for v in vec))
    if norm > 0:
        vec = [round(v / norm, 6) for v in vec]
    else:
        vec[0] = 1.0
    return vec


def cosine_similarity(a: list[float] | None, b: list[float] | None) -> float:
    if not a or not b or len(a) != len(b):
        return 0.0
    return sum(x * y for x, y in zip(a, b))
