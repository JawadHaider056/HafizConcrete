from .models import Customer, Order, OrderItem, Payment, Product, StockTransaction
from .services.common import stock_level, thresholds


def f(x):
    return float(x) if x is not None else None


def product_public(p: Product) -> dict:
    return {"id": p.id, "category": p.category, "size": p.size_label, "group": p.group_label, "sort": p.sort_order}


def product_admin(p: Product, cfg: dict) -> dict:
    low, crit = thresholds(p, cfg)
    return {**product_public(p), "physical": p.physical_qty, "reserved": p.reserved_qty, "available": p.available_qty,
            "unit_price": f(p.unit_price), "low_threshold": low, "critical_threshold": crit,
            "custom_low": p.low_threshold, "custom_critical": p.critical_threshold,
            "level": stock_level(p, cfg), "updated_at": p.updated_at}


def customer_brief(c: Customer) -> dict:
    return {"id": c.id, "name": c.name, "phone": c.phone, "whatsapp": c.whatsapp, "address": c.address}


def order_item_out(it: OrderItem) -> dict:
    cat = it.category or (it.product.category if it.product else "slab")
    sz = it.size_label or (it.product.size_label if it.product else "")
    return {
        "id": it.id,
        "category": cat,
        "product_id": it.product_id,
        "size": sz,
        "quantity": it.quantity,
        "unit_price": f(it.unit_price),
    }


def order_out(o: Order, detail: bool = False) -> dict:
    paid = sum(float(p.amount) for p in o.payments if p.voided_at is None)
    total = f(o.total_amount) or 0.0

    items_list = [order_item_out(it) for it in (getattr(o, "items", None) or [])]
    fallback_cat = o.product.category if o.product else (items_list[0]["category"] if items_list else "slab")
    fallback_size = o.product.size_label if o.product else (items_list[0]["size"] if items_list else "")

    d = {
        "id": o.id,
        "ref": o.ref,
        "status": o.status,
        "category": fallback_cat,
        "size": fallback_size,
        "product_id": o.product_id,
        "quantity": o.quantity,
        "items": items_list,
        "customer": customer_brief(o.customer),
        "delivery_address": o.delivery_address,
        "notes": o.notes,
        "admin_remarks": o.admin_remarks,
        "cancel_reason": o.cancel_reason,
        "unit_price": f(o.unit_price),
        "total_amount": f(o.total_amount),
        "paid": round(paid, 2),
        "balance": round(total - paid, 2) if o.status != "Cancelled" else 0.0,
        "stock_reserved": o.stock_reserved,
        "stock_deducted": o.stock_deducted,
        "seen": o.seen_by_admin,
        "source": o.source,
        "financial_year": o.financial_year,
        "created_at": o.created_at,
        "confirmed_at": o.confirmed_at,
        "delivered_at": o.delivered_at,
        "updated_at": o.updated_at,
    }
    if detail:
        d["events"] = [{"from": e.from_status, "to": e.to_status, "remark": e.remark, "by": e.admin_username,
                        "at": e.created_at} for e in o.events]
        d["payments"] = [payment_out(p) for p in o.payments]
    return d


def payment_out(p: Payment) -> dict:
    return {"id": p.id, "receipt_no": p.receipt_no, "customer_id": p.customer_id, "customer_name": p.customer.name,
            "order_id": p.order_id, "order_ref": p.order.ref if p.order else None, "amount": f(p.amount),
            "method": p.method, "paid_on": p.paid_on, "notes": p.notes, "financial_year": p.financial_year,
            "admin": p.admin_username, "created_at": p.created_at, "voided": p.voided_at is not None,
            "void_reason": p.void_reason}


def txn_out(t: StockTransaction) -> dict:
    return {"id": t.id, "code": t.txn_code, "product_id": t.product_id, "category": t.product.category,
            "size": t.product.size_label, "type": t.txn_type, "physical_delta": t.physical_delta,
            "reserved_delta": t.reserved_delta, "physical_after": t.physical_after,
            "reserved_after": t.reserved_after, "order_id": t.order_id, "admin": t.admin_username,
            "notes": t.notes, "created_at": t.created_at}