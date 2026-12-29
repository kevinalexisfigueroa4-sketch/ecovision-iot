import os
import ssl
from urllib.parse import urlparse

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base

from app.config import settings


def _build_connect_args(url: str) -> dict:
    """Activa TLS automáticamente para conexiones MySQL remotas en la nube (TiDB Cloud, Aiven, etc.)."""
    if not url.startswith("mysql+pymysql://"):
        return {}
    parsed = urlparse(url)
    host = (parsed.hostname or "").lower()
    is_local = host in ("", "localhost", "127.0.0.1", "mysql", "db")
    force_ssl = os.getenv("DATABASE_SSL", "").lower() in ("1", "true", "yes", "require")
    if is_local and not force_ssl:
        return {}
    try:
        import certifi
        ctx = ssl.create_default_context(cafile=certifi.where())
    except Exception:
        ctx = ssl.create_default_context()
    if os.getenv("DATABASE_SSL_VERIFY", "true").lower() in ("0", "false", "no"):
        ctx.check_hostname = False
        ctx.verify_mode = ssl.CERT_NONE
    return {"ssl": ctx}


engine = create_engine(
    settings.DATABASE_URL,
    connect_args=_build_connect_args(settings.DATABASE_URL),
    pool_pre_ping=True,
    pool_recycle=1800,
    future=True,
)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
