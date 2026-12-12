"""Reads shared by several routes: deals with their linked names, and timelines."""

from typing import Annotated

from fastapi import Depends, HTTPException, Request
from sqlalchemy import Select, Table, case, func, or_, select
from sqlalchemy.engine import Connection, Engine

from . import rules
from .db import activities, contacts, deals, organizations, users

SINGULAR = {
    "organizations": "organization",
    "contacts": "contact",
    "deals": "deal",
    "activities": "activity",
}


def get_engine(request: Request) -> Engine:
    return request.app.state.engine


Eng = Annotated[Engine, Depends(get_engine)]


def get_or_404(conn: Connection, table: Table, id: int) -> dict:
    row = conn.execute(select(table).where(table.c.id == id)).mappings().first()
    if row is None:
        raise HTTPException(404, f"No {SINGULAR[table.name]} with id {id}")
    return dict(row)


def person_name(alias):
    """How a person is shown: their name, or their email when they have none (decision 22)."""
    return func.coalesce(alias.c.name, alias.c.email)


def with_people(q: Select, table: Table) -> Select:
    """The select with the table's `created_by` and `updated_by` as names instead of user ids."""
    added, changed = users.alias("added"), users.alias("changed")
    ids = {table.c.created_by, table.c.updated_by}
    return (
        q.with_only_columns(
            *(c for c in q.selected_columns if not any(c.shares_lineage(i) for i in ids)),
            person_name(added).label("created_by"),
            person_name(changed).label("updated_by"),
        )
        .outerjoin(added, table.c.created_by == added.c.id)
        .outerjoin(changed, table.c.updated_by == changed.c.id)
    )


def changed(row: dict, values: dict) -> dict:
    """Only the values that differ from the row, so a save that alters nothing changes nobody."""
    return {k: v for k, v in values.items() if row[k] != v}


def check_links(conn: Connection, values: dict) -> None:
    """A link to a record that does not exist is a client error, not a database crash."""
    for field, table in (
        ("organization_id", organizations),
        ("contact_id", contacts),
        ("deal_id", deals),
    ):
        id = values.get(field)
        if (
            id is not None
            and conn.execute(select(table.c.id).where(table.c.id == id)).first() is None
        ):
            raise HTTPException(
                422, [{"loc": ["body", field], "msg": f"No {SINGULAR[table.name]} with id {id}"}]
            )


def deal_rows(conn: Connection, *where) -> list[dict]:
    q = with_people(
        select(
            deals,
            organizations.c.name.label("organization_name"),
            contacts.c.name.label("contact_name"),
        ).select_from(
            deals.outerjoin(organizations, deals.c.organization_id == organizations.c.id).outerjoin(
                contacts, deals.c.contact_id == contacts.c.id
            )
        ),
        deals,
    )
    q = q.where(*where).order_by(
        case({s: i for i, s in enumerate(rules.STAGES)}, value=deals.c.stage),
        deals.c.position,
        deals.c.id,
    )
    out = []
    for row in conn.execute(q).mappings():
        d = dict(row)
        d["expected_revenue"] = d["value"] * d["probability"] / 100
        d["late"] = rules.is_late(d["stage"], d["close_date"])
        out.append(d)
    return out


def deal_row(conn: Connection, id: int) -> dict:
    rows = deal_rows(conn, deals.c.id == id)
    if not rows:
        raise HTTPException(404, f"No deal with id {id}")
    return rows[0]


def timeline(conn: Connection, *where, limit: int | None = None) -> list[dict]:
    """Timeline entries, newest first, with the names of the contact or deal they belong to."""
    q = with_people(
        select(
            activities,
            contacts.c.name.label("contact_name"),
            deals.c.name.label("deal_name"),
        ).select_from(
            activities.outerjoin(contacts, activities.c.contact_id == contacts.c.id).outerjoin(
                deals, activities.c.deal_id == deals.c.id
            )
        ),
        activities,
    )
    q = (
        q.where(*where)
        .order_by(activities.c.happened_at.desc(), activities.c.id.desc())
        .limit(limit)
    )
    out = []
    for row in conn.execute(q).mappings():
        a = dict(row)
        a["overdue"] = rules.is_overdue(a["follow_up_date"], a["done"])
        out.append(a)
    return out


def contact_timeline(conn: Connection, contact_id: int) -> list[dict]:
    """A contact's own activities, plus those of the deals where they are the main contact."""
    their_deals = select(deals.c.id).where(deals.c.contact_id == contact_id)
    return timeline(
        conn, or_(activities.c.contact_id == contact_id, activities.c.deal_id.in_(their_deals))
    )
