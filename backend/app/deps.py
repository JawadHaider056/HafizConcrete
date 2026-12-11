import jwt
from fastapi import Depends, HTTPException, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from .db import get_db
from .models import AdminUser
from .security import client_ip, decode_token

bearer = HTTPBearer(auto_error=False)


def current_admin(creds: HTTPAuthorizationCredentials | None = Depends(bearer),
                  db: Session = Depends(get_db)) -> AdminUser:
    if not creds:
        raise HTTPException(401, "Not authenticated.", headers={"WWW-Authenticate": "Bearer"})
    try:
        payload = decode_token(creds.credentials)
    except jwt.ExpiredSignatureError:
        raise HTTPException(401, "Session expired. Please log in again.")
    except jwt.PyJWTError:
        raise HTTPException(401, "Invalid token.")
    user = db.get(AdminUser, int(payload["sub"]))
    if not user or not user.is_active or user.token_version != payload.get("ver"):
        raise HTTPException(401, "Session is no longer valid. Please log in again.")
    return user


def ip_of(request: Request) -> str:
    return client_ip(request)
