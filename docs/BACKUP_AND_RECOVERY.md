# Backups & disaster recovery

> **DATA LOSS IS UNACCEPTABLE.** Backups are only real once you have (1) configured them and (2) *restored one successfully*. Do the checklist at the end.

## What is stored, and where
| What | Where |
|---|---|
| Live data: stock, stock history, customers, orders, order history, payments, settings, admin activity, messages | PostgreSQL (Supabase). Never on the Render disk. |
| Encrypted backups (daily + monthly) | **Your own external storage** (Backblaze B2 / Cloudflare R2 / Google Drive via rclone) — independent of Render, Supabase and Vercel |
| Backup encryption passphrase | **You**: password manager + a printed copy kept safely. *Without it the backups cannot be opened.* |
| Source code | GitHub (private) |

## What the backup job does (`.github/workflows/backup.yml`, every day 02:30 Pakistan time)
1. `pg_dump` the production database (custom format) → encrypted with AES-256 (gpg).
2. Creates a second, portable export (`.hcb`: gzip JSON, AES-256-GCM, scrypt key). It restores into **any** empty PostgreSQL (or SQLite) database, so you can move hosts freely.
3. **Verifies** the backup: decrypts it, restores it into a throw-away database and runs the integrity checks (stock = ledger, reservations = open orders, …). A backup that cannot be restored fails the job.
4. Uploads to external storage: `daily/` (kept **30 days**, older ones auto-deleted) and, on the 1st of each month, `monthly/` (**kept forever**, i.e. well beyond 5 years).
5. On failure GitHub e-mails the repository owner, and a POST is sent to `NOTIFY_WEBHOOK_URL` if set (e.g. a free `ntfy.sh` topic to your phone).

Frequency: daily · Retention: 30 daily + permanent monthly · Encryption: yes · Monitoring: failure e-mail/webhook.

### One-time setup (30 minutes)
1. Create a free **Backblaze B2** (or Cloudflare R2) bucket (private) and an application key limited to that bucket.
2. On your computer run `rclone config` and create a remote (e.g. `hafizbackup`). Copy the contents of `~/.config/rclone/rclone.conf`.
3. In GitHub (private repo) → Settings → Secrets → Actions add: `DATABASE_URL` (Supabase *session pooler* string), `BACKUP_PASSPHRASE` (long random; save it in 2 places!),
   `RCLONE_CONF`, `RCLONE_REMOTE` (e.g. `hafizbackup:hafiz-concrete-backups`), optional `NOTIFY_WEBHOOK_URL`.
4. Actions → *Daily database backup* → **Run workflow**. It must finish green and files must appear in the bucket.
5. Do the **restore drill** below.

> GitHub switches off scheduled workflows in *public* repositories after 60 days without activity — keep the repository **private**, and check
> the bucket once a month that new `daily/` files keep arriving. (An empty bucket = the monitoring failed; tell your developer immediately.)

## Restore procedures
You need: the backup file, the passphrase, a fresh empty PostgreSQL database (new Supabase project, Neon, a local PostgreSQL, …).

### A) From the portable `.hcb` file (recommended; works everywhere)
```bash
cd backend && pip install -r requirements.txt
export DATABASE_URL="postgresql://NEW-DB-CONNECTION-STRING"
alembic upgrade head                              # creates the empty tables in the NEW database
export BACKUP_PASSPHRASE="..."
python -m scripts.logical_backup verify  --file hafiz-20260101.hcb            # optional: look inside
python -m scripts.logical_backup restore --file hafiz-20260101.hcb --target-url "$DATABASE_URL"
python -m scripts.verify_db                       # prints row counts and "Integrity: PASSED"
```
Then point the backend's `DATABASE_URL` at the new database. Admin logins are included in the backup (password hashes only).

### B) From the native `pg_dump` file
```bash
TARGET_DATABASE_URL="postgresql://NEW..." BACKUP_PASSPHRASE="..." ./scripts/restore_pg.sh hafiz-pg-20260101-0230.dump.gpg
DATABASE_URL="postgresql://NEW..." python -m scripts.verify_db
```

### Disaster scenarios
| Situation | Do this |
|---|---|
| Supabase/Render closes or the database is deleted | Create a new PostgreSQL → procedure A with the newest `daily/` file → update `DATABASE_URL` on Render → verify in the admin panel. At most ~24 h of entries are lost; re-enter them from paper/WhatsApp. |
| Bad data entry / wrong migration | Restore into a *separate* test database, compare, then correct in production (or switch over). |
| Backend host gone | Deploy the same repo on another host (Railway, Fly.io, a VPS) with the same environment variables. |
| Lost the backup passphrase | Backups are unrecoverable. Keep it in two places. |

### Exports you own (any time, from Admin → Reports)
Full Excel and JSON export of every table; per-report PDF / Excel / CSV. Together with the `.hcb` backups the owners can leave any hosting provider without losing history.

## Restore-drill checklist (must be done once before relying on the system)
- [ ] Backup workflow ran green and files are in the external bucket
- [ ] Downloaded one file, decrypted it and restored it into an empty test database
- [ ] `verify_db` printed `Integrity: PASSED` and counts match the live system
- [ ] Passphrase stored in password manager **and** on paper
- [ ] Repeat the drill every 6 months and after major upgrades

## What has and has not been verified so far
Verified by automated tests in a SQLite database: backup → encryption → restore into a new database → identical data and passing integrity checks; wrong passphrase rejected;
restore refuses to overwrite a non-empty database. **Not verifiable in the build environment (no PostgreSQL, no network to your accounts):** the real `pg_dump`/`pg_restore` scripts, the GitHub workflow, rclone uploads and Supabase specifics. They are written to standard tools but **must be proven by you with the checklist above before you rely on them.**
