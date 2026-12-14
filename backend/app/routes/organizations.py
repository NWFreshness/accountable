from fastapi import APIRouter
from sqlalchemy import delete, func, insert, select, update

from .. import rules
from ..auth import Me
from ..db import contacts, deals, organizations
from ..models import OrganizationIn, OrganizationPatch
from ..queries import Eng, changed, deal_rows, get_or_404, with_people

router = APIRouter(prefix="/organizations", tags=["organizations"])


def _rows(conn, table, *where) -> list[dict]:
    q = with_people(select(table), table).where(*where).order_by(table.c.name)
    return [dict(r) for r in conn.execute(q).mappings()]


def _one(conn, id: int) -> dict:
    get_or_404(conn, organizations, id)
    return _rows(conn, organizations, organizations.c.id == id)[0]


@router.get("")
def list_organizations(engine: Eng):
    with engine.connect() as conn:
        n_contacts = dict(
            conn.execute(
                select(contacts.c.organization_id, func.count()).group_by(
                    contacts.c.organization_id
                )
            ).all()
        )
        open_deals = {
            org: (n, total)
            for org, n, total in conn.execute(
                select(deals.c.organization_id, func.count(), func.sum(deals.c.value))
                .where(deals.c.stage.in_(rules.OPEN_STAGES))
                .group_by(deals.c.organization_id)
            )
        }
        out = []
        for o in _rows(conn, organizations):
            o["contact_count"] = n_contacts.get(o["id"], 0)
            o["open_deal_count"], o["open_value"] = open_deals.get(o["id"], (0, 0))
            out.append(o)
        return out


@router.post("", status_code=201)
def create_organization(body: OrganizationIn, engine: Eng, me: Me):
    with engine.begin() as conn:
        values = body.values()
        id = conn.execute(
            insert(organizations)
            .values(**values, created_by=me.id, updated_by=me.id)
            .returning(organizations.c.id)
        ).scalar_one()
        return _one(conn, id)


@router.get("/{id}")
def get_organization(id: int, engine: Eng):
    with engine.connect() as conn:
        o = _one(conn, id)
        o["contacts"] = _rows(conn, contacts, contacts.c.organization_id == id)
        o["deals"] = deal_rows(conn, deals.c.organization_id == id)
        return o


@router.patch("/{id}")
def update_organization(id: int, body: OrganizationPatch, engine: Eng, me: Me):
    with engine.begin() as conn:
        if values := changed(get_or_404(conn, organizations, id), body.values()):
            conn.execute(
                update(organizations)
                .where(organizations.c.id == id)
                .values(**values, updated_by=me.id)
            )
        return _one(conn, id)


@router.get("/{id}/delete-impact")
def organization_delete_impact(id: int, engine: Eng):
    with engine.connect() as conn:
        get_or_404(conn, organizations, id)
        return {
            "contacts": conn.execute(
                select(func.count()).where(contacts.c.organization_id == id)
            ).scalar(),
            "deals": conn.execute(
                select(func.count()).where(deals.c.organization_id == id)
            ).scalar(),
        }


@router.delete("/{id}", status_code=204)
def delete_organization(id: int, engine: Eng):
    # Its contacts and deals are kept with no organization: ON DELETE SET NULL.
    with engine.begin() as conn:
        get_or_404(conn, organizations, id)
        conn.execute(delete(organizations).where(organizations.c.id == id))
