import json
from pathlib import Path

from app.catalog import GIRDER_SIZES, SLAB_SIZES
from tests.conftest import ORDER, pid, stock_of

LEGACY = Path(__file__).resolve().parent.parent / "legacy_data"


# ---------- catalogue ----------
def test_catalogue_matches_owners_exact_sizes(client):
    assert len(SLAB_SIZES) == 11 and len(GIRDER_SIZES) == 21
    slabs = [p["size"] for p in client.get("/api/public/products?category=slab").json()]
    girders = [p["size"] for p in client.get("/api/public/products?category=girder").json()]
    assert slabs == SLAB_SIZES and girders == GIRDER_SIZES
    # identical to the keys stored by the original app
    assert list(json.loads((LEGACY / "stock_data.json").read_text())) == SLAB_SIZES
    assert list(json.loads((LEGACY / "girders_stock_data.json").read_text())) == GIRDER_SIZES
    assert slabs[0] == "3'-0\" x 1'-6\"" and girders[0] == "4' \u00d7 10\" \u00d7 10'-0\"" and girders[-1] == "5' \u00d7 13\" \u00d7 24'-0\""


def test_girders_grouped(client):
    groups = [p["group"] for p in client.get("/api/public/products?category=girder").json()]
    assert groups.count("4 \u00d7 10 Girders") == 15 and groups.count("5 \u00d7 13 Girders") == 6


# ---------- auth ----------
def test_admin_login_ok(client):
    r = client.post("/api/auth/login", json={"username": "owner", "password": "Str0ngPassw0rd!"})
    assert r.status_code == 200 and r.json()["access_token"]


def test_invalid_login_rejected(client):
    assert client.post("/api/auth/login", json={"username": "owner", "password": "wrong"}).status_code == 401
    assert client.post("/api/auth/login", json={"username": "nobody", "password": "x"}).status_code == 401


def test_login_rate_limited(client):
    codes = [client.post("/api/auth/login", json={"username": "owner", "password": "bad"}).status_code for _ in range(10)]
    assert 429 in codes


def test_admin_routes_require_token(client):
    for path in ["/api/admin/dashboard", "/api/admin/stock/slab", "/api/admin/orders", "/api/admin/customers",
                 "/api/admin/finance/payments", "/api/admin/activity", "/api/admin/settings", "/api/admin/reports/orders",
                 "/api/admin/export/full.json"]:
        assert client.get(path).status_code == 401, path
    assert client.post("/api/admin/stock/add", json={"product_id": 1, "quantity": 5}).status_code == 401
    assert client.get("/api/admin/dashboard", headers={"Authorization": "Bearer garbage"}).status_code == 401


def test_password_hashed_not_plaintext():
    from sqlalchemy import select
    from app.db import SessionLocal
    from app.models import AdminUser
    with SessionLocal() as db:
        h = db.scalar(select(AdminUser)).password_hash
    assert h.startswith("$argon2") and "Str0ngPassw0rd" not in h


def test_logout_invalidates_token(admin):
    assert admin.get("/api/auth/me").status_code == 200
    assert admin.post("/api/auth/logout").status_code == 200
    assert admin.get("/api/auth/me").status_code == 401


def test_change_credentials(admin, client):
    r = admin.post("/api/auth/credentials", json={"current_password": "wrong", "new_username": "salman"})
    assert r.status_code == 403
    r = admin.post("/api/auth/credentials", json={"current_password": "Str0ngPassw0rd!", "new_username": "salman", "new_password": "NewPassw0rd99"})
    assert r.status_code == 200 and r.json()["username"] == "salman"
    client.headers.pop("Authorization")
    assert client.post("/api/auth/login", json={"username": "owner", "password": "Str0ngPassw0rd!"}).status_code == 401
    assert client.post("/api/auth/login", json={"username": "salman", "password": "NewPassw0rd99"}).status_code == 200
    weak = admin.post("/api/auth/credentials", json={"current_password": "NewPassw0rd99", "new_password": "weakweakweak"})
    assert weak.status_code in (401, 422)  # old token revoked after change, or weak rejected


def test_password_recovery(client):
    bad = client.post("/api/auth/recover", json={"username": "owner", "recovery_key": "x" * 20, "new_password": "BrandNewPass123"})
    assert bad.status_code == 403
    ok = client.post("/api/auth/recover", json={"username": "owner", "recovery_key": "recovery-key-for-tests-1234567890", "new_password": "BrandNewPass123"})
    assert ok.status_code == 200
    assert client.post("/api/auth/login", json={"username": "owner", "password": "BrandNewPass123"}).status_code == 200


# ---------- inventory ----------
def test_add_remove_slabs_and_history(admin):
    p = pid(admin, "slab", 1)
    r = admin.post("/api/admin/stock/add", json={"product_id": p, "quantity": 100, "notes": "first batch"})
    assert r.status_code == 200 and r.json()["product"]["physical"] == 100
    r = admin.post("/api/admin/stock/remove", json={"product_id": p, "quantity": 30, "reason": "Damaged in yard"})
    assert r.status_code == 200 and r.json()["product"]["physical"] == 70
    h = admin.get(f"/api/admin/stock-history?product_id={p}").json()["items"]
    assert [x["type"] for x in h] == ["REMOVE", "ADD"] and h[0]["admin"] == "owner" and h[0]["code"].startswith("TXN-")
    assert h[1]["physical_after"] == 100 and h[0]["physical_after"] == 70


def test_negative_stock_prevented(admin):
    p = pid(admin, "slab", 0)
    admin.post("/api/admin/stock/add", json={"product_id": p, "quantity": 5})
    r = admin.post("/api/admin/stock/remove", json={"product_id": p, "quantity": 6, "reason": "test"})
    assert r.status_code == 409 and stock_of(admin, "slab", p)["physical"] == 5
    assert admin.post("/api/admin/stock/remove", json={"product_id": p, "quantity": 0, "reason": "test"}).status_code == 422
    assert admin.post("/api/admin/stock/remove", json={"product_id": p, "quantity": -3, "reason": "test"}).status_code == 422


def test_add_remove_girders(admin):
    p = pid(admin, "girder", 15)  # first 5x13
    admin.post("/api/admin/stock/add", json={"product_id": p, "quantity": 12})
    assert admin.post("/api/admin/stock/remove", json={"product_id": p, "quantity": 2, "reason": "Sold on counter"}).status_code == 200
    assert admin.post("/api/admin/stock/remove", json={"product_id": p, "quantity": 99, "reason": "x y z"}).status_code == 409
    assert stock_of(admin, "girder", p)["physical"] == 10
    assert len(admin.get("/api/admin/stock/girder").json()["items"]) == 21


def test_low_stock_levels_and_thresholds(admin):
    p = pid(admin, "slab", 0)
    admin.post("/api/admin/stock/add", json={"product_id": p, "quantity": 50})
    assert stock_of(admin, "slab", p)["level"] == "healthy"
    admin.patch(f"/api/admin/products/{p}", json={"low_threshold": 60, "critical_threshold": 10})
    assert stock_of(admin, "slab", p)["level"] == "low"
    admin.patch(f"/api/admin/products/{p}", json={"critical_threshold": 55})
    assert stock_of(admin, "slab", p)["level"] == "critical"


# ---------- orders ----------
def _place(client, category="slab", index=0, qty=5, **extra):
    body = {**ORDER, "category": category, "product_id": pid(client, category, index), "quantity": qty, **extra}
    r = client.post("/api/public/orders", json=body)
    assert r.status_code == 201, r.text
    return r.json()


def test_public_order_without_login_and_admin_sees_it(client):
    out = _place(client)
    assert out["status"] == "Pending" and out["ref"].startswith("HC-")
    assert set(out) <= {"ref", "status", "category", "size", "quantity", "created_at"}  # nothing private leaks back
    client.headers["Authorization"] = "Bearer " + client.post("/api/auth/login", json={"username": "owner", "password": "Str0ngPassw0rd!"}).json()["access_token"]
    orders = client.get("/api/admin/orders").json()["items"]
    assert len(orders) == 1 and orders[0]["ref"] == out["ref"] and orders[0]["customer"]["name"] == "Ali Builders"
    assert client.get("/api/admin/dashboard").json()["notifications"]["new_orders"] == 1
    assert client.get("/api/admin/dashboard").json()["cards"]["pending_orders"] == 1
    assert client.get("/api/admin/customers").json()["total"] == 1


def test_public_order_validation_and_honeypot(client):
    base = {**ORDER, "product_id": pid(client, "slab", 0)}
    assert client.post("/api/public/orders", json={**base, "phone": "abc"}).status_code == 422
    assert client.post("/api/public/orders", json={**base, "quantity": 0}).status_code == 422
    assert client.post("/api/public/orders", json={**base, "category": "girder"}).status_code == 422  # size/category mismatch
    assert client.post("/api/public/orders", json={**base, "status": "Delivered"}).status_code == 422  # extra fields refused
    assert client.post("/api/public/orders", json={**base, "unit_price": 1}).status_code == 422
    r = client.post("/api/public/orders", json={**base, "website": "http://spam"})
    assert r.status_code == 201  # bots get fake success...
    admin_login = client.post("/api/auth/login", json={"username": "owner", "password": "Str0ngPassw0rd!"}).json()["access_token"]
    assert client.get("/api/admin/orders", headers={"Authorization": f"Bearer {admin_login}"}).json()["total"] == 0  # ...but nothing is stored


def test_public_order_rate_limited(client):
    base = {**ORDER, "product_id": pid(client, "slab", 0)}
    codes = [client.post("/api/public/orders", json=base).status_code for _ in range(13)]
    assert codes[:10] == [201] * 10 and 429 in codes


def test_public_cannot_touch_inventory_or_orders(client):
    out = _place(client)
    assert client.post("/api/public/orders/track", json={"ref": out["ref"], "phone": "03009999999"}).status_code == 404
    ok = client.post("/api/public/orders/track", json={"ref": out["ref"], "phone": "03001234567"})
    assert ok.status_code == 200 and set(ok.json()) == {"ref", "status", "category", "size", "quantity", "created_at"}
    for method, path in [("post", "/api/admin/stock/add"), ("post", "/api/admin/orders/1/status"), ("post", "/api/admin/finance/payments"),
                         ("put", "/api/admin/settings")]:
        assert getattr(client, method)(path, json={}).status_code == 401
    assert client.delete("/api/public/orders/1").status_code in (404, 405)


def test_public_products_hide_stock_and_prices(admin, client):
    admin.post("/api/admin/stock/add", json={"product_id": pid(client, "slab", 0), "quantity": 40})
    admin.patch(f"/api/admin/products/{pid(client, 'slab', 0)}", json={"unit_price": 999})
    anon = client.__class__(client.app)
    items = anon.get("/api/public/products").json()
    assert all(set(i) == {"id", "category", "size", "group", "sort"} for i in items)
    info = anon.get("/api/public/site-info").json()
    assert set(info) == {"factory_phone", "factory_address", "whatsapp_number", "contact_email", "maps_embed_url", "factory_name"}


def test_confirm_reserves_then_deliver_deducts_once(admin):
    p = pid(admin, "slab", 0)
    admin.post("/api/admin/stock/add", json={"product_id": p, "quantity": 20})
    oid = _place(admin, qty=8)
    o = admin.get("/api/admin/orders").json()["items"][0]["id"]
    assert stock_of(admin, "slab", p)["reserved"] == 0                       # pending => nothing reserved
    r = admin.post(f"/api/admin/orders/{o}/status", json={"status": "Confirmed"})
    assert r.status_code == 200 and r.json()["stock_reserved"] is True
    s = stock_of(admin, "slab", p)
    assert (s["physical"], s["reserved"], s["available"]) == (20, 8, 12)
    assert admin.post(f"/api/admin/orders/{o}/status", json={"status": "Confirmed"}).status_code == 409  # no double reserve
    admin.post(f"/api/admin/orders/{o}/status", json={"status": "In Production"})
    admin.post(f"/api/admin/orders/{o}/status", json={"status": "Ready for Delivery"})
    assert stock_of(admin, "slab", p)["reserved"] == 8
    r = admin.post(f"/api/admin/orders/{o}/status", json={"status": "Delivered"})
    assert r.status_code == 200 and r.json()["stock_deducted"] is True
    s = stock_of(admin, "slab", p)
    assert (s["physical"], s["reserved"], s["available"]) == (12, 0, 12)
    for st in ("Delivered", "Cancelled", "Confirmed"):                          # terminal: no second deduction
        assert admin.post(f"/api/admin/orders/{o}/status", json={"status": st, "reason": "x y z"}).status_code == 409
    assert stock_of(admin, "slab", p)["physical"] == 12
    types = [t["type"] for t in admin.get(f"/api/admin/stock-history?product_id={p}").json()["items"]]
    assert types == ["DELIVER", "RESERVE", "ADD"]
    ev = admin.get(f"/api/admin/orders/{o}").json()["events"]
    assert [e["to"] for e in ev] == ["Pending", "Confirmed", "In Production", "Ready for Delivery", "Delivered"]


def test_cancel_releases_reservation(admin):
    p = pid(admin, "girder", 0)
    admin.post("/api/admin/stock/add", json={"product_id": p, "quantity": 14})
    _place(admin, "girder", 0, qty=6)
    o = admin.get("/api/admin/orders").json()["items"][0]["id"]
    admin.post(f"/api/admin/orders/{o}/status", json={"status": "Confirmed"})
    assert stock_of(admin, "girder", p)["reserved"] == 6
    assert admin.post(f"/api/admin/orders/{o}/status", json={"status": "Cancelled"}).status_code == 422  # reason required
    r = admin.post(f"/api/admin/orders/{o}/status", json={"status": "Cancelled", "reason": "Customer changed mind"})
    assert r.status_code == 200 and r.json()["cancel_reason"] == "Customer changed mind"
    s = stock_of(admin, "girder", p)
    assert (s["physical"], s["reserved"], s["available"]) == (14, 0, 14)


def test_cancel_pending_does_not_release_anything(admin):
    p = pid(admin, "slab", 0)
    admin.post("/api/admin/stock/add", json={"product_id": p, "quantity": 3})
    _place(admin, qty=2)
    o = admin.get("/api/admin/orders").json()["items"][0]["id"]
    assert admin.post(f"/api/admin/orders/{o}/status", json={"status": "Cancelled", "reason": "Rejected request"}).status_code == 200
    assert stock_of(admin, "slab", p)["reserved"] == 0


def test_overbooking_prevented(admin):
    p = pid(admin, "slab", 0)
    admin.post("/api/admin/stock/add", json={"product_id": p, "quantity": 10})
    _place(admin, qty=7); _place(admin, qty=7)
    a, b = [o["id"] for o in admin.get("/api/admin/orders").json()["items"]]
    assert admin.post(f"/api/admin/orders/{a}/status", json={"status": "Confirmed"}).status_code == 200
    r = admin.post(f"/api/admin/orders/{b}/status", json={"status": "Confirmed"})
    assert r.status_code == 409 and "available" in r.json()["detail"].lower()
    assert stock_of(admin, "slab", p)["reserved"] == 7
    # reserved stock can't be removed from under an order
    assert admin.post("/api/admin/stock/remove", json={"product_id": p, "quantity": 5, "reason": "oops no"}).status_code == 409
    assert admin.post("/api/admin/stock/remove", json={"product_id": p, "quantity": 3, "reason": "fine here"}).status_code == 200


def test_invalid_transitions(admin):
    p = pid(admin, "slab", 0)
    admin.post("/api/admin/stock/add", json={"product_id": p, "quantity": 10})
    _place(admin, qty=1)
    o = admin.get("/api/admin/orders").json()["items"][0]["id"]
    assert admin.post(f"/api/admin/orders/{o}/status", json={"status": "Delivered"}).status_code == 409  # must confirm first
    assert admin.post(f"/api/admin/orders/{o}/status", json={"status": "Shipped"}).status_code == 422


def test_search_and_filters(admin):
    _place(admin, "slab", 0, qty=1)
    _place(admin, "girder", 0, qty=1, customer_name="Zed Traders", phone="03211111111")
    ref = admin.get("/api/admin/orders?category=girder").json()["items"][0]["ref"]
    assert admin.get(f"/api/admin/orders?search={ref}").json()["total"] == 1
    assert admin.get("/api/admin/orders?search=Zed").json()["total"] == 1
    assert admin.get("/api/admin/orders?category=slab").json()["total"] == 1
    assert admin.get("/api/admin/orders?status=Pending").json()["total"] == 2
    assert admin.get("/api/admin/orders?status=Delivered").json()["total"] == 0


def test_same_phone_reuses_customer(admin):
    _place(admin, qty=1); _place(admin, qty=2, customer_name="Someone Else")
    cs = admin.get("/api/admin/customers").json()
    assert cs["total"] == 1 and cs["items"][0]["name"] == "Ali Builders" and cs["items"][0]["total_orders"] == 2


# ---------- finance ----------
def _delivered_priced_order(admin, price=1000, qty=5):
    p = pid(admin, "slab", 0)
    admin.post("/api/admin/stock/add", json={"product_id": p, "quantity": 50})
    admin.patch(f"/api/admin/products/{p}", json={"unit_price": price})
    _place(admin, qty=qty)
    o = admin.get("/api/admin/orders").json()["items"][0]
    admin.post(f"/api/admin/orders/{o['id']}/status", json={"status": "Confirmed"})
    return o["id"], o["customer"]["id"]


def test_payments_update_balances(admin):
    oid, cid = _delivered_priced_order(admin)
    o = admin.get(f"/api/admin/orders/{oid}").json()
    assert o["total_amount"] == 5000 and o["unit_price"] == 1000
    r = admin.post("/api/admin/finance/payments", json={"customer_id": cid, "order_id": oid, "amount": 2000, "method": "Cash"})
    assert r.status_code == 201 and r.json()["receipt_no"].startswith("RCT-")
    c = admin.get(f"/api/admin/customers/{cid}").json()
    assert (c["total_purchases"], c["received"], c["balance"]) == (5000, 2000, 3000)
    assert admin.post("/api/admin/finance/payments", json={"customer_id": cid, "order_id": oid, "amount": 3500}).status_code == 409  # overpay
    admin.post("/api/admin/finance/payments", json={"customer_id": cid, "order_id": oid, "amount": 3000, "method": "Bank Transfer"})
    assert admin.get(f"/api/admin/customers/{cid}").json()["balance"] == 0
    assert admin.get("/api/admin/dashboard").json()["cards"]["outstanding_balance"] == 0


def test_void_payment_restores_balance_and_keeps_history(admin):
    oid, cid = _delivered_priced_order(admin)
    pay = admin.post("/api/admin/finance/payments", json={"customer_id": cid, "order_id": oid, "amount": 5000}).json()
    assert admin.get(f"/api/admin/customers/{cid}").json()["balance"] == 0
    assert admin.post(f"/api/admin/finance/payments/{pay['id']}/void", json={"reason": "Entered twice"}).status_code == 200
    c = admin.get(f"/api/admin/customers/{cid}").json()
    assert c["balance"] == 5000 and len(c["payments"]) == 1 and c["payments"][0]["voided"] is True
    assert admin.post(f"/api/admin/finance/payments/{pay['id']}/void", json={"reason": "again again"}).status_code == 409


def test_payment_rules(admin):
    oid, cid = _delivered_priced_order(admin)
    assert admin.post("/api/admin/finance/payments", json={"customer_id": cid, "amount": 0}).status_code == 422
    assert admin.post("/api/admin/finance/payments", json={"customer_id": cid, "amount": -5}).status_code == 422
    assert admin.post("/api/admin/finance/payments", json={"customer_id": 9999, "amount": 5}).status_code == 404
    advance = admin.post("/api/admin/finance/payments", json={"customer_id": cid, "amount": 6000})  # advance on account
    assert advance.status_code == 201
    assert admin.get(f"/api/admin/customers/{cid}").json()["balance"] == -1000  # credit
    assert admin.get("/api/admin/dashboard").json()["cards"]["outstanding_balance"] == 0
    pdf = admin.get(f"/api/admin/finance/payments/{advance.json()['id']}/receipt.pdf")
    assert pdf.status_code == 200 and pdf.content[:4] == b"%PDF"
    assert admin.get(f"/api/admin/orders/{oid}/invoice.pdf").content[:4] == b"%PDF"


def test_cancelled_order_not_payable(admin):
    oid, cid = _delivered_priced_order(admin)
    admin.post(f"/api/admin/orders/{oid}/status", json={"status": "Cancelled", "reason": "Customer cancelled"})
    assert admin.get(f"/api/admin/customers/{cid}").json()["balance"] == 0
    assert admin.post("/api/admin/finance/payments", json={"customer_id": cid, "order_id": oid, "amount": 10}).status_code == 409


def test_no_prices_invented(admin):
    prods = admin.get("/api/admin/stock/slab").json()["items"] + admin.get("/api/admin/stock/girder").json()["items"]
    assert all(p["unit_price"] is None for p in prods)
    _place(admin, qty=2)
    assert admin.get("/api/admin/orders").json()["items"][0]["total_amount"] is None


# ---------- dashboard / reports / settings ----------
def test_dashboard_numbers_come_from_database(admin):
    p = pid(admin, "slab", 2); g = pid(admin, "girder", 3)
    admin.post("/api/admin/stock/add", json={"product_id": p, "quantity": 33})
    admin.post("/api/admin/stock/add", json={"product_id": g, "quantity": 7})
    d = admin.get("/api/admin/dashboard").json()
    assert d["cards"]["slabs_in_stock"] == 33 and d["cards"]["girders_in_stock"] == 7
    assert len(d["slab_distribution"]) == 11 and len(d["girder_distribution"]) == 21 and len(d["trends"]) == 12


def test_settings_configurable_and_public(admin, client):
    r = admin.put("/api/admin/settings", json={"factory_phone": "+92 300 0000000", "factory_address": "Main GT Road", "low_stock_default": 20})
    assert r.status_code == 200
    info = client.__class__(client.app).get("/api/public/site-info").json()
    assert info["factory_phone"] == "+92 300 0000000" and info["factory_address"] == "Main GT Road"
    assert admin.put("/api/admin/settings", json={"maps_embed_url": "https://evil.example/x"}).status_code == 422
    assert admin.put("/api/admin/settings", json={"bogus": 1}).status_code == 422
    # no invented contact details by default
    fresh = admin.get("/api/admin/settings").json()
    assert fresh["currency"] == "PKR"


def test_reports_and_exports(admin):
    p = pid(admin, "slab", 0)
    admin.post("/api/admin/stock/add", json={"product_id": p, "quantity": 9})
    _place(admin, qty=2, customer_name="=cmd|' /C calc'!A0")  # formula-injection attempt
    for name in ["daily-inventory", "monthly-inventory", "slab-stock", "girder-stock", "orders", "customers", "payments", "outstanding"]:
        j = admin.get(f"/api/admin/reports/{name}")
        assert j.status_code == 200 and j.json()["columns"], name
        assert admin.get(f"/api/admin/reports/{name}?fmt=csv").status_code == 200
        assert admin.get(f"/api/admin/reports/{name}?fmt=xlsx").content[:2] == b"PK"
        assert admin.get(f"/api/admin/reports/{name}?fmt=pdf").content[:4] == b"%PDF"
    daily = admin.get("/api/admin/reports/daily-inventory?category=slab").json()["rows"]
    row = next(r for r in daily if r[1] == "3'-0\" x 1'-6\"")
    assert row[2:] == [0, 9, 0, 0, 9, 0, 9]  # opening, added, removed, delivered, closing, reserved, available
    csv = admin.get("/api/admin/reports/customers?fmt=csv").content.decode("utf-8-sig")
    assert "'=cmd" in csv and ",=cmd" not in csv
    assert admin.get("/api/admin/export/full.xlsx").content[:2] == b"PK"
    full = admin.get("/api/admin/export/full.json").json()
    assert {"products", "stock_transactions", "customers", "orders", "payments", "activity_logs"} <= set(full)
    assert admin.get("/api/admin/reports/nope").status_code == 404


def test_activity_log(admin):
    p = pid(admin, "slab", 0)
    admin.post("/api/admin/stock/add", json={"product_id": p, "quantity": 4})
    acts = [a["action"] for a in admin.get("/api/admin/activity").json()["items"]]
    assert "stock_add" in acts and "login" in acts


def test_financial_years_and_no_delete_endpoints(admin, client):
    from app.services.common import financial_year, fy_bounds
    from datetime import date
    assert financial_year(date(2026, 7, 1)) == "2026-2027" and financial_year(date(2027, 6, 30)) == "2026-2027"
    assert financial_year(date(2027, 7, 1)) == "2027-2028" and financial_year(date(2026, 1, 5)) == "2025-2026"
    assert fy_bounds("2026-2027") == (date(2026, 7, 1), date(2027, 7, 1))
    fy = admin.get("/api/admin/financial-years").json()
    assert fy["current"] in fy["years"]
    # a new financial year never removes old data: orders keep their FY label and stay queryable
    _place(admin)
    assert admin.get(f"/api/admin/orders?fy={fy['current']}").json()["total"] == 1
    assert admin.get("/api/admin/orders?fy=1999-2000").json()["total"] == 0
    for path in ["/api/admin/orders/1", "/api/admin/customers/1", "/api/admin/finance/payments/1", "/api/admin/products/1", "/api/admin/stock-history"]:
        assert admin.delete(path).status_code in (404, 405), path


def test_admin_manual_order_with_confirm(admin):
    p = pid(admin, "girder", 1)
    admin.post("/api/admin/stock/add", json={"product_id": p, "quantity": 4})
    r = admin.post("/api/admin/orders", json={"customer_name": "Walk In", "phone": "03451234567", "product_id": p, "quantity": 3, "confirm_now": True})
    assert r.status_code == 201 and r.json()["status"] == "Confirmed" and r.json()["source"] == "admin"
    assert stock_of(admin, "girder", p)["reserved"] == 3
