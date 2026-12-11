import os
import tempfile
from pathlib import Path

_tmp = tempfile.mkdtemp()
DB_FILE = Path(_tmp) / "test.db"
os.environ.update({"DATABASE_URL": f"sqlite:///{DB_FILE}", "INITIAL_ADMIN_USERNAME": "owner",
                   "INITIAL_ADMIN_PASSWORD": "Str0ngPassw0rd!", "SECRET_KEY": "test-secret-key-test-secret-key-1234",
                   "ADMIN_RECOVERY_KEY": "recovery-key-for-tests-1234567890", "ENVIRONMENT": "development",
                   "CORS_ORIGINS": "http://localhost:5173"})

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app import bootstrap  # noqa: E402
from app.db import Base, SessionLocal, engine  # noqa: E402
from app.main import app  # noqa: E402
from app.security import limiter  # noqa: E402


@pytest.fixture(autouse=True)
def fresh_db():
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    limiter.reset()
    with SessionLocal() as db:
        bootstrap.run(db)
    yield


@pytest.fixture()
def client():
    with TestClient(app) as c:
        yield c


@pytest.fixture()
def admin(client):
    r = client.post("/api/auth/login", json={"username": "owner", "password": "Str0ngPassw0rd!"})
    assert r.status_code == 200, r.text
    client.headers["Authorization"] = f"Bearer {r.json()['access_token']}"
    return client


def pid(client, category, index=0):
    """product id of the n-th size in a category (via the public API)."""
    return client.get(f"/api/public/products?category={category}").json()[index]["id"]


def stock_of(admin, category, product_id):
    items = admin.get(f"/api/admin/stock/{category}").json()["items"]
    return next(i for i in items if i["id"] == product_id)


ORDER = {"customer_name": "Ali Builders", "phone": "0300-1234567", "category": "slab", "quantity": 5,
         "delivery_address": "Plot 12, Sector G-9, Islamabad", "notes": "Morning delivery"}
