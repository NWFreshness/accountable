"""Numbered schema migrations, each run once and recorded in `schema_migrations`.

shortcut: hand-rolled migrations, move to Alembic when a migration needs to alter a SQLite table.
"""

from sqlalchemy import Column, Integer, MetaData, Table, insert, select
from sqlalchemy.engine import Engine

from . import m001_initial, m002_row_level_security

MIGRATIONS = {1: m001_initial.up, 2: m002_row_level_security.up}

schema_migrations = Table(
    "schema_migrations",
    MetaData(),
    Column("version", Integer, primary_key=True, autoincrement=False),
)


def run(engine: Engine) -> bool:
    """Run the migrations the database has not had yet. True when 001 ran, so the tables are new."""
    schema_migrations.create(engine, checkfirst=True)
    with engine.connect() as conn:
        done = set(conn.execute(select(schema_migrations.c.version)).scalars())
    for version, up in MIGRATIONS.items():
        if version not in done:
            with engine.begin() as conn:
                up(conn)
                conn.execute(insert(schema_migrations).values(version=version))
    return 1 not in done
