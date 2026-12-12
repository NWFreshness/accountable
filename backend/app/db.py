"""The database: table definitions and the engine, on Postgres or a SQLite file."""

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
    make_url,
)
from sqlalchemy.engine import Engine

metadata = MetaData()

# One row per person who has signed in, with the name and email from their latest token.
users = Table(
    "users",
    metadata,
    Column("id", String, primary_key=True),
    Column("email", String, nullable=False),
    Column("name", String),
)


def _who() -> list[Column]:
    """Who added the record and who last changed it; empty for the sample data."""
    return [
        Column("created_by", String, ForeignKey("users.id", ondelete="SET NULL")),
        Column("updated_by", String, ForeignKey("users.id", ondelete="SET NULL")),
    ]


organizations = Table(
    "organizations",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String, nullable=False),
    Column("website", String),
    Column("industry", String),
    Column("notes", Text),
    *_who(),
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
    *_who(),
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
    *_who(),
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
    CheckConstraint("(contact_id IS NULL) != (deal_id IS NULL)", name="activity_has_one_record"),
    *_who(),
)


def create(url: str) -> Engine:
    """An engine for the database URL, with no tables made."""
    u = make_url(url)
    if u.get_backend_name() != "sqlite":
        # The pooler drops idle connections; check each one before use.
        return create_engine(u.set(drivername="postgresql+psycopg"), pool_pre_ping=True)
    if u.database:
        Path(u.database).parent.mkdir(parents=True, exist_ok=True)
    # FastAPI runs sync routes in worker threads, so a connection may move between threads.
    engine = create_engine(u, connect_args={"check_same_thread": False})

    # SQLite ignores ON DELETE rules unless this is set on every connection.
    @event.listens_for(engine, "connect")
    def _foreign_keys_on(dbapi_connection, _record):
        dbapi_connection.execute("PRAGMA foreign_keys=ON")

    return engine


def make_engine(url: str, seed_if_new: bool = True) -> Engine:
    """Open the database, run its migrations, and add the sample data when they made the tables."""
    from . import migrations

    engine = create(url)
    if migrations.run(engine) and seed_if_new:
        from .seed import seed

        seed(engine)
    return engine
