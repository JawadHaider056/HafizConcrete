"""Database integrity verification (used after restores, migrations and in the daily backup job)."""
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import Order, Payment, Product, StockTransaction


def check(db: Session) -> list[str]:
    """Return a list of problems (empty list == healthy)."""
    problems = []
    ledger = {r[0]: (r[1], r[2]) for r in db.execute(select(
        StockTransaction.product_id, func.coalesce(func.sum(StockTransaction.physical_delta), 0),
        func.coalesce(func.sum(StockTransaction.reserved_delta), 0)).group_by(StockTransaction.product_id))}
    reserved_by_orders = {r[0]: r[1] for r in db.execute(select(Order.product_id, func.sum(Order.quantity)).where(
        Order.stock_reserved.is_(True)).group_by(Order.product_id))}
    for p in db.scalars(select(Product)):
        phys, res = ledger.get(p.id, (0, 0))
        if p.physical_qty != phys:
            problems.append(f"{p.category} {p.size_label}: physical {p.physical_qty} != ledger {phys}")
        if p.reserved_qty != res:
            problems.append(f"{p.category} {p.size_label}: reserved {p.reserved_qty} != ledger {res}")
        if p.reserved_qty != (reserved_by_orders.get(p.id, 0) or 0):
            problems.append(f"{p.category} {p.size_label}: reserved {p.reserved_qty} != reserved by open orders {reserved_by_orders.get(p.id, 0)}")
        if p.physical_qty < 0 or p.reserved_qty < 0 or p.reserved_qty > p.physical_qty:
            problems.append(f"{p.category} {p.size_label}: invalid quantities")
    if db.scalar(select(func.count()).select_from(Order).where(Order.stock_reserved.is_(True), Order.stock_deducted.is_(True))):
        problems.append("some orders are both reserved and deducted")
    if db.scalar(select(func.count()).select_from(Payment).where(Payment.amount <= 0)):
        problems.append("payments with non-positive amount")
    return problems


def counts(db: Session) -> dict:
    from app import models
    from app.db import Base
    return {t.name: db.scalar(select(func.count()).select_from(t)) for t in Base.metadata.sorted_tables}
