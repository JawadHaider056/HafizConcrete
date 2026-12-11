from datetime import date, datetime, time, timedelta

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from fastapi.responses import Response
from sqlalchemy import exists, func, or_, select
from sqlalchemy.orm import Session, joinedload

from ..db import get_db
from ..deps import current_admin, ip_of
from ..models import AdminUser, Customer, Order, OrderItem, Product
from ..schemas import AdminOrderIn, OrderEditIn, StatusChangeIn
from ..serializers import order_out
from ..services import orders as svc
from ..services.common import get_settings_map, log_activity

router = APIRouter(prefix="/api/admin/orders", tags=["orders"], dependencies=[Depends(current_admin)])


def _load(db: Session, order_id: int) -> Order:
    o = db.scalar(select(Order).where(Order.id == order_id).options(
        joinedload(Order.customer), joinedload(Order.product), joinedload(Order.events), joinedload(Order.payments)))
    if not o:
        raise HTTPException(404, "Order not found.")
    return o


def order_query(category=None, status=None, search=None, customer_id=None, product_id=None,
                date_from: date | None = None, date_to: date | None = None, fy: str | None = None):
    q = (select(Order)
         .join(Customer, Order.customer_id == Customer.id)
         .outerjoin(Product, Order.product_id == Product.id)
         .options(joinedload(Order.customer), joinedload(Order.product), joinedload(Order.payments)))
    if category:
        q = q.where(or_(
            Product.category == category,
            exists().where(OrderItem.order_id == Order.id, OrderItem.category == category),
        ))
    if status: q = q.where(Order.status == status)
    if customer_id: q = q.where(Order.customer_id == customer_id)
    if product_id: q = q.where(Order.product_id == product_id)
    if fy: q = q.where(Order.financial_year == fy)
    if date_from: q = q.where(Order.created_at >= datetime.combine(date_from, time.min))
    if date_to: q = q.where(Order.created_at < datetime.combine(date_to + timedelta(days=1), time.min))
    if search:
        like = f"%{search}%"
        q = q.where(or_(Order.ref.ilike(like), Customer.name.ilike(like), Customer.phone.ilike(like)))
    return q


@router.get("")
def list_orders(category: str | None = None, status: str | None = None, search: str | None = None,
                customer_id: int | None = None, product_id: int | None = None, date_from: date | None = None,
                date_to: date | None = None, fy: str | None = None, page: int = Query(1, ge=1),
                page_size: int = Query(25, ge=1, le=200), db: Session = Depends(get_db)):
    q = order_query(category, status, search, customer_id, product_id, date_from, date_to, fy)
    total = db.scalar(select(func.count()).select_from(q.with_only_columns(Order.id).order_by(None).subquery()))
    rows = db.scalars(q.order_by(Order.id.desc()).offset((page - 1) * page_size).limit(page_size)).unique().all()
    return {"total": total, "page": page, "page_size": page_size, "items": [order_out(o) for o in rows]}


@router.get("/{order_id}")
def get_order(order_id: int, db: Session = Depends(get_db)):
    o = _load(db, order_id)
    if not o.seen_by_admin:
        o.seen_by_admin = True
    return order_out(o, detail=True)


@router.post("", status_code=201)
def create_admin_order(body: AdminOrderIn, request: Request, admin: AdminUser = Depends(current_admin),
                       db: Session = Depends(get_db)):
    """Record an order received by phone / in person."""
    o = svc.create_order(db, name=body.customer_name, phone=body.phone, whatsapp=body.whatsapp,
                         product_id=body.product_id, quantity=body.quantity, address=body.delivery_address,
                         notes=body.notes, source="admin", admin=admin.username)
    if body.confirm_now:
        svc.change_status(db, o, "Confirmed", admin.username, "Confirmed on creation")
    log_activity(db, admin.username, "order_create", "order", o.id, {"ref": o.ref}, ip_of(request))
    return order_out(_load(db, o.id), detail=True)


@router.post("/{order_id}/status")
def set_status(order_id: int, body: StatusChangeIn, request: Request,
               admin: AdminUser = Depends(current_admin), db: Session = Depends(get_db)):
    o = _load(db, order_id)
    old = o.status
    svc.change_status(db, o, body.status, admin.username, body.remark, body.reason)
    log_activity(db, admin.username, "order_status", "order", o.id,
                 {"ref": o.ref, "from": old, "to": body.status, "remark": body.remark or body.reason}, ip_of(request))
    db.flush()
    db.expire_all()
    return order_out(_load(db, order_id), detail=True)


@router.patch("/{order_id}")
def edit_order(order_id: int, body: OrderEditIn, request: Request, admin: AdminUser = Depends(current_admin),
               db: Session = Depends(get_db)):
    o = _load(db, order_id)
    changes = {}
    if body.admin_remarks is not None:
        o.admin_remarks = body.admin_remarks; changes["admin_remarks"] = True
    if body.delivery_address is not None:
        o.delivery_address = body.delivery_address; changes["delivery_address"] = True
    if body.unit_price is not None:
        if o.status in ("Delivered", "Cancelled"):
            raise HTTPException(409, "Price of a closed order cannot be changed.")
        paid = sum(float(p.amount) for p in o.payments if p.voided_at is None)
        new_total = round(body.unit_price * o.quantity, 2)
        if new_total < paid:
            raise HTTPException(409, f"New total is below the {paid:.2f} already received on this order.")
        o.unit_price, o.total_amount = body.unit_price, new_total
        changes["unit_price"] = body.unit_price
    log_activity(db, admin.username, "order_edit", "order", o.id, {"ref": o.ref, **changes}, ip_of(request))
    db.flush()
    return order_out(o, detail=True)
