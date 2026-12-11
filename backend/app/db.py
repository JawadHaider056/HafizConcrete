from sqlalchemy import create_engine, event
from sqlalchemy.orm import DeclarativeBase, sessionmaker

from .config import get_settings

settings = get_settings()

_is_sqlite = settings.database_url.startswith("sqlite")
_kwargs = {"connect_args": {"check_same_thread": False}} if _is_sqlite else {"pool_pre_ping": True, "pool_recycle": 1800}
engine = create_engine(settings.database_url, **_kwargs)

if _is_sqlite:
    @event.listens_for(engine, "connect")
    def _sqlite_pragmas(dbapi_conn, _):
        cur = dbapi_conn.cursor()
        cur.execute("PRAGMA foreign_keys=ON")
        cur.close()

SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


def get_db():
    db = SessionLocal()
    try:
        yield db
        db.commit()          # one request == one transaction
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


from sqlalchemy.types import DateTime as _DT, TypeDecorator  # noqa: E402
from datetime import timezone as _tz  # noqa: E402


class UTCDateTime(TypeDecorator):
    """Always store UTC and always return timezone-aware UTC datetimes (SQLite + PostgreSQL)."""
    impl = _DT(timezone=True)
    cache_ok = True

    def process_bind_param(self, value, dialect):
        if value is not None and value.tzinfo is not None:
            value = value.astimezone(_tz.utc)
        return value

    def process_result_value(self, value, dialect):
        if value is not None and value.tzinfo is None:
            value = value.replace(tzinfo=_tz.utc)
        return value
