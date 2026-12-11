from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..config import get_settings
from ..db import get_db
from ..deps import current_admin, ip_of
from ..models import AdminUser
from ..schemas import CredentialsIn, LoginIn, RecoverIn
from ..security import (client_ip, constant_time_equal, create_token, hash_password, limiter,
                        validate_password_strength, verify_password)
from ..services.common import log_activity

router = APIRouter(prefix="/api/auth", tags=["auth"])
_DUMMY = hash_password("dummy-password-for-timing")


@router.post("/login")
def login(body: LoginIn, request: Request, db: Session = Depends(get_db)):
    s = get_settings()
    ip = client_ip(request)
    limiter.check(f"login:{ip}", s.rate_limit_login, s.rate_limit_login_window)
    user = db.scalar(select(AdminUser).where(AdminUser.username == body.username))
    ok = verify_password(body.password, user.password_hash if user else _DUMMY)
    if not user or not ok or not user.is_active:
        log_activity(db, body.username[:64], "login_failed", "auth", None, None, ip)
        db.commit()  # keep the audit row even though we raise
        raise HTTPException(401, "Invalid username or password.")
    user.last_login_at = datetime.now(timezone.utc)
    token, ttl = create_token(user.id, user.token_version, body.remember)
    log_activity(db, user.username, "login", "auth", user.id, {"remember": body.remember}, ip)
    return {"access_token": token, "token_type": "bearer", "expires_in": ttl, "username": user.username}


@router.get("/me")
def me(user: AdminUser = Depends(current_admin)):
    return {"username": user.username, "last_login_at": user.last_login_at}


@router.post("/logout")
def logout(request: Request, user: AdminUser = Depends(current_admin), db: Session = Depends(get_db)):
    user.token_version += 1       # invalidates every token issued so far => real server-side logout
    log_activity(db, user.username, "logout", "auth", user.id, None, ip_of(request))
    return {"ok": True}


@router.post("/credentials")
def change_credentials(body: CredentialsIn, request: Request, user: AdminUser = Depends(current_admin),
                       db: Session = Depends(get_db)):
    if not verify_password(body.current_password, user.password_hash):
        raise HTTPException(403, "Current password is incorrect.")
    if not body.new_username and not body.new_password:
        raise HTTPException(422, "Provide a new username and/or a new password.")
    changed = []
    if body.new_username and body.new_username != user.username:
        if db.scalar(select(AdminUser.id).where(AdminUser.username == body.new_username)):
            raise HTTPException(409, "That username is already taken.")
        user.username = body.new_username
        changed.append("username")
    if body.new_password:
        validate_password_strength(body.new_password)
        user.password_hash = hash_password(body.new_password)
        changed.append("password")
    user.token_version += 1
    token, ttl = create_token(user.id, user.token_version, False)
    log_activity(db, user.username, "credentials_changed", "admin", user.id, {"changed": changed}, ip_of(request))
    return {"access_token": token, "token_type": "bearer", "expires_in": ttl, "username": user.username}


@router.post("/recover")
def recover(body: RecoverIn, request: Request, db: Session = Depends(get_db)):
    """Forgot-password: needs the ADMIN_RECOVERY_KEY secret that only the owners/host know."""
    s = get_settings()
    ip = client_ip(request)
    limiter.check(f"recover:{ip}", 5, 3600)
    if not s.admin_recovery_key or len(s.admin_recovery_key) < 16:
        raise HTTPException(503, "Recovery is not configured on this server (ADMIN_RECOVERY_KEY).")
    user = db.scalar(select(AdminUser).where(AdminUser.username == body.username))
    if not user or not constant_time_equal(body.recovery_key, s.admin_recovery_key):
        log_activity(db, body.username[:64], "recovery_failed", "auth", None, None, ip)
        db.commit()
        raise HTTPException(403, "Recovery details are not valid.")
    validate_password_strength(body.new_password)
    user.password_hash = hash_password(body.new_password)
    user.token_version += 1
    log_activity(db, user.username, "password_recovered", "admin", user.id, None, ip)
    return {"ok": True}
