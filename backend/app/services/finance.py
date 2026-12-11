"""Financial rules.

  total payable   = sum(total_amount) of the customer's orders that are Confirmed or later (not Pending/Cancelled)
  total received  = sum(amount) of the customer's payments that are not voided
  remaining       = total payable - total received      (negative => customer is in credit / advance)

Financial figures are completely separate from stock quantities.
"""
from collections import defaultdict

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..models import Order, Payment

BILLABLE_EXCLUDED = ("Pending", "Cancelled")


def customer_totals(db: Session, customer_ids: list[int] | None = None, fy: str | None = None) -> dict[int, dict]:
    oq = select(Order.customer_id, func.coalesce(func.sum(Order.total_amount), 0), func.count(Order.id)).where(
        Order.status.notin_(BILLABLE_EXCLUDED)).group_by(Order.customer_id)
    pq = select(Payment.customer_id, func.coalesce(func.sum(Payment.amount), 0)).where(
        Payment.voided_at.is_(None)).group_by(Payment.customer_id)
    aq = select(Order.customer_id, func.count(Order.id)).group_by(Order.customer_id)
    if customer_ids is not None:
        oq = oq.where(Order.customer_id.in_(customer_ids)); pq = pq.where(Payment.customer_id.in_(customer_ids))
        aq = aq.where(Order.customer_id.in_(customer_ids))
    if fy:
        oq = oq.where(Order.financial_year == fy); pq = pq.where(Payment.financial_year == fy)
        aq = aq.where(Order.financial_year == fy)
    out = defaultdict(lambda: {"payable": 0.0, "received": 0.0, "billable_orders": 0, "total_orders": 0})
    for cid, tot, n in db.execute(oq):
        out[cid]["payable"] = float(tot); out[cid]["billable_orders"] = n
    for cid, tot in db.execute(pq):
        out[cid]["received"] = float(tot)
    for cid, n in db.execute(aq):
        out[cid]["total_orders"] = n
    for v in out.values():
        v["payable"] = round(v["payable"], 2); v["received"] = round(v["received"], 2)
        v["balance"] = round(v["payable"] - v["received"], 2)
    return out


def blank():
    return {"payable": 0.0, "received": 0.0, "balance": 0.0, "billable_orders": 0, "total_orders": 0}


def outstanding_total(db: Session) -> float:
    """Sum of positive customer balances only (credits do not offset other customers' dues)."""
    return round(sum(v["balance"] for v in customer_totals(db).values() if v["balance"] > 0), 2)
