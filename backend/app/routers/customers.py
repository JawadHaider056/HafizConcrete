from fastapi import APIRouter, Depends, HTTPException, Query, Request
from sqlalchemy import or_, select
from sqlalchemy.orm import Session, joinedload

from ..db import get_db
from ..deps import current_admin, ip_of
from ..models import AdminUser, Customer, Order, Payment
from ..schemas import CustomerUpdateIn
from ..serializers import order_out, payment_out
from ..services import finance
from ..services.common import log_activity

router = APIRouter(prefix="/api/admin/customers", tags=["customers"], dependencies=[Depends(current_admin)])


def customer_row(c: Customer, totals: dict) -> dict:
    t = totals.get(c.id) or finance.blank()
    return {"id": c.id, "name": c.name, "phone": c.phone, "whatsapp": c.whatsapp, "address": c.address,
            "notes": c.notes, "created_at": c.created_at, "total_orders": t["total_orders"],
            "total_purchases": t["payable"], "received": t["received"], "balance": t["balance"]}


@router.get("")
def list_customers(search: str | None = None, only_due: bool = False, page: int = Query(1, ge=1),
                   page_size: int = Query(25, ge=1, le=200), db: Session = Depends(get_db)):
    q = select(Customer).where(Customer.archived_at.is_(None))
    if search:
        like = f"%{search}%"
        q = q.where(or_(Customer.name.ilike(like), Customer.phone.ilike(like)))
    rows = db.scalars(q.order_by(Customer.name)).all()
    totals = finance.customer_totals(db)
    items = [customer_row(c, totals) for c in rows]
    if only_due:
        items = [i for i in items if i["balance"] > 0]
    total = len(items)
    start = (page - 1) * page_size
    return {"total": total, "page": page, "page_size": page_size, "items": items[start:start + page_size]}


@router.get("/{customer_id}")
def get_customer(customer_id: int, db: Session = Depends(get_db)):
    c = db.get(Customer, customer_id)
    if not c:
        raise HTTPException(404, "Customer not found.")
    totals = finance.customer_totals(db, [c.id])
    orders = db.scalars(select(Order).where(Order.customer_id == c.id).options(
        joinedload(Order.customer), joinedload(Order.product), joinedload(Order.payments)
    ).order_by(Order.id.desc())).unique().all()
    pays = db.scalars(select(Payment).where(Payment.customer_id == c.id).options(
        joinedload(Payment.customer), joinedload(Payment.order)).order_by(Payment.id.desc())).unique().all()
    return {**customer_row(c, totals), "orders": [order_out(o) for o in orders],
            "payments": [payment_out(p) for p in pays]}


@router.patch("/{customer_id}")
def update_customer(customer_id: int, body: CustomerUpdateIn, request: Request,
                    admin: AdminUser = Depends(current_admin), db: Session = Depends(get_db)):
    c = db.get(Customer, customer_id)
    if not c:
        raise HTTPException(404, "Customer not found.")
    for k, v in body.model_dump(exclude_unset=True).items():
        setattr(c, k, v)
    log_activity(db, admin.username, "customer_update", "customer", c.id, body.model_dump(exclude_unset=True), ip_of(request))
    return customer_row(c, finance.customer_totals(db, [c.id]))
