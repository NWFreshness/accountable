from fastapi import APIRouter, HTTPException
from sqlalchemy import delete, insert, update

from .. import rules
from ..auth import Me
from ..db import activities
from ..models import ActivityIn, ActivityPatch
from ..queries import Eng, changed, check_links, get_or_404, timeline

router = APIRouter(prefix="/activities", tags=["activities"])


def _one(conn, id: int) -> dict:
    return timeline(conn, activities.c.id == id)[0]


def _editable(conn, id: int) -> dict:
    row = get_or_404(conn, activities, id)
    if row["type"] == "stage_change":
        raise HTTPException(409, "Stage changes are recorded by the app and cannot be changed")
    return row


@router.post("", status_code=201)
def create_activity(body: ActivityIn, engine: Eng, me: Me):
    values = body.values()
    if (values.get("contact_id") is None) == (values.get("deal_id") is None):
        raise HTTPException(
            422, [{"loc": ["body", "contact_id"], "msg": "Give either a contact or a deal"}]
        )
    values.setdefault("happened_at", None)
    values["happened_at"] = values["happened_at"] or rules.now()
    values.setdefault("done", False)
    with engine.begin() as conn:
        check_links(conn, values)
        id = conn.execute(
            insert(activities)
            .values(**values, created_by=me.id, updated_by=me.id)
            .returning(activities.c.id)
        ).scalar_one()
        return _one(conn, id)


@router.patch("/{id}")
def update_activity(id: int, body: ActivityPatch, engine: Eng, me: Me):
    with engine.begin() as conn:
        if values := changed(_editable(conn, id), body.values()):
            conn.execute(
                update(activities).where(activities.c.id == id).values(**values, updated_by=me.id)
            )
        return _one(conn, id)


@router.delete("/{id}", status_code=204)
def delete_activity(id: int, engine: Eng):
    with engine.begin() as conn:
        _editable(conn, id)
        conn.execute(delete(activities).where(activities.c.id == id))
