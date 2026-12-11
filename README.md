# HAFIZ CONCRETE — Factory Website & Management System

Public website + secure admin panel for **HAFIZ CONCRETE** (concrete slabs & girders).
Owners: Salman Akram, Rizwan Aslam · Website developer: Muhammad Jawad Haider.

| Layer | Technology |
|---|---|
| Frontend | React 18, TypeScript, Vite, Tailwind CSS, Framer Motion, Recharts, Lucide |
| Backend | Python 3.12, FastAPI, Pydantic, SQLAlchemy 2, Alembic |
| Database | PostgreSQL in production (Supabase), SQLite for local development |
| Auth | Argon2 password hashes, JWT, server-side logout, rate limiting |
| Hosting | Vercel (frontend) · Render (backend) · Supabase (database) · external encrypted backups |

```
hafiz-concrete/
├─ frontend/    React app (public site + /admin panel)
├─ backend/     FastAPI app, Alembic migrations, tests, backup & migration scripts
│  ├─ app/            routers, models, services (inventory/orders/finance), security
│  ├─ alembic/        database migrations (never destructive without approval)
│  ├─ legacy_data/    your ORIGINAL JSON files (stock_data, girders_stock_data, slab_orders)
│  ├─ scripts/        migrate_legacy.py, logical_backup.py, backup_pg.sh, restore_pg.sh, verify_db.py
│  └─ tests/          44 automated tests
├─ database/    schema.sql (PostgreSQL schema generated from the migrations)
├─ docs/        ARCHITECTURE, DEPLOYMENT, BACKUP_AND_RECOVERY, DATA_RETENTION, TESTING, ADMIN_GUIDE
├─ .github/workflows/   ci.yml (tests) · backup.yml (daily encrypted backups)
└─ render.yaml  one-click backend blueprint for Render
```

## Run it on your computer (Windows / Mac / Linux)

You need **Python 3.12** and **Node.js 20+**.

```bash
# 1) Backend  (terminal 1)
cd backend
python -m venv .venv
.venv\Scripts\activate            # Windows      |  source .venv/bin/activate   (Mac/Linux)
pip install -r requirements.txt
copy .env.example .env            # Windows      |  cp .env.example .env
#    open .env and set INITIAL_ADMIN_PASSWORD (10+ chars, upper+lower+digit) and ADMIN_RECOVERY_KEY
alembic upgrade head              # creates the database tables
python -m scripts.migrate_legacy --dry-run   # preview what will be imported from your old JSON files
python -m scripts.migrate_legacy             # import your existing stock + order (originals are backed up first)
uvicorn app.main:app --reload --port 8000

# 2) Frontend  (terminal 2)
cd frontend
npm install
npm run dev                       # http://localhost:5173   (admin: http://localhost:5173/admin)
```

Roman-Urdu summary: backend folder mein `.env` banao aur admin password set karo → `alembic upgrade head` →
`python -m scripts.migrate_legacy` (purana stock import hota hai) → `uvicorn app.main:app --reload`.
Phir frontend folder mein `npm install` aur `npm run dev`. Website `localhost:5173` par, admin panel `/admin` par khulta hai.

## Your existing data
`stock_data.json`: 3'-0" x 1'-6" = 1 slab · `girders_stock_data.json`: 4' × 10" × 10'-0" = 14 girders ·
`slab_orders.json`: 1 open order (1 slab, 3'-0" x 1'-6"). `migrate_legacy.py` imports these as opening-balance ledger entries and a
*Confirmed* legacy order (so the slab stays reserved exactly as your old "Balance" tab showed). It backs up the originals, refuses to run
if any size name differs from the catalogue, and refuses to run twice.

## First things to do after the first login (Admin → Settings / Inventory Balance)
1. Change the admin username/password (Settings → Admin login).
2. Enter the factory phone, WhatsApp number, address and Google Maps embed link (nothing is invented; blank = hidden).
3. Set a unit price for each size (Inventory Balance → Price & alerts). Until then orders have no total and no payments can be linked.
4. Adjust low-stock thresholds if the defaults (10 / 3) do not suit you.

## Important rules built into the system
* Stock is tracked as **physical**, **reserved**, **available = physical − reserved**. Negative stock and overbooking are impossible (also enforced by database constraints).
* *Confirm* an order → stock is reserved. *Delivered* → physical stock is deducted exactly once. *Cancel* → reservation is released.
* Orders can only be confirmed when enough **available** stock exists. Add produced stock first, then confirm.
* Nothing is hard-deleted: orders are cancelled, payments are voided, every stock movement and admin action is kept forever.
* Financial years run **1 July – 30 June** (change `fy_start_month` in settings if needed). Starting a new year deletes nothing.

See `docs/` for deployment, backups & disaster recovery, and the honest testing report.
