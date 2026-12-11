"""Data-retention scenarios from the requirements (add 100 slabs, restart, redeploy, backup, restore, verify)."""
import json
import shutil
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session

from app import bootstrap
from app.db import Base, SessionLocal, engine
from app.models import Order, Product
from scripts import logical_backup as lb
from scripts import migrate_legacy
from scripts.integrity import check, counts
from tests.conftest import ORDER, pid, stock_of

LEGACY = Path(__file__).resolve().parent.parent / "legacy_data"
PW = "a-long-backup-passphrase"


def login(app):
    c = TestClient(app)
    c.__enter__()      # runs startup (bootstrap) exactly like a fresh process start
    t = c.post("/api/auth/login", json={"username": "owner", "password": "Str0ngPassw0rd!"}).json()["access_token"]
    c.headers["Authorization"] = f"Bearer {t}"
    return c


def build_business_data(admin):
    slab, girder = pid(admin, "slab", 0), pid(admin, "girder", 0)
    admin.post("/api/admin/stock/add", json={"product_id": slab, "quantity": 100})
    admin.post("/api/admin/stock/add", json={"product_id": girder, "quantity": 20})
    admin.post("/api/admin/stock/remove", json={"product_id": slab, "quantity": 10, "reason": "Broken pieces"})
    admin.patch(f"/api/admin/products/{slab}", json={"unit_price": 850})
    for i in range(3):
        admin.post("/api/public/orders", json={**ORDER, "product_id": slab, "quantity": 4 + i, "phone": f"0300000000{i}", "customer_name": f"Customer {i}"})
    orders = admin.get("/api/admin/orders").json()["items"]
    for o in orders[:2]:
        admin.post(f"/api/admin/orders/{o['id']}/status", json={"status": "Confirmed"})
    admin.post(f"/api/admin/orders/{orders[0]['id']}/status", json={"status": "Delivered"})
    admin.post("/api/admin/finance/payments", json={"customer_id": orders[0]["customer"]["id"], "order_id": orders[0]["id"], "amount": 1000})
    return slab


def snapshot(admin):
    return {"slab": admin.get("/api/admin/stock/slab").json(), "girder": admin.get("/api/admin/stock/girder").json(),
            "orders": [(o["ref"], o["status"], o["total_amount"], o["paid"]) for o in admin.get("/api/admin/orders?page_size=200").json()["items"]],
            "customers": [(c["name"], c["balance"]) for c in admin.get("/api/admin/customers").json()["items"]],
            "history": [t["code"] for t in admin.get("/api/admin/stock-history?page_size=200").json()["items"]]}


def test_100_slabs_survive_backend_restart(client):
    from app.main import app
    c1 = login(app)
    p = pid(c1, "slab", 0)
    c1.post("/api/admin/stock/add", json={"product_id": p, "quantity": 100})
    c1.__exit__(None, None, None)
    engine.dispose()                                      # connections gone, like a process restart
    c2 = login(app)                                       # new "process": startup seeding runs again
    assert stock_of(c2, "slab", p)["physical"] == 100     # still there
    assert c2.get("/api/admin/stock/slab").json()["totals"]["physical"] == 100
    assert len(c2.get("/api/admin/stock/slab").json()["items"]) == 11   # seeding did not duplicate / reset anything
    c2.__exit__(None, None, None)


def test_full_scenario_restart_redeploy_backup_restore(tmp_path, client):
    from app.main import app
    admin = login(app)
    build_business_data(admin)
    before = snapshot(admin)
    admin.__exit__(None, None, None)

    # "redeploy": new process + migrations/bootstrap again => nothing is lost or reset
    engine.dispose()
    admin = login(app)
    assert snapshot(admin) == before

    # backup -> restore into a brand-new database -> verify everything
    blob_file = tmp_path / "backup.hcb"
    blob_file.write_bytes(lb.make_backup(engine, PW))
    assert b"Customer 0" not in blob_file.read_bytes() and b"Str0ngPassw0rd" not in blob_file.read_bytes()   # encrypted
    with pytest.raises(ValueError):
        lb.read_backup(blob_file.read_bytes(), "wrong-passphrase-xx")
    target = create_engine(f"sqlite:///{tmp_path / 'restored.db'}")
    Base.metadata.create_all(target)
    payload = lb.read_backup(blob_file.read_bytes(), PW)
    restored = lb.restore_backup(payload, target)
    with Session(engine) as a, Session(target) as b:
        assert counts(a) == counts(b) and restored["stock_transactions"] > 0
        assert check(b) == [] and check(a) == []
        for model in (Product, Order):
            rows = lambda s: [(r.id, *(getattr(r, c.name) for c in model.__table__.columns if c.name not in ("updated_at",))) for r in s.scalars(select(model).order_by(model.id))]
            assert rows(a) == rows(b)
    with pytest.raises(RuntimeError):                    # never restores on top of existing data
        lb.restore_backup(payload, target)
    admin.__exit__(None, None, None)


def test_integrity_checker_detects_tampering(client):
    from app.main import app
    admin = login(app)
    slab = build_business_data(admin)
    with SessionLocal() as db:
        assert check(db) == []
        db.get(Product, slab).physical_qty += 5          # simulate manual DB edit bypassing the ledger
        db.commit()
        assert any("ledger" in p for p in check(db))
    admin.__exit__(None, None, None)


# ---------- legacy migration ----------
def test_legacy_migration_preserves_stock_and_reserves_orders(tmp_path):
    work = tmp_path / "legacy"; shutil.copytree(LEGACY, work)
    out = []
    plan = migrate_legacy.run(work, dry_run=True, out=out.append)
    with SessionLocal() as db:
        assert db.scalar(select(Product.physical_qty).where(Product.size_label == "3'-0\" x 1'-6\"")) == 0   # dry run wrote nothing
    migrate_legacy.run(work, out=out.append)
    with SessionLocal() as db:
        slab = db.scalar(select(Product).where(Product.category == "slab", Product.size_label == "3'-0\" x 1'-6\""))
        girder = db.scalar(select(Product).where(Product.category == "girder", Product.size_label == "4' \u00d7 10\" \u00d7 10'-0\""))
        assert (slab.physical_qty, slab.reserved_qty, slab.available_qty) == (1, 1, 0)   # stock 1, 1 slab order booked (as in the old app)
        assert (girder.physical_qty, girder.reserved_qty) == (14, 0)
        assert sum(p.physical_qty for p in db.scalars(select(Product))) == 15
        legacy_orders = db.scalars(select(Order)).all()
        assert len(legacy_orders) == 1 and legacy_orders[0].status == "Confirmed" and legacy_orders[0].stock_reserved
        assert check(db) == []
    assert any(d.name.startswith("backup-") for d in work.iterdir())                                # originals backed up
    assert json.loads((work / "stock_data.json").read_text()) == json.loads((LEGACY / "stock_data.json").read_text())  # untouched
    migrate_legacy.run(work, out=out.append)                                                       # second run is a no-op
    with SessionLocal() as db:
        assert sum(p.physical_qty for p in db.scalars(select(Product))) == 15


def test_legacy_migration_aborts_on_mismatched_sizes(tmp_path):
    work = tmp_path / "legacy"; shutil.copytree(LEGACY, work)
    data = json.loads((work / "stock_data.json").read_text()); data["9'-9\" x 9'-9\""] = 50
    (work / "stock_data.json").write_text(json.dumps(data))
    with pytest.raises(SystemExit):
        migrate_legacy.run(work, out=lambda *a: None)
    with SessionLocal() as db:
        assert sum(p.physical_qty for p in db.scalars(select(Product))) == 0      # nothing partially imported
