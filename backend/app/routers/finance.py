from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from fastapi.responses import Response
from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from ..db import get_db
from ..deps import current_admin, ip_of
from ..models import AdminUser, Customer, Order, Payment, utcnow
from ..schemas import PaymentIn, VoidIn
from ..serializers import payment_out
from ..services import finance
from ..services.common import financial_year, get_settings_map, log_activity
from ..services.documents import receipt_pdf

router = APIRouter(prefix="/api/admin/finance", tags=["finance"], dependencies=[Depends(current_admin)])


@router.get("/summary")
def summary(fy: str | None = None, db: Session = Depends(get_db)):
    totals = finance.customer_totals(db, fy=fy)
    payable = sum(v["payable"] for v in totals.values())
    received = sum(v["received"] for v in totals.values())
    outstanding = sum(v["balance"] for v in totals.values() if v["balance"] > 0)
    return {"payable": round(payable, 2), "received": round(received, 2), "outstanding": round(outstanding, 2),
            "customers_with_dues": sum(1 for v in totals.values() if v["balance"] > 0)}


@router.get("/payments")
def payments(customer_id: int | None = None, order_id: int | None = None, fy: str | None = None,
             include_voided: bool = True, page: int = Query(1, ge=1), page_size: int = Query(25, ge=1, le=200),
             db: Session = Depends(get_db)):
    q = select(Payment).options(joinedload(Payment.customer), joinedload(Payment.order))
    if customer_id: q = q.where(Payment.customer_id == customer_id)
    if order_id: q = q.where(Payment.order_id == order_id)
    if fy: q = q.where(Payment.financial_year == fy)
    if not include_voided: q = q.where(Payment.voided_at.is_(None))
    total = db.scalar(select(func.count()).select_from(q.with_only_columns(Payment.id).order_by(None).subquery()))
    rows = db.scalars(q.order_by(Payment.id.desc()).offset((page - 1) * page_size).limit(page_size)).unique().all()
    return {"total": total, "page": page, "page_size": page_size, "items": [payment_out(p) for p in rows]}


@router.post("/payments", status_code=201)
def add_payment(body: PaymentIn, request: Request, admin: AdminUser = Depends(current_admin), db: Session = Depends(get_db)):
    cust = db.get(Customer, body.customer_id)
    if not cust:
        raise HTTPException(404, "Customer not found.")
    if body.order_id:
        o = db.scalar(select(Order).where(Order.id == body.order_id).with_for_update().options(joinedload(Order.payments)))
        if not o or o.customer_id != cust.id:
            raise HTTPException(422, "Order does not belong to this customer.")
        if o.status == "Cancelled":
            raise HTTPException(409, "Cannot record a payment against a cancelled order.")
        if o.total_amount is None:
            raise HTTPException(409, "Set a price on this order before recording payments against it.")
        paid = sum(float(p.amount) for p in o.payments if p.voided_at is None)
        remaining = round(float(o.total_amount) - paid, 2)
        if round(body.amount, 2) > remaining:
            raise HTTPException(409, f"Amount exceeds the order's remaining balance ({remaining:.2f}).")
    cfg = get_settings_map(db)
    paid_on = body.paid_on or date.today()
    p = Payment(customer_id=cust.id, order_id=body.order_id, amount=round(body.amount, 2), method=body.method,
                paid_on=paid_on, notes=body.notes, admin_username=admin.username,
                financial_year=financial_year(paid_on, int(cfg["fy_start_month"])))
    db.add(p)
    db.flush()
    log_activity(db, admin.username, "payment_add", "payment", p.id,
                 {"customer": cust.name, "amount": body.amount, "order_id": body.order_id}, ip_of(request))
    p = db.scalar(select(Payment).where(Payment.id == p.id).options(joinedload(Payment.customer), joinedload(Payment.order)))
    return payment_out(p)


@router.post("/payments/{payment_id}/void")
def void_payment(payment_id: int, body: VoidIn, request: Request, admin: AdminUser = Depends(current_admin),
                 db: Session = Depends(get_db)):
    """Payments are never deleted - a wrong entry is voided (kept in history, excluded from balances)."""
    p = db.scalar(select(Payment).where(Payment.id == payment_id).options(joinedload(Payment.customer), joinedload(Payment.order)))
    if not p:
        raise HTTPException(404, "Payment not found.")
    if p.voided_at:
        raise HTTPException(409, "Payment is already voided.")
    p.voided_at, p.void_reason = utcnow(), body.reason
    log_activity(db, admin.username, "payment_void", "payment", p.id, {"reason": body.reason, "amount": float(p.amount)}, ip_of(request))
    return payment_out(p)


@router.get("/payments/{payment_id}/receipt.pdf")
def receipt(payment_id: int, db: Session = Depends(get_db)):
    p = db.scalar(select(Payment).where(Payment.id == payment_id).options(joinedload(Payment.customer), joinedload(Payment.order)))
    if not p:
        raise HTTPException(404, "Payment not found.")
    totals = finance.customer_totals(db, [p.customer_id]).get(p.customer_id) or finance.blank()
    pdf = receipt_pdf(p, totals, get_settings_map(db))
    return Response(pdf, media_type="application/pdf", headers={"Content-Disposition": f'inline; filename="{p.receipt_no}.pdf"'})
