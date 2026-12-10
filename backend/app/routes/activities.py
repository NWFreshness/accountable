from fastapi import APIRouter, HTTPException
from sqlalchemy import delete, insert, update

from .. import rules
from ..db import activities
from ..models import ActivityIn, ActivityPatch
from ..queries import Eng, check_links, get_or_404, timeline

router = APIRouter(prefix="/activities", tags=["activities"])


def _one(conn, id: int) -> dict:
    return timeline(conn, activities.c.id == id)[0]


def _editable(conn, id: int) -> None:
    if get_or_404(conn, activities, id)["type"] == "stage_change":
        raise HTTPException(409, "Stage changes are recorded by the app and cannot be changed")


@router.post("", status_code=201)
def create_activity(body: ActivityIn, engine: Eng):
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
        id = conn.execute(insert(activities).values(**values)).lastrowid
        return _one(conn, id)


@router.patch("/{id}")
def update_activity(id: int, body: ActivityPatch, engine: Eng):
    with engine.begin() as conn:
        _editable(conn, id)
        if values := body.values():
            conn.execute(update(activities).where(activities.c.id == id).values(**values))
        return _one(conn, id)


@router.delete("/{id}", status_code=204)
def delete_activity(id: int, engine: Eng):
    with engine.begin() as conn:
        _editable(conn, id)
        conn.execute(delete(activities).where(activities.c.id == id))
