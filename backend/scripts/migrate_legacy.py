"""Import the ORIGINAL Streamlit app's JSON data into the new database - safely.

  python -m scripts.migrate_legacy --dry-run      # show what would be imported
  python -m scripts.migrate_legacy                # do it (once; refuses to run twice)

Safety rules:
  * the JSON files are first copied to legacy_data/backup-<timestamp>/ and never modified or deleted
  * every size key in the JSON must match the fixed catalogue EXACTLY, otherwise nothing is imported
  * quantities are imported as OPENING ledger entries (history is kept); nothing is reset
  * open legacy orders are imported as Confirmed orders so their stock stays reserved (same as the old 'Ordered' column)
"""
import argparse
import json
import shutil
import sys
from datetime import datetime
from pathlib import Path

from sqlalchemy import select

from app import bootstrap
from app.db import SessionLocal
from app.models import Customer, Order, OrderEvent, Product, Setting
from app.services import inventory
from app.services.common import financial_year, get_settings_map, log_activity, set_setting

HERE = Path(__file__).resolve().parent.parent / "legacy_data"
MARKER = "legacy_import_done"


def _load(path: Path):
    return json.loads(path.read_text(encoding="utf-8")) if path.exists() else None


def run(data_dir: Path = HERE, dry_run: bool = False, out=print) -> dict:
    _out = out
    out = lambda *a: _out(" ".join(str(x) for x in a))   # noqa: E731
    files = {"slab_stock": data_dir / "stock_data.json", "girder_stock": data_dir / "girders_stock_data.json",
             "slab_orders": data_dir / "slab_orders.json", "girder_orders": data_dir / "girders_orders.json"}
    with SessionLocal() as db:
        bootstrap.run(db)
        if db.get(Setting, MARKER):
            out("Legacy data was already imported on", db.get(Setting, MARKER).value, "- nothing to do.")
            return {"skipped": True}
        prods = {(p.category, p.size_label): p for p in db.scalars(select(Product))}
        plan = {"stock": [], "orders": []}
        for cat, key in (("slab", "slab_stock"), ("girder", "girder_stock")):
            data = _load(files[key])
            if data is None:
                out(f"  (no {files[key].name} found - skipped)"); continue
            bad = [k for k in data if (cat, k) not in prods]
            if bad:
                raise SystemExit(f"ABORTED: sizes in {files[key].name} do not match the catalogue: {bad}. Nothing was imported.")
            for k, qty in data.items():
                if not isinstance(qty, int) or qty < 0:
                    raise SystemExit(f"ABORTED: invalid quantity for {k}: {qty!r}")
                if qty > 0:
                    plan["stock"].append((cat, k, qty))
        for cat, key in (("slab", "slab_orders"), ("girder", "girder_orders")):
            for o in (_load(files[key]) or []):
                if (cat, o["size"]) not in prods:
                    raise SystemExit(f"ABORTED: order #{o.get('id')} has unknown size {o['size']!r}")
                plan["orders"].append((cat, o["id"], o["size"], int(o["qty"])))
        out("Stock to import:"); [out(f"  {c:6} {k:28} {q}") for c, k, q in plan["stock"]]
        out("Open orders to import (stock will be reserved):"); [out(f"  {c:6} #{i} {s} x {q}") for c, i, s, q in plan["orders"]]
        if dry_run:
            out("Dry run only - nothing written."); return plan
        stamp = datetime.now().strftime("%Y%m%d-%H%M%S")
        bdir = data_dir / f"backup-{stamp}"; bdir.mkdir()
        for f in files.values():
            if f.exists(): shutil.copy2(f, bdir / f.name)
        out("Original files backed up to", bdir)
        for cat, k, qty in plan["stock"]:
            inventory.add_stock(db, prods[(cat, k)].id, qty, "migration", f"Opening balance imported from legacy {cat} JSON", txn_type="OPENING")
        if plan["orders"]:
            cust = Customer(name="Legacy order book (imported)", phone="LEGACY", notes="Orders carried over from the old Streamlit app; edit with the real customer if known.")
            db.add(cust); db.flush()
            fy = financial_year(datetime.now(), int(get_settings_map(db)["fy_start_month"]))
            for cat, oid, size, qty in plan["orders"]:
                p = prods[(cat, size)]
                o = Order(ref=f"HC-LEGACY-{cat[:1].upper()}{oid}", customer_id=cust.id, product_id=p.id, quantity=qty, status="Confirmed",
                          notes="Imported from legacy order book", source="legacy", seen_by_admin=True, financial_year=fy, stock_reserved=True)
                db.add(o); db.flush()
                inventory.reserve(db, p.id, qty, "migration", o.id, "Legacy order imported")
                db.add(OrderEvent(order_id=o.id, from_status=None, to_status="Confirmed", remark="Imported from legacy app", admin_username="migration"))
        set_setting(db, MARKER, datetime.now().isoformat())
        log_activity(db, "migration", "legacy_import", "system", None, {"stock_lines": len(plan["stock"]), "orders": len(plan["orders"])})
        db.commit()
        out("Import complete.")
        return plan


if __name__ == "__main__":
    ap = argparse.ArgumentParser(); ap.add_argument("--dry-run", action="store_true"); ap.add_argument("--dir", default=str(HERE))
    a = ap.parse_args(); run(Path(a.dir), a.dry_run)
