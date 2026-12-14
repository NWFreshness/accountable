from fastapi import APIRouter
from sqlalchemy import delete, func, insert, select, update

from ..auth import Me
from ..db import activities, contacts, deals, organizations
from ..models import ContactIn, ContactPatch
from ..queries import (
    Eng,
    changed,
    check_links,
    contact_timeline,
    deal_rows,
    get_or_404,
    with_people,
)

router = APIRouter(prefix="/contacts", tags=["contacts"])


def contact_rows(conn, *where) -> list[dict]:
    q = (
        with_people(
            select(contacts, organizations.c.name.label("organization_name")).select_from(
                contacts.outerjoin(organizations)
            ),
            contacts,
        )
        .where(*where)
        .order_by(contacts.c.name)
    )
    return [dict(r) for r in conn.execute(q).mappings()]


@router.get("")
def list_contacts(engine: Eng):
    with engine.connect() as conn:
        return contact_rows(conn)


@router.post("", status_code=201)
def create_contact(body: ContactIn, engine: Eng, me: Me):
    with engine.begin() as conn:
        values = body.values()
        values.setdefault("status", "lead")
        check_links(conn, values)
        id = conn.execute(
            insert(contacts)
            .values(**values, created_by=me.id, updated_by=me.id)
            .returning(contacts.c.id)
        ).scalar_one()
        return contact_rows(conn, contacts.c.id == id)[0]


@router.get("/{id}")
def get_contact(id: int, engine: Eng):
    with engine.connect() as conn:
        get_or_404(conn, contacts, id)
        c = contact_rows(conn, contacts.c.id == id)[0]
        c["deals"] = deal_rows(conn, deals.c.contact_id == id)
        c["timeline"] = contact_timeline(conn, id)
        return c


@router.patch("/{id}")
def update_contact(id: int, body: ContactPatch, engine: Eng, me: Me):
    with engine.begin() as conn:
        values = changed(get_or_404(conn, contacts, id), body.values())
        check_links(conn, values)
        if values:
            conn.execute(
                update(contacts).where(contacts.c.id == id).values(**values, updated_by=me.id)
            )
        return contact_rows(conn, contacts.c.id == id)[0]


@router.get("/{id}/delete-impact")
def contact_delete_impact(id: int, engine: Eng):
    with engine.connect() as conn:
        get_or_404(conn, contacts, id)
        return {
            "activities": conn.execute(
                select(func.count()).where(activities.c.contact_id == id)
            ).scalar(),
            "deals": conn.execute(select(func.count()).where(deals.c.contact_id == id)).scalar(),
        }


@router.delete("/{id}", status_code=204)
def delete_contact(id: int, engine: Eng):
    # Its activities go with it (CASCADE); deals stay with no main contact (SET NULL).
    with engine.begin() as conn:
        get_or_404(conn, contacts, id)
        conn.execute(delete(contacts).where(contacts.c.id == id))
