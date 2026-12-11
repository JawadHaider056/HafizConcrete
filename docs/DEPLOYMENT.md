# Deployment guide (frontend, backend and database are deployed separately)

Order matters: **1 Database → 2 Backend → 3 Frontend → 4 connect them → 5 backups**.
Put the project in a **private** GitHub repository first (`.gitignore` already excludes secrets and databases).

## 1. Database — Supabase (PostgreSQL)
1. Create a project at supabase.com (choose a region near Pakistan, e.g. Singapore / Mumbai). Save the database password.
2. Project → *Connect* → copy the **Session pooler** connection string (port 5432) → this is your `DATABASE_URL`
   (`postgresql://postgres.<ref>:<password>@aws-0-<region>.pooler.supabase.com:5432/postgres`). The app adds the driver automatically.
3. Do **not** create tables by hand: the backend runs `alembic upgrade head` on every start and creates them.
   (`database/schema.sql` is the same schema for reference.)

## 2. Backend — Render
1. render.com → New → *Blueprint* → pick your repo (it reads `render.yaml`). Or New → Web Service: root dir `backend`,
   build `pip install -r requirements.txt`, start `alembic upgrade head && uvicorn app.main:app --host 0.0.0.0 --port $PORT`.
2. Environment variables (see `backend/.env.example`):
   `ENVIRONMENT=production`, `DATABASE_URL`, `SECRET_KEY` (random, 64+ chars), `CORS_ORIGINS` (set after step 3),
   `INITIAL_ADMIN_USERNAME`, `INITIAL_ADMIN_PASSWORD`, `ADMIN_RECOVERY_KEY`.
3. After the first successful deploy open `https://<your-service>.onrender.com/api/health` → `{"status":"ok"}`.
4. **Import your old data once** (Render dashboard → *Shell*, or run locally with `DATABASE_URL` pointing at Supabase):
   `python -m scripts.migrate_legacy --dry-run` then `python -m scripts.migrate_legacy`.
   (Free Render instances have no Shell; run it from your own computer with the production `DATABASE_URL` set in your terminal.)
5. After the first login remove `INITIAL_ADMIN_PASSWORD` from the environment (it is only used when no admin exists).

## 3. Frontend — Vercel (or Netlify / Cloudflare Pages)
1. New project → import repo → **Root directory `frontend`**, framework Vite (build `npm run build`, output `dist`). `vercel.json` handles page refreshes.
2. Environment variable: `VITE_API_URL=https://<your-service>.onrender.com` (no trailing slash). Deploy.
3. Go back to Render and set `CORS_ORIGINS=https://<your-project>.vercel.app` (add your own domain too, comma-separated). Redeploy the backend.
4. Customers open the Vercel URL on any phone. Admin signs in at `/admin`.

## 4. Custom domain (optional)
Buy a domain (e.g. hafizconcrete.pk / .com) → add it in Vercel → add the domain to `CORS_ORIGINS`.

## 5. Backups (do this before real use — see BACKUP_AND_RECOVERY.md)

## Updating the website later
Push to GitHub → Vercel and Render redeploy automatically. Database changes ship as Alembic migrations; **before a major migration run a manual backup**
(`Actions → Daily database backup → Run workflow`). Migrations that delete data are blocked by a test unless explicitly approved.

## Honest costs & free-tier limits (check each provider's pricing page; terms change)
| Item | Free tier | What to know |
|---|---|---|
| Vercel | Hobby plan free | Vercel's Hobby plan is meant for **non-commercial** use; a business site should use the paid Pro plan (about USD 20/month) or a free host that allows commercial use (Cloudflare Pages, Netlify). |
| Render web service | Free | Sleeps after ~15 min without traffic; the next request can take about a minute. Paid "Starter" (about USD 7/month) stays awake. |
| Supabase | Free (≈500 MB) | Plenty for years of this data (a few MB). Free projects are **paused after about a week with no activity** (daily use prevents this). **Do not rely on the free plan's backups** — use the backup workflow. Pro (about USD 25/month) adds daily backups and no pausing. |
| Backup storage | Backblaze B2 free first 10 GB / Cloudflare R2 free 10 GB / Google Drive 15 GB | Backups here are well under 1 GB for years → effectively free. |
| GitHub Actions | Free minutes (private repos get a monthly allowance) | The daily backup uses about 2–3 minutes/day. |
| Domain | — | Roughly USD 10–20/year. |

**Realistic minimum: USD 0/month** (with cold starts and the commercial-use caveat), **recommended for a real business: about USD 7–32/month**
(Render Starter + Supabase Pro + Vercel Pro as you grow) plus a domain.
