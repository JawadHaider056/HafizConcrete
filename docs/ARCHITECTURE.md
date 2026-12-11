# Architecture

```
Browser (customer / admin)
   │  HTTPS
   ▼
Vercel ── static React app (public pages + /admin)           frontend/
   │  HTTPS JSON  (Bearer JWT for /api/admin/*)
   ▼
Render ── FastAPI                                              backend/app
   │  routers → services (inventory, orders, finance) → SQLAlchemy models
   ▼
Supabase PostgreSQL  ── single source of truth (never local files)
   ▲
GitHub Actions (daily) ── pg_dump + portable export → AES-256 encrypt → Backblaze/R2/Drive (independent of host)
```

## Key tables
`products` (the 32 fixed sizes + physical/reserved qty + price + thresholds) · `stock_transactions` (append-only ledger) ·
`customers` · `orders` + `order_events` (status history) · `payments` (voided, never deleted) · `inquiries` · `settings` ·
`activity_logs` · `admin_users`.

## Core invariants (enforced in code AND by database CHECK constraints)
* `0 ≤ reserved ≤ physical`
* every change to `products.physical_qty/reserved_qty` writes a `stock_transactions` row in the same DB transaction
* an order holds a reservation only while Confirmed / In Production / Ready for Delivery (`orders.stock_reserved`), and is deducted at most once (`stock_deducted`)
* order status changes lock the order row (`SELECT … FOR UPDATE`) so two admins cannot double-process it

## Order status flow
`Pending → Confirmed → In Production → Ready for Delivery → Delivered`; `Cancelled` from any non-final state (reason required). Delivered and Cancelled are final.

## Security summary
Argon2id password hashes · JWT with per-user `token_version` (logout/password change revokes all tokens) · strict Pydantic validation (unknown fields rejected) ·
SQLAlchemy parameterised queries · CORS allow-list · rate limits (login 8/5 min, public order & message 10/10 min, recovery 5/h) per IP ·
honeypot field on public forms · generic error messages (details only in server logs) · security headers · CSV/Excel formula-injection guard ·
public API never returns stock, prices, customers or admin data · `/docs` disabled in production.
