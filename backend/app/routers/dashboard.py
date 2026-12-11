from collections import OrderedDict
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..db import get_db
from ..deps import current_admin
from ..models import Customer, Inquiry, Order, Payment, Product
from ..services import finance
from ..services.common import financial_year, get_settings_map, stock_level
from ..services.orders import ACTIVE_STATUSES

router = APIRouter(prefix="/api/admin", tags=["dashboard"], dependencies=[Depends(current_admin)])
PK = ZoneInfo("Asia/Karachi")


def _month_key(dt: datetime) -> str:
    return dt.astimezone(PK).strftime("%Y-%m")


def _last_months(n=12):
    now = datetime.now(PK)
    y, m = now.year, now.month
    keys = []
    for _ in range(n):
        keys.append(f"{y:04d}-{m:02d}")
        m -= 1
        if m == 0:
            y, m = y - 1, 12
    return list(reversed(keys))


@router.get("/dashboard")
def dashboard(db: Session = Depends(get_db)):
    cfg = get_settings_map(db)
    products = db.scalars(select(Product).where(Product.is_active.is_(True)).order_by(Product.category, Product.sort_order)).all()
    slabs = [p for p in products if p.category == "slab"]
    girders = [p for p in products if p.category == "girder"]
    counts = dict(db.execute(select(Order.status, func.count()).group_by(Order.status)).all())
    low = sum(1 for p in products if stock_level(p, cfg) != "healthy")
    months = _last_months(12)
    trend = OrderedDict((m, {"month": m, "orders": 0, "delivered": 0, "sales": 0.0, "payments": 0.0}) for m in months)
    since = datetime.now(timezone.utc) - timedelta(days=400)
    for created, status, total in db.execute(select(Order.created_at, Order.status, Order.total_amount).where(Order.created_at >= since)):
        k = _month_key(created)
        if k in trend:
            trend[k]["orders"] += 1
            if status == "Delivered":
                trend[k]["delivered"] += 1
            if status not in finance.BILLABLE_EXCLUDED and total is not None:
                trend[k]["sales"] += float(total)
    for paid_at, amount in db.execute(select(Payment.created_at, Payment.amount).where(Payment.voided_at.is_(None), Payment.created_at >= since)):
        k = _month_key(paid_at)
        if k in trend:
            trend[k]["payments"] += float(amount)
    for v in trend.values():
        v["sales"], v["payments"] = round(v["sales"], 2), round(v["payments"], 2)
    dist = lambda ps: [{"size": p.size_label, "physical": p.physical_qty, "reserved": p.reserved_qty,
                        "available": p.available_qty, "level": stock_level(p, cfg)} for p in ps]
    return {
        "cards": {
            "slabs_in_stock": sum(p.physical_qty for p in slabs), "girders_in_stock": sum(p.physical_qty for p in girders),
            "active_orders": sum(counts.get(s, 0) for s in ACTIVE_STATUSES), "pending_orders": counts.get("Pending", 0),
            "completed_orders": counts.get("Delivered", 0),
            "total_customers": db.scalar(select(func.count()).select_from(Customer).where(Customer.archived_at.is_(None))),
            "low_stock_alerts": low, "outstanding_balance": finance.outstanding_total(db),
        },
        "notifications": {
            "new_orders": db.scalar(select(func.count()).select_from(Order).where(Order.seen_by_admin.is_(False))),
            "unread_inquiries": db.scalar(select(func.count()).select_from(Inquiry).where(Inquiry.is_read.is_(False))),
        },
        "slab_distribution": dist(slabs), "girder_distribution": dist(girders),
        "trends": list(trend.values()), "currency": cfg["currency"],
        "current_financial_year": financial_year(datetime.now(PK), int(cfg["fy_start_month"])),
    }


@router.get("/financial-years")
def financial_years(db: Session = Depends(get_db)):
    cfg = get_settings_map(db)
    sm = int(cfg["fy_start_month"])
    dates = [db.scalar(select(func.min(Order.created_at))), db.scalar(select(func.min(Payment.paid_on)))]
    dates = [d for d in dates if d]
    now = datetime.now(PK)
    cur = financial_year(now, sm)
    first = min([financial_year(d, sm) for d in dates] + [cur])
    out, y = [], int(first.split("-")[0])
    while y <= int(cur.split("-")[0]):
        out.append(f"{y}-{y + 1}")
        y += 1
    return {"current": cur, "years": list(reversed(out))}
