from fastapi import APIRouter
from sqlalchemy import delete, func, insert, select, update

from .. import rules
from ..auth import Me
from ..db import activities, deals
from ..models import DealIn, DealPatch, Move
from ..queries import Eng, changed, check_links, deal_row, deal_rows, get_or_404, timeline

router = APIRouter(prefix="/deals", tags=["deals"])


@router.get("")
def list_deals(engine: Eng):
    with engine.connect() as conn:
        return deal_rows(conn)


@router.post("", status_code=201)
def create_deal(body: DealIn, engine: Eng, me: Me):
    with engine.begin() as conn:
        values = body.values()
        values.setdefault("stage", "New")
        if values.get("probability") is None:
            values["probability"] = rules.PROBABILITY[values["stage"]]
        check_links(conn, values)
        # A deal created as Won or Lost follows the same rules as one moved there.
        values["close_date"] = rules.closing_date(values["stage"], values.get("close_date"))
        if values["stage"] == "Won":
            rules.make_customer(conn, values.get("contact_id"), me.id)
        values["position"] = rules.next_position(conn, values["stage"])
        id = conn.execute(
            insert(deals).values(**values, created_by=me.id, updated_by=me.id).returning(deals.c.id)
        ).scalar_one()
        return deal_row(conn, id)


@router.get("/{id}")
def get_deal(id: int, engine: Eng):
    with engine.connect() as conn:
        d = deal_row(conn, id)
        d["timeline"] = timeline(conn, activities.c.deal_id == id)
        return d


@router.patch("/{id}")
def update_deal(id: int, body: DealPatch, engine: Eng, me: Me):
    with engine.begin() as conn:
        deal = get_or_404(conn, deals, id)
        values = body.values()
        check_links(conn, values)
        new_stage = values.get("stage", deal["stage"])
        if new_stage != deal["stage"]:
            values.update(
                rules.stage_change(
                    conn,
                    deal,
                    new_stage,
                    values.get("probability"),
                    values.get("close_date", deal["close_date"]),
                    values.get("contact_id", deal["contact_id"]),
                    me.id,
                )
            )
            values["position"] = rules.next_position(conn, new_stage)
        else:
            if "close_date" in values:
                # A deal already closed keeps a close date no later than today.
                values["close_date"] = rules.closing_date(new_stage, values["close_date"])
            if (
                new_stage == "Won"
                and values.get("contact_id", deal["contact_id"]) != deal["contact_id"]
            ):
                # A won deal's new main contact is a customer too, as if the deal were won with them.
                rules.make_customer(conn, values["contact_id"], me.id)
        if values := changed(deal, values):
            conn.execute(update(deals).where(deals.c.id == id).values(**values, updated_by=me.id))
        return deal_row(conn, id)


@router.post("/{id}/move")
def move_deal(id: int, body: Move, engine: Eng, me: Me):
    """Put a deal at an index in a pipeline column, and renumber the columns it left and joined."""
    with engine.begin() as conn:
        deal = get_or_404(conn, deals, id)
        if body.stage != deal["stage"]:
            changes = rules.stage_change(
                conn, deal, body.stage, None, deal["close_date"], deal["contact_id"], me.id
            )
            conn.execute(update(deals).where(deals.c.id == id).values(**changes))
            _renumber(conn, deal["stage"], [])
        column = [
            r.id
            for r in conn.execute(
                select(deals.c.id)
                .where(deals.c.stage == body.stage, deals.c.id != id)
                .order_by(deals.c.position, deals.c.id)
            )
        ]
        column.insert(min(body.index, len(column)), id)
        _renumber(conn, body.stage, column)
        conn.execute(update(deals).where(deals.c.id == id).values(updated_by=me.id))
        return deal_rows(conn, deals.c.stage.in_({deal["stage"], body.stage}))


def _renumber(conn, stage: str, ids: list[int]) -> None:
    """Give the deals in a column positions 0, 1, 2... in the given order (current order if empty)."""
    if not ids:
        ids = [
            r.id
            for r in conn.execute(
                select(deals.c.id)
                .where(deals.c.stage == stage)
                .order_by(deals.c.position, deals.c.id)
            )
        ]
    for position, deal_id in enumerate(ids):
        conn.execute(update(deals).where(deals.c.id == deal_id).values(position=position))


@router.get("/{id}/delete-impact")
def deal_delete_impact(id: int, engine: Eng):
    with engine.connect() as conn:
        get_or_404(conn, deals, id)
        return {
            "activities": conn.execute(
                select(func.count()).where(activities.c.deal_id == id)
            ).scalar()
        }


@router.delete("/{id}", status_code=204)
def delete_deal(id: int, engine: Eng):
    # Its activities, stage changes included, go with it: ON DELETE CASCADE.
    with engine.begin() as conn:
        get_or_404(conn, deals, id)
        conn.execute(delete(deals).where(deals.c.id == id))
