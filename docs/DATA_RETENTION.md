# Data retention policy (design for 5+ years)

* All business data lives in PostgreSQL; nothing important is stored in files or memory. Restarting or redeploying the backend changes no data.
* **No automatic deletion anywhere.** There are no delete endpoints for orders, customers, payments, stock movements or activity logs; a test asserts this.
  * Wrong order → *Cancel* (reason required, history kept). Wrong payment → *Void* (stays visible, excluded from balances). Wrong stock entry → opposite stock movement (ledger is append-only).
* Stock never resets: new financial year = same stock, same history. Every order and payment carries its financial year (1 July–30 June by default) so all screens and reports can filter by year or show **Lifetime**.
* Migrations: Alembic only. A test fails the build if a migration drops/deletes data unless it contains an explicit `DESTRUCTIVE-APPROVED` note. Take a manual backup before every upgrade.
* Permanent deletion of data is not offered in the application. If the owners ever require it, it must be performed deliberately by a developer on the database after a backup.
* Personal data held: customer name, phone, WhatsApp, delivery address, website messages. Admin passwords are Argon2 hashes only.
* Size: this data is tiny (a few MB per year); storage cost is not a concern.
* Ownership: the database is yours; full exports (Excel/JSON/CSV/PDF) and portable encrypted backups mean you can change provider at any time.
