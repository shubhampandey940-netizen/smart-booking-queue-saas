"""Database configuration supporting PostgreSQL (DATABASE_URL) and local SQLite."""

import os
from pathlib import Path
from sqlalchemy import create_engine, inspect, text
from sqlalchemy.orm import declarative_base, sessionmaker

BASE_DIR = Path(__file__).resolve().parent.parent
DEFAULT_DB_PATH = BASE_DIR / "app.db"


def get_database_url() -> str:
    env_url = os.environ.get("DATABASE_URL", "").strip()
    if env_url:
        # Render / Heroku may provide postgres:// which SQLAlchemy 2.0 expects as postgresql://
        if env_url.startswith("postgres://"):
            return env_url.replace("postgres://", "postgresql://", 1)
        return env_url

    db_path = os.environ.get("SMARTQUEUE_DB_PATH", str(DEFAULT_DB_PATH))
    return f"sqlite:///{db_path}"


DATABASE_URL = get_database_url()
IS_SQLITE = DATABASE_URL.startswith("sqlite")

engine = create_engine(
    DATABASE_URL,
    connect_args={"check_same_thread": False} if IS_SQLITE else {},
    pool_pre_ping=True,
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


def get_db():
    """Yield a database session per request."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def _ensure_missing_columns() -> None:
    """Safely add newly introduced columns when upgrading an existing SQLite/Postgres DB."""
    inspector = inspect(engine)
    existing_tables = set(inspector.get_table_names())

    with engine.begin() as conn:
        if "business_settings" in existing_tables:
            bs_cols = {col["name"] for col in inspector.get_columns("business_settings")}
            if "primary_color" not in bs_cols:
                conn.execute(
                    text(
                        "ALTER TABLE business_settings ADD COLUMN primary_color VARCHAR DEFAULT '#4f46e5' NOT NULL"
                    )
                )

        if "services" in existing_tables:
            svc_cols = {col["name"] for col in inspector.get_columns("services")}
            if "is_deleted" not in svc_cols:
                default_false = "0" if IS_SQLITE else "FALSE"
                conn.execute(
                    text(
                        f"ALTER TABLE services ADD COLUMN is_deleted BOOLEAN DEFAULT {default_false} NOT NULL"
                    )
                )


def init_db():
    """Create all database tables and apply lightweight column upgrades."""
    from . import models  # noqa: F401
    Base.metadata.create_all(bind=engine)
    _ensure_missing_columns()
