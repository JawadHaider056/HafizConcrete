from datetime import date, datetime, time, timedelta, timezone
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import Response
from sqlalchemy import exists, func, or_, select
from sqlalchemy.orm import Session, joinedload

from ..db import get_db
from ..deps import current_admin
from ..models import Customer, Order, OrderItem, Payment, Product, StockTransaction
from ..services import finance
from ..services.common import fy_bounds, get_settings_map, stock_level
from ..services.documents import table_pdf, to_csv, to_xlsx

router = APIRouter(prefix="/api/admin/reports", tags=["reports"], dependencies=[Depends(current_admin)])
PK = ZoneInfo("Asia/Karachi")
REPORTS = ["daily-inventory", "monthly-inventory", "slab-stock", "girder-stock", "orders", "customers", "payments", "outstanding"]


def _utc(d: date) -> datetime:
    return datetime.combine(d, time.min, tzinfo=PK).astimezone(timezone.utc)


def _inventory_period(db, start: date, end: date, category: str | None):
    """Opening / movements / closing computed from the immutable ledger, for any past period."""
    s, e = _utc(start), _utc(end)
    q = select(Product).where(Product.is_active.is_(True)).order_by(Product.category, Product.sort_order)
    if category:
        q = q.where(Product.category == category)
    prods = db.scalars(q).all()
    def agg(where):
        return {r[0]: r[1:] for r in db.execute(
            select(StockTransaction.product_id, func.coalesce(func.sum(StockTransaction.physical_delta), 0),
                   func.coalesce(func.sum(StockTransaction.reserved_delta), 0)).where(where).group_by(StockTransaction.product_id))}
    opening = agg(StockTransaction.created_at < s)
    closing = agg(StockTransaction.created_at < e)
    def mv(types):
        return {r[0]: r[1] for r in db.execute(select(StockTransaction.product_id, func.sum(StockTransaction.physical_delta)).where(
            StockTransaction.created_at >= s, StockTransaction.created_at < e, StockTransaction.txn_type.in_(types)).group_by(StockTransaction.product_id))}
    added, removed, delivered = mv(["ADD", "OPENING"]), mv(["REMOVE"]), mv(["DELIVER"])
    rows = []
    for p in prods:
        op = opening.get(p.id, (0, 0))[0]
        cl, res = closing.get(p.id, (0, 0))
        rows.append([p.category.title(), p.size_label, op, added.get(p.id, 0), abs(removed.get(p.id, 0)),
                     abs(delivered.get(p.id, 0)), cl, res, cl - res])
    cols = ["Category", "Size", "Opening stock", "Added", "Removed", "Delivered", "Closing stock", "Reserved", "Available"]
    return cols, rows


@router.get("")
def list_reports():
    return REPORTS


@router.get("/{name}")
def report(name: str, fmt: str = "json", fy: str | None = None, day: date | None = None, month: str | None = None,
           category: str | None = None, status: str | None = None, db: Session = Depends(get_db)):
    if name not in REPORTS:
        raise HTTPException(404, "Unknown report.")
    cfg = get_settings_map(db)
    sm = int(cfg["fy_start_month"])
    scope = f"Financial year {fy}" if fy else "Lifetime (all years)"
    if name == "daily-inventory":
        day = day or datetime.now(PK).date()
        cols, rows = _inventory_period(db, day, day + timedelta(days=1), category)
        title, scope = "Daily Inventory Report", day.isoformat()
    elif name == "monthly-inventory":
        m = month or datetime.now(PK).strftime("%Y-%m")
        try:
            y, mo = int(m[:4]), int(m[5:7]); start = date(y, mo, 1)
        except Exception:
            raise HTTPException(422, "month must be YYYY-MM")
        end = date(y + (mo == 12), (mo % 12) + 1, 1)
        cols, rows = _inventory_period(db, start, end, category)
        title, scope = "Monthly Inventory Report", m
    elif name in ("slab-stock", "girder-stock"):
        cat = name.split("-")[0]
        ps = db.scalars(select(Product).where(Product.category == cat, Product.is_active.is_(True)).order_by(Product.sort_order)).all()
        cols = ["Size", "Group", "Physical stock", "Reserved", "Available", "Status", "Unit price"]
        rows = [[p.size_label, p.group_label or "", p.physical_qty, p.reserved_qty, p.available_qty, stock_level(p, cfg).title(),
                 float(p.unit_price) if p.unit_price is not None else None] for p in ps]
        rows.append(["TOTAL", "", sum(r[2] for r in rows), sum(r[3] for r in rows), sum(r[4] for r in rows), "", ""])
        title, scope = f"{cat.title()} Stock Report", f"As of {datetime.now(PK):%Y-%m-%d %H:%M}"
    elif name == "orders":
        q = (select(Order)
             .outerjoin(Product, Order.product_id == Product.id)
             .options(joinedload(Order.customer), joinedload(Order.product), joinedload(Order.payments))
             .order_by(Order.id))
        if fy: q = q.where(Order.financial_year == fy)
        if status: q = q.where(Order.status == status)
        if category:
            q = q.where(or_(Product.category == category,
                            exists().where(OrderItem.order_id == Order.id, OrderItem.category == category)))
        os_ = db.scalars(q).unique().all()
        cols = ["Order ref", "Date", "Customer", "Phone", "Category", "Size", "Qty", "Status", "Total", "Received", "Balance"]
        rows = []
        for o in os_:
            paid = sum(float(p.amount) for p in o.payments if p.voided_at is None)
            its = list(o.items or [])
            cat_txt = ", ".join(sorted({i.category.title() for i in its})) if its else (o.product.category.title() if o.product else "")
            size_txt = "; ".join(f"{i.size_label} x {i.quantity}" for i in its) if its else (o.product.size_label if o.product else "")
            rows.append([o.ref, o.created_at.astimezone(PK).strftime("%Y-%m-%d"), o.customer.name, o.customer.phone,
                         cat_txt, size_txt, o.quantity, o.status,
                         float(o.total_amount) if o.total_amount is not None else None, paid,
                         (float(o.total_amount or 0) - paid) if o.status != "Cancelled" else 0])
        title = "Order Report"
    elif name in ("customers", "outstanding"):
        totals = finance.customer_totals(db, fy=fy)
        cs = db.scalars(select(Customer).order_by(Customer.name)).all()
        cols = ["Customer", "Phone", "Orders", "Total purchases", "Received", "Outstanding balance"]
        rows = []
        for c in cs:
            t = totals.get(c.id) or finance.blank()
            if name == "outstanding" and t["balance"] <= 0:
                continue
            rows.append([c.name, c.phone, t["total_orders"], t["payable"], t["received"], t["balance"]])
        title = "Customer Report" if name == "customers" else "Outstanding Balance Report"
        if name == "outstanding":
            rows.sort(key=lambda r: -r[5]); rows.append(["TOTAL", "", "", sum(r[3] for r in rows), sum(r[4] for r in rows), sum(r[5] for r in rows)])
    else:  # payments
        q = select(Payment).options(joinedload(Payment.customer), joinedload(Payment.order)).order_by(Payment.id)
        if fy: q = q.where(Payment.financial_year == fy)
        ps = db.scalars(q).unique().all()
        cols = ["Receipt", "Date", "Customer", "Order", "Method", "Amount", "Status", "Notes"]
        rows = [[p.receipt_no, p.paid_on.isoformat(), p.customer.name, p.order.ref if p.order else "", p.method,
                 float(p.amount), "VOID" if p.voided_at else "OK", p.notes or ""] for p in ps]
        rows.append(["TOTAL (valid)", "", "", "", "", sum(float(p.amount) for p in ps if not p.voided_at), "", ""])
        title = "Payment Report"
    fname = f"{name}-{(fy or 'lifetime')}"
    sub = f"{scope} | Currency: {cfg['currency']}"
    if fmt == "csv":
        return Response(to_csv(cols, rows), media_type="text/csv; charset=utf-8", headers={"Content-Disposition": f'attachment; filename="{fname}.csv"'})
    if fmt == "xlsx":
        return Response(to_xlsx(title, cols, rows), media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                        headers={"Content-Disposition": f'attachment; filename="{fname}.xlsx"'})
    if fmt == "pdf":
        return Response(table_pdf(title, cols, rows, sub), media_type="application/pdf", headers={"Content-Disposition": f'attachment; filename="{fname}.pdf"'})
    return {"title": title, "subtitle": sub, "columns": cols, "rows": rows}