import json
from datetime import date, datetime

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..models import ActivityLog, Setting

DEFAULT_SETTINGS = {
    "factory_phone": "",
    "factory_address": "",
    "whatsapp_number": "",
    "contact_email": "",
    "maps_embed_url": "",
    "low_stock_default": "10",
    "critical_stock_default": "3",
    "currency": "PKR",
    "fy_start_month": "7",   # Pakistan financial year: July -> June
}
PUBLIC_SETTING_KEYS = ["factory_phone", "factory_address", "whatsapp_number", "contact_email", "maps_embed_url"]


def get_settings_map(db: Session) -> dict:
    rows = {s.key: s.value for s in db.scalars(select(Setting))}
    return {**DEFAULT_SETTINGS, **rows}


def set_setting(db: Session, key: str, value: str) -> None:
    row = db.get(Setting, key)
    if row:
        row.value = value
    else:
        db.add(Setting(key=key, value=value))


def financial_year(d: date | datetime, start_month: int = 7) -> str:
    """Return e.g. '2026-2027' for the financial year containing date d."""
    if isinstance(d, datetime):
        d = d.date()
    start_year = d.year if d.month >= start_month else d.year - 1
    if start_month == 1:
        return f"{d.year}-{d.year}"
    return f"{start_year}-{start_year + 1}"


def fy_bounds(fy: str, start_month: int = 7) -> tuple[date, date]:
    a, b = fy.split("-")
    start = date(int(a), start_month, 1)
    end_year = int(b)
    end = date(end_year + 1, 1, 1) if start_month == 1 else date(end_year, start_month, 1)
    return start, end  # [start, end)


def log_activity(db: Session, admin: str, action: str, entity: str | None = None,
                 entity_id=None, details: dict | None = None, ip: str | None = None) -> None:
    db.add(ActivityLog(
        admin_username=admin, action=action, entity=entity,
        entity_id=str(entity_id) if entity_id is not None else None,
        details=json.dumps(details, default=str, ensure_ascii=False) if details else None, ip=ip,
    ))


def thresholds(product, settings_map: dict) -> tuple[int, int]:
    low = product.low_threshold if product.low_threshold is not None else int(settings_map["low_stock_default"])
    crit = product.critical_threshold if product.critical_threshold is not None else int(settings_map["critical_stock_default"])
    return low, crit


def stock_level(product, settings_map: dict) -> str:
    """healthy | low | critical – based on AVAILABLE balance."""
    low, crit = thresholds(product, settings_map)
    avail = product.available_qty
    if avail <= crit:
        return "critical"
    if avail <= low:
        return "low"
    return "healthy"
