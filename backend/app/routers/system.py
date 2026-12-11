"""Settings, activity history, inquiries, order invoices and full-data export."""
import json
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from fastapi.responses import Response
from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from ..db import get_db
from ..deps import current_admin, ip_of
from ..models import (ActivityLog, AdminUser, Customer, Inquiry, Order, OrderEvent, Payment, Product, Setting,
                      StockTransaction)
from ..schemas import SettingsIn
from ..services.common import get_settings_map, log_activity, set_setting
from ..services.documents import invoice_pdf, workbook_multi

router = APIRouter(prefix="/api/admin", tags=["system"], dependencies=[Depends(current_admin)])


@router.get("/settings")
def read_settings(db: Session = Depends(get_db)):
    return get_settings_map(db)


@router.put("/settings")
def update_settings(body: SettingsIn, request: Request, admin: AdminUser = Depends(current_admin), db: Session = Depends(get_db)):
    data = body.model_dump(exclude_unset=True)
    for k, v in data.items():
        set_setting(db, k, "" if v is None else str(v))
    log_activity(db, admin.username, "settings_update", "settings", None, data, ip_of(request))
    db.flush()
    return get_settings_map(db)


@router.get("/activity")
def activity(search: str | None = None, action: str | None = None, page: int = Query(1, ge=1),
             page_size: int = Query(30, ge=1, le=200), db: Session = Depends(get_db)):
    q = select(ActivityLog)
    if action: q = q.where(ActivityLog.action == action)
    if search:
        like = f"%{search}%"
        q = q.where(ActivityLog.details.ilike(like) | ActivityLog.admin_username.ilike(like) | ActivityLog.entity_id.ilike(like))
    total = db.scalar(select(func.count()).select_from(q.subquery()))
    rows = db.scalars(q.order_by(ActivityLog.id.desc()).offset((page - 1) * page_size).limit(page_size)).all()
    return {"total": total, "page": page, "page_size": page_size, "items": [
        {"id": r.id, "admin": r.admin_username, "action": r.action, "entity": r.entity, "entity_id": r.entity_id,
         "details": json.loads(r.details) if r.details else None, "ip": r.ip, "at": r.created_at} for r in rows]}


@router.get("/inquiries")
def inquiries(db: Session = Depends(get_db)):
    rows = db.scalars(select(Inquiry).order_by(Inquiry.id.desc()).limit(200)).all()
    return [{"id": i.id, "name": i.name, "phone": i.phone, "email": i.email, "message": i.message, "is_read": i.is_read,
             "created_at": i.created_at} for i in rows]


@router.post("/inquiries/{inquiry_id}/read")
def mark_read(inquiry_id: int, db: Session = Depends(get_db)):
    i = db.get(Inquiry, inquiry_id)
    if not i:
        raise HTTPException(404, "Inquiry not found.")
    i.is_read = True
    return {"ok": True}


@router.get("/orders/{order_id}/invoice.pdf")
def invoice(order_id: int, db: Session = Depends(get_db)):
    o = db.scalar(select(Order).where(Order.id == order_id).options(joinedload(Order.customer), joinedload(Order.product), joinedload(Order.payments)))
    if not o:
        raise HTTPException(404, "Order not found.")
    return Response(invoice_pdf(o, get_settings_map(db)), media_type="application/pdf",
                    headers={"Content-Disposition": f'inline; filename="{o.ref}.pdf"'})


def _dump(db):
    def rows(model, cols):
        return [[getattr(r, c) for c in cols] for r in db.scalars(select(model).order_by(model.id))]
    spec = {
        "products": (Product, ["id", "category", "size_label", "group_label", "physical_qty", "reserved_qty", "unit_price", "low_threshold", "critical_threshold", "is_active", "updated_at"]),
        "stock_transactions": (StockTransaction, ["id", "product_id", "txn_type", "physical_delta", "reserved_delta", "physical_after", "reserved_after", "order_id", "admin_username", "notes", "created_at"]),
        "customers": (Customer, ["id", "name", "phone", "whatsapp", "address", "notes", "created_at", "archived_at"]),
        "orders": (Order, ["id", "ref", "customer_id", "product_id", "quantity", "status", "delivery_address", "notes", "admin_remarks", "cancel_reason", "unit_price", "total_amount", "stock_reserved", "stock_deducted", "source", "financial_year", "created_at", "confirmed_at", "delivered_at"]),
        "order_events": (OrderEvent, ["id", "order_id", "from_status", "to_status", "remark", "admin_username", "created_at"]),
        "payments": (Payment, ["id", "customer_id", "order_id", "amount", "method", "paid_on", "notes", "financial_year", "admin_username", "created_at", "voided_at", "void_reason"]),
        "inquiries": (Inquiry, ["id", "name", "phone", "email", "message", "is_read", "created_at"]),
        "activity_logs": (ActivityLog, ["id", "admin_username", "action", "entity", "entity_id", "details", "ip", "created_at"]),
    }
    return {k: (cols, rows(m, cols)) for k, (m, cols) in spec.items()}


@router.get("/export/full.xlsx")
def export_xlsx(request: Request, admin: AdminUser = Depends(current_admin), db: Session = Depends(get_db)):
    log_activity(db, admin.username, "export_full_xlsx", "export", None, None, ip_of(request))
    return Response(workbook_multi(_dump(db)), media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                    headers={"Content-Disposition": f'attachment; filename="hafiz-concrete-full-{datetime.now():%Y%m%d}.xlsx"'})


@router.get("/export/full.json")
def export_json(request: Request, admin: AdminUser = Depends(current_admin), db: Session = Depends(get_db)):
    log_activity(db, admin.username, "export_full_json", "export", None, None, ip_of(request))
    data = {k: {"columns": c, "rows": r} for k, (c, r) in _dump(db).items()}
    return Response(json.dumps(data, default=str, ensure_ascii=False, indent=1), media_type="application/json",
                    headers={"Content-Disposition": f'attachment; filename="hafiz-concrete-full-{datetime.now():%Y%m%d}.json"'})
