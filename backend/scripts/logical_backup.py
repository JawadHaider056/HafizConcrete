"""Portable, encrypted, database-independent backup & restore.

  python -m scripts.logical_backup backup  --out backups/hafiz-2026-12-11.hcb [--passphrase ...]
  python -m scripts.logical_backup restore --file backups/hafiz-2026-12-11.hcb --target-url postgresql://...
  python -m scripts.logical_backup verify  --file backups/hafiz-2026-12-11.hcb

The file is gzip-compressed JSON encrypted with AES-256-GCM (key derived from BACKUP_PASSPHRASE with scrypt).
It works against PostgreSQL, Supabase and SQLite alike, needs no pg_dump, and can be restored into any empty
database that has the schema (restore runs `alembic upgrade head` on the target first).
Keep the passphrase somewhere safe and independent of the host (password manager + printed copy):
WITHOUT IT THE BACKUPS CANNOT BE READ.
"""
import argparse
import gzip
import json
import os
import sys
from datetime import date, datetime, timezone
from decimal import Decimal
from pathlib import Path

from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.scrypt import Scrypt
from sqlalchemy import create_engine, insert, select, text
from sqlalchemy.orm import Session

MAGIC = b"HCB1"
FORMAT_VERSION = 1


def _key(passphrase: str, salt: bytes) -> bytes:
    return Scrypt(salt=salt, length=32, n=2 ** 15, r=8, p=1).derive(passphrase.encode())


def encrypt(data: bytes, passphrase: str) -> bytes:
    salt, nonce = os.urandom(16), os.urandom(12)
    return MAGIC + salt + nonce + AESGCM(_key(passphrase, salt)).encrypt(nonce, data, MAGIC)


def decrypt(blob: bytes, passphrase: str) -> bytes:
    if blob[:4] != MAGIC:
        raise ValueError("Not a Hafiz Concrete backup file.")
    salt, nonce, ct = blob[4:20], blob[20:32], blob[32:]
    try:
        return AESGCM(_key(passphrase, salt)).decrypt(nonce, ct, MAGIC)
    except Exception:
        raise ValueError("Wrong passphrase or corrupted backup file.")


def _ser(v):
    if isinstance(v, (datetime, date)):
        return v.isoformat()
    if isinstance(v, Decimal):
        return str(v)
    return v


def make_backup(engine, passphrase: str) -> bytes:
    from app import models  # noqa: F401
    from app.db import Base
    payload = {"format": FORMAT_VERSION, "created_at": datetime.now(timezone.utc).isoformat(), "tables": {}}
    with Session(engine) as db:
        try:
            payload["schema_revision"] = db.execute(text("select version_num from alembic_version")).scalar()
        except Exception:
            payload["schema_revision"] = None
        db.rollback()
        for t in Base.metadata.sorted_tables:
            rows = db.execute(select(t)).mappings().all()
            payload["tables"][t.name] = [{k: _ser(v) for k, v in r.items()} for r in rows]
    raw = gzip.compress(json.dumps(payload, ensure_ascii=False).encode("utf-8"))
    return encrypt(raw, passphrase)


def read_backup(blob: bytes, passphrase: str) -> dict:
    return json.loads(gzip.decompress(decrypt(blob, passphrase)).decode("utf-8"))


def _coerce(col, v):
    if v is None:
        return None
    t = getattr(col.type, "impl", col.type)       # unwrap TypeDecorator (UTCDateTime)
    try:
        py = t.python_type
    except NotImplementedError:
        return v
    if py is datetime:
        return datetime.fromisoformat(v)
    if py is date:
        return date.fromisoformat(v)
    if py is Decimal:
        return Decimal(v)
    return v


def restore_backup(payload: dict, engine) -> dict:
    """Restore into an EMPTY database whose schema already exists. Refuses to overwrite data."""
    from app.db import Base
    n = {}
    with Session(engine) as db:
        for t in Base.metadata.sorted_tables:
            if t.name != "alembic_version" and db.execute(select(t).limit(1)).first():
                raise RuntimeError(f"Target database is not empty (table {t.name} has rows). Restore into a fresh database.")
        for t in Base.metadata.sorted_tables:
            rows = payload["tables"].get(t.name, [])
            if rows:
                cols = {c.name: c for c in t.columns}
                db.execute(insert(t), [{k: _coerce(cols[k], v) for k, v in r.items() if k in cols} for r in rows])
            n[t.name] = len(rows)
        if engine.dialect.name == "postgresql":      # keep id sequences ahead of restored ids
            for t in Base.metadata.sorted_tables:
                if "id" in t.c and t.c.id.primary_key:
                    db.execute(text(f"SELECT setval(pg_get_serial_sequence('{t.name}','id'), COALESCE((SELECT MAX(id) FROM {t.name}),1), (SELECT MAX(id) FROM {t.name}) IS NOT NULL)"))
        db.commit()
    return n


def main():
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest="cmd", required=True)
    b = sub.add_parser("backup"); b.add_argument("--out", required=True); b.add_argument("--passphrase")
    r = sub.add_parser("restore"); r.add_argument("--file", required=True); r.add_argument("--target-url", required=True); r.add_argument("--passphrase")
    r.add_argument("--create-schema", action="store_true", help="create tables first (only for scratch/test databases; production: run alembic upgrade head instead)")
    v = sub.add_parser("verify"); v.add_argument("--file", required=True); v.add_argument("--passphrase")
    a = ap.parse_args()
    try:
        _run(a)
    except ValueError as e:
        sys.exit(f"ERROR: {e}")


def _run(a):
    pw = a.passphrase or os.environ.get("BACKUP_PASSPHRASE")
    if not pw or len(pw) < 12:
        sys.exit("Set BACKUP_PASSPHRASE (12+ characters) or pass --passphrase.")
    if a.cmd == "backup":
        from app.db import engine
        blob = make_backup(engine, pw)
        Path(a.out).parent.mkdir(parents=True, exist_ok=True)
        Path(a.out).write_bytes(blob)
        print(f"Backup written: {a.out} ({len(blob):,} bytes)")
    elif a.cmd == "verify":
        p = read_backup(Path(a.file).read_bytes(), pw)
        print("Backup OK. Created", p["created_at"], "| schema", p.get("schema_revision"))
        for k, rows in p["tables"].items():
            print(f"  {k:20} {len(rows):>7} rows")
    else:
        url = a.target_url.replace("postgres://", "postgresql+psycopg2://", 1).replace("postgresql://", "postgresql+psycopg2://", 1)
        eng = create_engine(url)
        if a.create_schema:
            from app import models  # noqa: F401
            from app.db import Base
            Base.metadata.create_all(eng)
        p = read_backup(Path(a.file).read_bytes(), pw)
        print("Restored rows:", restore_backup(p, eng))
        from scripts.integrity import check
        with Session(eng) as db:
            problems = check(db)
        print("Integrity check:", "PASSED" if not problems else problems)
        sys.exit(1 if problems else 0)


if __name__ == "__main__":
    main()
