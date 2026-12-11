"""Idempotent start-up seeding. Never touches existing quantities, orders or payments."""
import logging

from sqlalchemy import select
from sqlalchemy.orm import Session

from .catalog import catalog_rows
from .config import get_settings
from .models import AdminUser, Product
from .security import hash_password, validate_password_strength
from .services.common import DEFAULT_SETTINGS, set_setting
from .models import Setting

log = logging.getLogger("hafiz")


def seed_catalog(db: Session) -> int:
    existing = {(p.category, p.size_label) for p in db.scalars(select(Product))}
    n = 0
    for cat, size, group, order in catalog_rows():
        if (cat, size) not in existing:
            db.add(Product(category=cat, size_label=size, group_label=group, sort_order=order))
            n += 1
    return n


def seed_settings(db: Session) -> None:
    have = {s.key for s in db.scalars(select(Setting))}
    for k, v in DEFAULT_SETTINGS.items():
        if k not in have:
            set_setting(db, k, v)


def seed_admin(db: Session) -> None:
    s = get_settings()
    if db.scalar(select(AdminUser.id).limit(1)):
        return
    if not s.initial_admin_password:
        log.warning("No admin exists and INITIAL_ADMIN_PASSWORD is not set - admin login is unavailable until it is configured.")
        return
    validate_password_strength(s.initial_admin_password)
    db.add(AdminUser(username=s.initial_admin_username, password_hash=hash_password(s.initial_admin_password)))
    log.info("Initial admin '%s' created from environment variables.", s.initial_admin_username)


def run(db: Session) -> None:
    seed_catalog(db)
    seed_settings(db)
    seed_admin(db)
    db.commit()
