# Testing report (honest)

Run: `cd backend && pip install -r requirements-dev.txt && python -m pytest -q` → **44 tests, all passing** when this project was built.
Frontend: `cd frontend && npm run build` (TypeScript strict type-check + production build) → passes.

## Required scenarios
| # | Scenario | Result | How |
|---|---|---|---|
| 1 | Admin can log in | ✅ automated | `test_admin_login_ok` |
| 2 | Invalid login rejected (+ rate limit) | ✅ automated | `test_invalid_login_rejected`, `test_login_rate_limited` |
| 3–4 | Add / remove slabs (+ history rows) | ✅ automated | `test_add_remove_slabs_and_history` |
| 5 | Negative inventory prevented | ✅ automated | `test_negative_stock_prevented`, DB CHECK constraints |
| 6–7 | Add / remove girders (21 sizes) | ✅ automated | `test_add_remove_girders` |
| 8 | Public customer orders without login | ✅ automated | `test_public_order_without_login_and_admin_sees_it` |
| 9 | Order appears in admin (+ notification count) | ✅ automated | same test |
| 10–11 | Confirm order → stock reserved; overbooking refused | ✅ automated | `test_confirm_reserves_...`, `test_overbooking_prevented` |
| 12 | Delivered deducts exactly once | ✅ automated | `test_confirm_reserves_then_deliver_deducts_once` |
| 13 | Cancel releases reserved stock | ✅ automated | `test_cancel_releases_reservation` |
| 14 | Payments update balances (partial, overpay refused, void) | ✅ automated | `test_payments_update_balances`, `test_void_payment_...` |
| 15 | Data survives restart | ✅ automated + manual | `test_100_slabs_survive_backend_restart`; also a real `uvicorn` process was stopped/started against a database file and the data was still there |
| 16 | Public API exposes no private data; admin API needs a token | ✅ automated | `test_public_products_hide_stock_and_prices`, `test_admin_routes_require_token` |
| 17 | Mobile layout | ⚠️ **NOT visually tested** | The page is built mobile-first with responsive Tailwind classes, but no browser could be run in the build environment. Open the site on a phone and a laptop and check every page once before launch. |

## Data-retention scenarios
Automated (`tests/test_durability.py`): add 100 slabs → restart → still 100 · add/remove stock, create orders, record payments → simulated redeploy (new process, bootstrap/migrations again) → identical data ·
create encrypted backup → restore into a new database → identical products/orders/counts and integrity check passes · wrong passphrase rejected · restore refuses non-empty targets ·
integrity checker detects tampering · legacy JSON import (stock + order) preserved, originals backed up, second run refused, mismatching sizes abort with nothing written.

## Other automated checks
Exact catalogue (11 slab + 21 girder sizes, identical to the original JSON keys) · no invented prices · financial-year boundaries · no DELETE endpoints · reports in JSON/CSV/Excel/PDF · CSV/Excel formula-injection guard · credentials change · password recovery · honeypot · input validation · settings whitelist · activity log · migrations match models and contain no unapproved destructive operations.

## NOT verified (you must check)
* Real PostgreSQL/Supabase (tests ran on SQLite; code is standard SQLAlchemy and row locking uses `SELECT … FOR UPDATE`, which only takes effect on PostgreSQL). Run the app once against your Supabase database and repeat the workflow by hand.
* `scripts/backup_pg.sh`, `restore_pg.sh`, the GitHub backup workflow, rclone upload, and failure notifications.
* Vercel/Render deployments and CORS in production.
* Visual/mobile appearance, browser compatibility, print/PDF layouts on real printers.
* Security review by a third party; load testing.
