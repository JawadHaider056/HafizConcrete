import secrets
import string
from datetime import datetime, timezone

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..models import Customer, Order, OrderEvent, OrderItem, Product, utcnow
from . import inventory
from .common import financial_year, get_settings_map

# status -> allowed next statuses
TRANSITIONS = {
    "Pending": {"Confirmed", "Cancelled"},
    "Confirmed": {"In Production", "Ready for Delivery", "Delivered", "Cancelled"},
    "In Production": {"Ready for Delivery", "Delivered", "Cancelled"},
    "Ready for Delivery": {"Delivered", "Cancelled"},
    "Delivered": set(),     # terminal: stock already left the factory
    "Cancelled": set(),     # terminal
}
ACTIVE_STATUSES = ["Pending", "Confirmed", "In Production", "Ready for Delivery"]


def _new_ref(db: Session) -> str:
    alphabet = string.ascii_uppercase.replace("O", "").replace("I", "") + string.digits.replace("0", "").replace("1", "")
    year = datetime.now(timezone.utc).year
    for _ in range(10):
        ref = f"HC-{year}-" + "".join(secrets.choice(alphabet) for _ in range(6))
        if not db.scalar(select(Order.id).where(Order.ref == ref)):
            return ref
    raise HTTPException(500, "Could not generate order reference.")


def find_or_create_customer(db: Session, name: str, phone: str, whatsapp=None, address=None) -> Customer:
    c = db.scalar(select(Customer).where(Customer.phone == phone))
    if c:
        # Never let a (possibly anonymous) submission overwrite an existing customer's data;
        # only fill blanks.
        if not c.whatsapp and whatsapp:
            c.whatsapp = whatsapp
        if not c.address and address:
            c.address = address
        return c
    c = Customer(name=name, phone=phone, whatsapp=whatsapp, address=address)
    db.add(c)
    db.flush()
    return c


def _normalize_items(
    db: Session,
    *,
    items: list[dict] | None = None,
    product_id: int | None = None,
    quantity: int | None = None,
    size: str | None = None,
    category: str | None = None,
) -> list[dict]:
    raw_list: list[dict] = []
    if items:
        raw_list = items
    elif product_id is not None or size is not None:
        raw_list = [{
            "category": category or "slab",
            "product_id": product_id,
            "size": size or "",
            "quantity": quantity or 1,
        }]
    else:
        raise HTTPException(422, "At least one order item is required.")

    resolved: list[dict] = []
    for entry in raw_list:
        cat = entry["category"]
        qty = int(entry["quantity"])
        if qty <= 0:
            raise HTTPException(422, "Item quantity must be greater than 0.")

        pid = entry.get("product_id")
        sz_text = (entry.get("size") or "").strip()

        if pid is not None:
            product = db.get(Product, int(pid))
            if not product or not product.is_active or (cat and product.category != cat):
                raise HTTPException(422, "Selected product size is not valid.")
            unit = float(product.unit_price) if product.unit_price is not None else None
            resolved.append({
                "product_id": product.id,
                "category": product.category,
                "size_label": sz_text or product.size_label,
                "quantity": qty,
                "unit_price": unit,
            })
        else:
            if not sz_text:
                raise HTTPException(422, "Custom item size is required.")
            resolved.append({
                "product_id": None,
                "category": cat,
                "size_label": sz_text,
                "quantity": qty,
                "unit_price": None,
            })

    return resolved


def create_order(db: Session, *, name, phone, whatsapp, product_id=None, quantity=None, address, notes,
                 source, admin="customer", category=None, size=None, items=None) -> Order:
    normalized = _normalize_items(
        db,
        items=items,
        product_id=product_id,
        quantity=quantity,
        size=size,
        category=category,
    )
    cfg = get_settings_map(db)
    customer = find_or_create_customer(db, name, phone, whatsapp, address)

    first = normalized[0]
    total_qty = sum(i["quantity"] for i in normalized)

    all_priced = all(i["unit_price"] is not None for i in normalized)
    if all_priced:
        total_amt = round(sum(float(i["unit_price"]) * i["quantity"] for i in normalized), 2)
        first_unit = float(first["unit_price"]) if len(normalized) == 1 else None
    else:
        total_amt = None
        first_unit = float(first["unit_price"]) if (len(normalized) == 1 and first["unit_price"] is not None) else None

    order = Order(
        ref=_new_ref(db),
        customer_id=customer.id,
        product_id=first["product_id"] if len(normalized) == 1 else None,
        quantity=total_qty,
        status="Pending",
        delivery_address=address,
        notes=notes,
        unit_price=first_unit,
        total_amount=total_amt,
        source=source,
        seen_by_admin=(source != "public"),
        financial_year=financial_year(utcnow(), int(cfg["fy_start_month"])),
    )
    db.add(order)
    db.flush()

    for item in normalized:
        db.add(OrderItem(
            order_id=order.id,
            product_id=item["product_id"],
            category=item["category"],
            size_label=item["size_label"],
            quantity=item["quantity"],
            unit_price=item["unit_price"],
        ))

    db.add(OrderEvent(order_id=order.id, from_status=None, to_status="Pending",
                      remark="Order received", admin_username=admin))
    db.flush()
    db.refresh(order)
    return order


def _order_stock_lines(order: Order) -> list[tuple[int, int]]:
    if getattr(order, "items", None):
        return [(it.product_id, it.quantity) for it in order.items if it.product_id is not None]
    if order.product_id is not None:
        return [(order.product_id, order.quantity)]
    return []


def change_status(db: Session, order: Order, new_status: str, admin: str,
                  remark: str | None = None, reason: str | None = None) -> Order:
    """Apply a status transition together with its inventory effect, atomically (caller commits)."""
    # Re-read with a row lock so two admins can't act on the same order simultaneously.
    order = db.scalar(select(Order).where(Order.id == order.id).with_for_update())
    old = order.status
    if new_status == old:
        raise HTTPException(409, f"Order is already {old}.")
    if new_status not in TRANSITIONS.get(old, set()):
        raise HTTPException(409, f"Cannot change an order from '{old}' to '{new_status}'.")
    if new_status == "Cancelled" and not (reason or "").strip():
        raise HTTPException(422, "A cancellation reason is required.")

    stock_lines = _order_stock_lines(order)

    if new_status == "Confirmed":
        if not order.stock_reserved:
            for pid, qty in stock_lines:
                inventory.reserve(db, pid, qty, admin, order.id, f"Order {order.ref} confirmed")
            order.stock_reserved = True
        order.confirmed_at = utcnow()
    elif new_status == "Delivered":
        if order.stock_deducted:
            raise HTTPException(409, "Stock for this order was already deducted.")
        if not order.stock_reserved:  # legacy safety: should not happen via normal flow
            for pid, qty in stock_lines:
                inventory.reserve(db, pid, qty, admin, order.id)
            order.stock_reserved = True
        for pid, qty in stock_lines:
            inventory.deliver(db, pid, qty, admin, order.id, f"Order {order.ref} delivered")
        order.stock_reserved = False
        order.stock_deducted = True
        order.delivered_at = utcnow()
    elif new_status == "Cancelled":
        if order.stock_reserved:
            for pid, qty in stock_lines:
                inventory.release(db, pid, qty, admin, order.id, f"Order {order.ref} cancelled")
            order.stock_reserved = False
        order.cancel_reason = reason.strip()

    order.status = new_status
    order.seen_by_admin = True
    db.add(OrderEvent(order_id=order.id, from_status=old, to_status=new_status,
                      remark=(remark or reason), admin_username=admin))
    db.flush()
    return order