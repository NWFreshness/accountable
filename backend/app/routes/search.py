"""The top-bar search: organizations, contacts and deals by part of their name (decision 25, R46)."""

from fastapi import APIRouter
from sqlalchemy import select

from ..db import contacts, deals, organizations
from ..queries import Eng

router = APIRouter(tags=["search"])

LIMIT = 5


def _matches(conn, query, q: str) -> list[dict]:
    """Rows whose name contains q in any case, sorted by name, at most LIMIT.

    Matching in Python gives the same result on SQLite and Postgres, accented letters
    included, and treats `%` and `_` as themselves.
    shortcut: search reads every name, move to a stored casefolded column when a table passes ~10k rows.
    """
    rows = [dict(r) for r in conn.execute(query).mappings() if q in r["name"].casefold()]
    return sorted(rows, key=lambda r: r["name"].casefold())[:LIMIT]


@router.get("/search")
def search(engine: Eng, q: str = ""):
    q = q.strip().casefold()
    if not q:
        return {"organizations": [], "contacts": [], "deals": []}
    org = organizations.c.name.label("organization")
    with engine.connect() as conn:
        return {
            "organizations": _matches(conn, select(organizations.c.id, organizations.c.name), q),
            "contacts": _matches(
                conn,
                select(contacts.c.id, contacts.c.name, org).outerjoin(organizations),
                q,
            ),
            "deals": _matches(
                conn,
                select(deals.c.id, deals.c.name, org, deals.c.stage).outerjoin(organizations),
                q,
            ),
        }
