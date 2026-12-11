"""All stock mutations go through this module so the invariants hold:

    0 <= reserved <= physical        (never negative, never overbooked)
    available = physical - reserved

Every mutation also appends a StockTransaction (the immutable ledger).
Rows are locked with SELECT ... FOR UPDATE on PostgreSQL to prevent concurrent overbooking.
"""
from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..models import Product, StockTransaction


def lock_product(db: Session, product_id: int) -> Product:
    p = db.scalar(select(Product).where(Product.id == product_id).with_for_update())
    if not p or not p.is_active:
        raise HTTPException(404, "Product size not found.")
    return p


def _record(db, p: Product, txn_type: str, d_phys: int, d_res: int, admin: str, notes, order_id=None):
    new_phys, new_res = p.physical_qty + d_phys, p.reserved_qty + d_res
    if new_phys < 0 or new_res < 0 or new_res > new_phys:  # last line of defence
        raise HTTPException(409, "Operation would make stock negative or over-reserved.")
    p.physical_qty, p.reserved_qty = new_phys, new_res
    t = StockTransaction(product_id=p.id, txn_type=txn_type, physical_delta=d_phys, reserved_delta=d_res,
                         physical_after=new_phys, reserved_after=new_res, order_id=order_id,
                         admin_username=admin, notes=notes)
    db.add(t)
    db.flush()
    return t


def add_stock(db, product_id, qty, admin, notes=None, txn_type="ADD"):
    p = lock_product(db, product_id)
    return p, _record(db, p, txn_type, qty, 0, admin, notes)


def remove_stock(db, product_id, qty, admin, reason):
    p = lock_product(db, product_id)
    if qty > p.available_qty:
        raise HTTPException(409, f"Cannot remove {qty}. Only {p.available_qty} available "
                                 f"({p.physical_qty} physical, {p.reserved_qty} reserved for orders).")
    return p, _record(db, p, "REMOVE", -qty, 0, admin, reason)


def reserve(db, product_id, qty, admin, order_id, notes=None):
    p = lock_product(db, product_id)
    if qty > p.available_qty:
        raise HTTPException(409, f"Not enough available stock to reserve: need {qty}, available {p.available_qty}.")
    return _record(db, p, "RESERVE", 0, qty, admin, notes, order_id)


def release(db, product_id, qty, admin, order_id, notes=None):
    p = lock_product(db, product_id)
    return _record(db, p, "RELEASE", 0, -qty, admin, notes, order_id)


def deliver(db, product_id, qty, admin, order_id, notes=None):
    p = lock_product(db, product_id)
    return _record(db, p, "DELIVER", -qty, -qty, admin, notes, order_id)
