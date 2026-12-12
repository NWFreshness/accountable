"""Migration 001: every table as `db.py` defines it."""

from sqlalchemy.engine import Connection

from ..db import metadata


def up(conn: Connection) -> None:
    metadata.create_all(conn)
