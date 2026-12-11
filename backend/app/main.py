import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text
from starlette.exceptions import HTTPException as StarletteHTTPException

from . import bootstrap
from .config import get_settings
from .db import SessionLocal, engine
from .routers import auth, customers, dashboard, finance, inventory, orders, public, reports, system

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
log = logging.getLogger("hafiz")
settings = get_settings()


@asynccontextmanager
async def lifespan(app: FastAPI):
    if settings.is_production and settings.secret_key.startswith("change-me"):
        raise RuntimeError("SECRET_KEY must be set to a long random value in production.")
    with SessionLocal() as db:
        bootstrap.run(db)
    yield


app = FastAPI(title=settings.app_name, lifespan=lifespan,
              docs_url=None if settings.is_production else "/docs",
              redoc_url=None, openapi_url=None if settings.is_production else "/openapi.json")

app.add_middleware(CORSMiddleware, allow_origins=settings.cors_list, allow_credentials=False,
                   allow_methods=["GET", "POST", "PUT", "PATCH", "OPTIONS"], allow_headers=["Authorization", "Content-Type"])


@app.middleware("http")
async def security_headers(request: Request, call_next):
    resp = await call_next(request)
    resp.headers["X-Content-Type-Options"] = "nosniff"
    resp.headers["X-Frame-Options"] = "DENY"
    resp.headers["Referrer-Policy"] = "no-referrer"
    resp.headers["Cache-Control"] = "no-store"
    return resp


@app.exception_handler(StarletteHTTPException)
async def http_exc(request, exc):
    return JSONResponse({"detail": exc.detail}, status_code=exc.status_code, headers=getattr(exc, "headers", None))


@app.exception_handler(RequestValidationError)
async def validation_exc(request, exc):
    msgs = []
    for e in exc.errors():
        loc = ".".join(str(x) for x in e["loc"] if x not in ("body", "query"))
        msgs.append(f"{loc}: {e['msg'].replace('Value error, ', '')}")
    return JSONResponse({"detail": "; ".join(msgs) or "Invalid input."}, status_code=422)


@app.exception_handler(Exception)
async def unhandled(request, exc):
    log.exception("Unhandled error on %s %s", request.method, request.url.path)   # details only in server logs
    return JSONResponse({"detail": "Something went wrong on the server."}, status_code=500)


@app.get("/api/health")
def health():
    with engine.connect() as c:
        c.execute(text("SELECT 1"))
    return {"status": "ok"}


for r in (public.router, auth.router, inventory.router, orders.router, customers.router, finance.router,
          dashboard.router, reports.router, system.router):
    app.include_router(r)
