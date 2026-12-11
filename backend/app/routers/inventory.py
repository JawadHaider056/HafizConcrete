from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from sqlalchemy import exists, func, or_, select
from sqlalchemy.orm import Session, joinedload

from ..db import get_db
from ..deps import current_admin, ip_of
from ..models import AdminUser, Order, Product, StockTransaction
from ..schemas import ProductUpdateIn, StockChangeIn, StockRemoveIn
from ..serializers import order_out, product_admin, txn_out
from ..services import inventory
from ..services.common import get_settings_map, log_activity

router = APIRouter(prefix="/api/admin", tags=["inventory"], dependencies=[Depends(current_admin)])


def _cat(category: str):
    if category not in ("slab", "girder"):
        raise HTTPException(404, "Unknown category.")
    return category


@router.get("/stock/{category}")
def stock(category: str, search: str | None = None, level: str | None = None, db: Session = Depends(get_db)):
    cfg = get_settings_map(db)
    q = select(Product).where(Product.category == _cat(category), Product.is_active.is_(True))
    if search:
        q = q.where(Product.size_label.ilike(f"%{search}%"))
    rows = [product_admin(p, cfg) for p in db.scalars(q.order_by(Product.sort_order))]
    if level in ("healthy", "low", "critical"):
        rows = [r for r in rows if r["level"] == level]
    totals = {"physical": sum(r["physical"] for r in rows), "reserved": sum(r["reserved"] for r in rows),
              "available": sum(r["available"] for r in rows)}
    return {"items": rows, "totals": totals}


@router.post("/stock/add")
def add(body: StockChangeIn, request: Request, admin: AdminUser = Depends(current_admin), db: Session = Depends(get_db)):
    p, t = inventory.add_stock(db, body.product_id, body.quantity, admin.username, body.notes)
    log_activity(db, admin.username, "stock_add", "product", p.id,
                 {"size": p.size_label, "category": p.category, "qty": body.quantity, "txn": t.txn_code}, ip_of(request))
    return {"transaction": t.txn_code, "product": product_admin(p, get_settings_map(db))}


@router.post("/stock/remove")
def remove(body: StockRemoveIn, request: Request, admin: AdminUser = Depends(current_admin), db: Session = Depends(get_db)):
    p, t = inventory.remove_stock(db, body.product_id, body.quantity, admin.username,
                                  body.reason + (f" | {body.notes}" if body.notes else ""))
    log_activity(db, admin.username, "stock_remove", "product", p.id,
                 {"size": p.size_label, "category": p.category, "qty": body.quantity, "reason": body.reason,
                  "txn": t.txn_code}, ip_of(request))
    return {"transaction": t.txn_code, "product": product_admin(p, get_settings_map(db))}


@router.patch("/products/{product_id}")
def update_product(product_id: int, body: ProductUpdateIn, request: Request,
                   admin: AdminUser = Depends(current_admin), db: Session = Depends(get_db)):
    """Configure price and low-stock thresholds (sizes themselves are fixed business data)."""
    p = db.get(Product, product_id)
    if not p:
        raise HTTPException(404, "Product not found.")
    changes = {}
    if body.clear_price:
        p.unit_price = None; changes["unit_price"] = None
    elif body.unit_price is not None:
        p.unit_price = body.unit_price; changes["unit_price"] = body.unit_price
    if body.low_threshold is not None:
        p.low_threshold = body.low_threshold; changes["low_threshold"] = body.low_threshold
    if body.critical_threshold is not None:
        p.critical_threshold = body.critical_threshold; changes["critical_threshold"] = body.critical_threshold
    log_activity(db, admin.username, "product_update", "product", p.id, {"size": p.size_label, **changes}, ip_of(request))
    return product_admin(p, get_settings_map(db))


@router.get("/stock-history")
def history(category: str | None = None, product_id: int | None = None, txn_type: str | None = None,
            date_from: datetime | None = None, date_to: datetime | None = None,
            page: int = Query(1, ge=1), page_size: int = Query(25, ge=1, le=200), db: Session = Depends(get_db)):
    q = select(StockTransaction).options(joinedload(StockTransaction.product)).join(Product)
    if category:
        q = q.where(Product.category == _cat(category))
    if product_id:
        q = q.where(StockTransaction.product_id == product_id)
    if txn_type:
        q = q.where(StockTransaction.txn_type == txn_type.upper())
    if date_from:
        q = q.where(StockTransaction.created_at >= date_from)
    if date_to:
        q = q.where(StockTransaction.created_at <= date_to)
    total = db.scalar(select(func.count()).select_from(q.subquery()))
    rows = db.scalars(q.order_by(StockTransaction.id.desc()).offset((page - 1) * page_size).limit(page_size)).unique().all()
    return {"total": total, "page": page, "page_size": page_size, "items": [txn_out(t) for t in rows]}
