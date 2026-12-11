"""Public (no login) endpoints. They expose NO stock quantities, prices, customers or admin data."""
from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..config import get_settings
from ..db import get_db
from ..models import Inquiry, Order, Product
from ..schemas import InquiryIn, PublicOrderIn, TrackIn
from ..security import client_ip, limiter
from ..serializers import product_public
from ..services import orders as order_service
from ..services.common import PUBLIC_SETTING_KEYS, get_settings_map

router = APIRouter(prefix="/api/public", tags=["public"])


def _public_order_summary(o: Order) -> dict:
    items_out = [
        {
            "category": it.category,
            "product_id": it.product_id,
            "size": it.size_label,
            "quantity": it.quantity,
        }
        for it in (getattr(o, "items", None) or [])
    ]
    if not items_out and o.product:
        items_out = [
            {
                "category": o.product.category,
                "product_id": o.product_id,
                "size": o.product.size_label,
                "quantity": o.quantity,
            }
        ]
    first = items_out[0] if items_out else {"category": "slab", "size": ""}
    return {
        "ref": o.ref,
        "status": o.status,
        "category": first["category"],
        "size": first["size"],
        "quantity": o.quantity,
        "items": items_out,
        "created_at": o.created_at,
    }


@router.get("/products")
def products(category: str | None = None, db: Session = Depends(get_db)):
    q = select(Product).where(Product.is_active.is_(True))
    if category in ("slab", "girder"):
        q = q.where(Product.category == category)
    rows = db.scalars(q.order_by(Product.category, Product.sort_order)).all()
    return [product_public(p) for p in rows]


@router.get("/site-info")
def site_info(db: Session = Depends(get_db)):
    cfg = get_settings_map(db)
    out = {k: cfg.get(k, "") for k in PUBLIC_SETTING_KEYS}
    out["factory_name"] = "HAFIZ CONCRETE"
    return out


@router.post("/orders", status_code=201)
def submit_order(body: PublicOrderIn, request: Request, db: Session = Depends(get_db)):
    s = get_settings()
    limiter.check(f"order:{client_ip(request)}", s.rate_limit_public, s.rate_limit_public_window)
    if body.website:  # honeypot filled in => bot. Pretend success, store nothing.
        return {"ref": "HC-0000-XXXXXX", "status": "Pending", "items": []}
    order = order_service.create_order(
        db,
        name=body.customer_name,
        phone=body.phone,
        whatsapp=body.whatsapp,
        product_id=body.product_id,
        quantity=body.quantity,
        size=body.size,
        items=[it.model_dump() for it in body.items],
        address=body.delivery_address,
        notes=body.notes,
        source="public",
        category=body.category,
    )
    return _public_order_summary(order)


@router.post("/orders/track")
def track_order(body: TrackIn, request: Request, db: Session = Depends(get_db)):
    """Customer can check THEIR order's status; needs both the reference and the phone number used."""
    s = get_settings()
    limiter.check(f"track:{client_ip(request)}", s.rate_limit_public * 3, s.rate_limit_public_window)
    o = db.scalar(select(Order).where(Order.ref == body.ref.upper()))
    if not o or o.customer.phone != body.phone:
        raise HTTPException(404, "No order found with those details.")
    return _public_order_summary(o)


@router.post("/inquiries", status_code=201)
def submit_inquiry(body: InquiryIn, request: Request, db: Session = Depends(get_db)):
    s = get_settings()
    limiter.check(f"inq:{client_ip(request)}", s.rate_limit_public, s.rate_limit_public_window)
    if not body.website:
        db.add(Inquiry(name=body.name, phone=body.phone, email=body.email, message=body.message))
    return {"ok": True}