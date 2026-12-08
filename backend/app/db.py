"""The SQLite database: table definitions and the engine."""

import os
from pathlib import Path

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Column,
    Date,
    DateTime,
    ForeignKey,
    Integer,
    MetaData,
    String,
    Table,
    Text,
    create_engine,
    event,
)
from sqlalchemy.engine import Engine

metadata = MetaData()

organizations = Table(
    "organizations",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String, nullable=False),
    Column("website", String),
    Column("industry", String),
    Column("notes", Text),
)

contacts = Table(
    "contacts",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String, nullable=False),
    Column("email", String),
    Column("phone", String),
    Column("job_title", String),
    Column("status", String, nullable=False, default="lead"),
    Column("organization_id", Integer, ForeignKey("organizations.id", ondelete="SET NULL")),
)

deals = Table(
    "deals",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String, nullable=False),
    Column("value", Integer, nullable=False),
    Column("probability", Integer, nullable=False),
    Column("stage", String, nullable=False),
    Column("close_date", Date),
    Column("position", Integer, nullable=False, default=0),
    Column("organization_id", Integer, ForeignKey("organizations.id", ondelete="SET NULL")),
    Column("contact_id", Integer, ForeignKey("contacts.id", ondelete="SET NULL")),
)

activities = Table(
    "activities",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("type", String, nullable=False),  # note, call, email or stage_change
    Column("description", Text, nullable=False),
    Column("happened_at", DateTime, nullable=False),
    Column("follow_up_date", Date),
    Column("done", Boolean, nullable=False, default=False),
    Column("contact_id", Integer, ForeignKey("contacts.id", ondelete="CASCADE")),
    Column("deal_id", Integer, ForeignKey("deals.id", ondelete="CASCADE")),
    CheckConstraint(
        "(contact_id IS NULL) != (deal_id IS NULL)", name="activity_has_one_record"
    ),
)


def db_path() -> Path:
    return Path(os.environ.get("ACCOUNTABLE_DB", "data/accountable.db"))


def make_engine(path: Path | None = None, seed_if_new: bool = True) -> Engine:
    """Open the database file, creating the tables, and the sample data when the file is new."""
    path = Path(path or db_path())
    path.parent.mkdir(parents=True, exist_ok=True)
    is_new = not path.exists()
    # FastAPI runs sync routes in worker threads, so a connection may move between threads.
    engine = create_engine(f"sqlite:///{path}", connect_args={"check_same_thread": False})

    # SQLite ignores ON DELETE rules unless this is set on every connection.
    @event.listens_for(engine, "connect")
    def _foreign_keys_on(dbapi_connection, _record):
        dbapi_connection.execute("PRAGMA foreign_keys=ON")

    metadata.create_all(engine)
    if is_new and seed_if_new:
        from .seed import seed

        seed(engine)
    return engine
