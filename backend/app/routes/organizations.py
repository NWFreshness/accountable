from fastapi import APIRouter
from sqlalchemy import delete, func, insert, select, update

from .. import rules
from ..db import contacts, deals, organizations
from ..models import OrganizationIn, OrganizationPatch
from ..queries import Eng, deal_rows, get_or_404

router = APIRouter(prefix="/organizations", tags=["organizations"])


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
        for row in conn.execute(select(organizations).order_by(organizations.c.name)).mappings():
            o = dict(row)
            o["contact_count"] = n_contacts.get(o["id"], 0)
            o["open_deal_count"], o["open_value"] = open_deals.get(o["id"], (0, 0))
            out.append(o)
        return out


@router.post("", status_code=201)
def create_organization(body: OrganizationIn, engine: Eng):
    with engine.begin() as conn:
        id = conn.execute(insert(organizations).values(**body.values())).lastrowid
        return get_or_404(conn, organizations, id)


@router.get("/{id}")
def get_organization(id: int, engine: Eng):
    with engine.connect() as conn:
        o = get_or_404(conn, organizations, id)
        o["contacts"] = [
            dict(r)
            for r in conn.execute(
                select(contacts).where(contacts.c.organization_id == id).order_by(contacts.c.name)
            ).mappings()
        ]
        o["deals"] = deal_rows(conn, deals.c.organization_id == id)
        return o


@router.patch("/{id}")
def update_organization(id: int, body: OrganizationPatch, engine: Eng):
    with engine.begin() as conn:
        get_or_404(conn, organizations, id)
        if values := body.values():
            conn.execute(update(organizations).where(organizations.c.id == id).values(**values))
        return get_or_404(conn, organizations, id)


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
