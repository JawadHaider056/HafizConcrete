import hmac
import time
from collections import defaultdict, deque
from datetime import datetime, timedelta, timezone

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError, VerifyMismatchError
from fastapi import HTTPException, Request

from .config import get_settings

_ph = PasswordHasher()
ALGO = "HS256"


def hash_password(password: str) -> str:
    return _ph.hash(password)


def verify_password(password: str, hashed: str) -> bool:
    try:
        return _ph.verify(hashed, password)
    except (VerifyMismatchError, VerificationError, InvalidHashError):
        return False


def constant_time_equal(a: str, b: str) -> bool:
    return hmac.compare_digest(a.encode(), b.encode())


def validate_password_strength(pw: str) -> None:
    if len(pw) < 10:
        raise HTTPException(422, "Password must be at least 10 characters long.")
    if pw.lower() == pw or pw.upper() == pw or not any(c.isdigit() for c in pw):
        raise HTTPException(422, "Password must mix upper-case, lower-case letters and digits.")


def create_token(user_id: int, token_version: int, remember: bool) -> tuple[str, int]:
    s = get_settings()
    delta = timedelta(days=s.remember_token_days) if remember else timedelta(minutes=s.access_token_minutes)
    exp = datetime.now(timezone.utc) + delta
    token = jwt.encode({"sub": str(user_id), "ver": token_version, "exp": exp}, s.secret_key, algorithm=ALGO)
    return token, int(delta.total_seconds())


def decode_token(token: str) -> dict:
    return jwt.decode(token, get_settings().secret_key, algorithms=[ALGO])


# ---- Simple sliding-window rate limiter (per process) -----------------------------------
# Good enough for a single Render instance. For multi-instance deployments use Redis instead.
class RateLimiter:
    def __init__(self):
        self.hits: dict[str, deque] = defaultdict(deque)

    def check(self, key: str, limit: int, window: int) -> None:
        now = time.monotonic()
        q = self.hits[key]
        while q and now - q[0] > window:
            q.popleft()
        if len(q) >= limit:
            retry = int(window - (now - q[0])) + 1
            raise HTTPException(429, f"Too many requests. Please try again in {retry} seconds.",
                                headers={"Retry-After": str(retry)})
        q.append(now)

    def reset(self):
        self.hits.clear()


limiter = RateLimiter()


def client_ip(request: Request) -> str:
    fwd = request.headers.get("x-forwarded-for")
    if fwd:
        return fwd.split(",")[0].strip()
    return request.client.host if request.client else "unknown"
