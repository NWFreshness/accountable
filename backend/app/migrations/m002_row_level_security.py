"""Migration 002: row level security on every table, on Postgres only.

Supabase serves every table in `public` through its REST API to anyone holding the publishable
key, which the browser has. RLS with no policies hides every row from that API. The backend
connects as the tables' owner, which RLS does not apply to, so the app sees everything.
"""

from sqlalchemy.dialects import postgresql
from sqlalchemy.engine import Connection

from ..db import metadata


def statements() -> list[str]:
    quote = postgresql.dialect().identifier_preparer.quote
    tables = sorted(set(metadata.tables) | {"schema_migrations"})
    # No Core form exists for this statement, so it is text, with each name quoted.
    return [f"ALTER TABLE {quote(t)} ENABLE ROW LEVEL SECURITY" for t in tables]


def up(conn: Connection) -> None:
    if conn.dialect.name == "postgresql":
        for statement in statements():
            conn.exec_driver_sql(statement)
