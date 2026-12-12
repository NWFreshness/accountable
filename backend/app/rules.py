"""Business rules: stage probabilities, late deals, overdue follow-ups, and what a stage change does."""

from datetime import date, datetime

from sqlalchemy import func, insert, select, update
from sqlalchemy.engine import Connection

from .db import activities, contacts, deals

STAGES = ["New", "Qualified", "Proposal", "Negotiation", "Won", "Lost"]
OPEN_STAGES = STAGES[:4]
PROBABILITY = {"New": 10, "Qualified": 25, "Proposal": 50, "Negotiation": 75, "Won": 100, "Lost": 0}
CLOSED_STAGES = ("Won", "Lost")
UPCOMING_DAYS = 7


# Tests replace these two to fix the date.
def today() -> date:
    return date.today()


def now() -> datetime:
    return datetime.now().replace(microsecond=0)


def is_late(stage: str, close_date: date | None) -> bool:
    return stage in OPEN_STAGES and close_date is not None and close_date < today()


def is_overdue(follow_up_date: date | None, done: bool) -> bool:
    return follow_up_date is not None and not done and follow_up_date < today()


def next_position(conn: Connection, stage: str) -> int:
    """The position at the bottom of a pipeline column."""
    top = conn.execute(select(func.max(deals.c.position)).where(deals.c.stage == stage)).scalar()
    return 0 if top is None else top + 1


def stage_change(
    conn: Connection,
    deal: dict,
    new_stage: str,
    sent_probability: int | None,
    close_date: date | None,
    contact_id: int | None,
    person_id: str,
) -> dict:
    """Side effects of moving a deal to another stage. Returns the column values to update.

    deal is the row before the change; close_date and contact_id are the values after the
    rest of the same edit is applied. person_id made the change, so the side effects are theirs.
    """
    changes = {"stage": new_stage}
    # A probability sent with the stage change, and different from the current one, was set by hand.
    if sent_probability is not None and sent_probability != deal["probability"]:
        changes["probability"] = sent_probability
    else:
        changes["probability"] = PROBABILITY[new_stage]
    if closing_date(new_stage, close_date) != close_date:
        changes["close_date"] = today()
    conn.execute(
        insert(activities).values(
            type="stage_change",
            description=f"Moved from {deal['stage']} to {new_stage}",
            happened_at=now(),
            done=False,
            deal_id=deal["id"],
            created_by=person_id,
            updated_by=person_id,
        )
    )
    if new_stage == "Won":
        make_customer(conn, contact_id, person_id)
    return changes


def closing_date(stage: str, close_date: date | None) -> date | None:
    """A Won or Lost deal's close date: an empty or future one becomes today (spec concern 4)."""
    if stage in CLOSED_STAGES and (close_date is None or close_date > today()):
        return today()
    return close_date


def make_customer(conn: Connection, contact_id: int | None, person_id: str) -> None:
    # A contact already a customer is not changed, so who last changed it stays.
    if contact_id is not None:
        conn.execute(
            update(contacts)
            .where(contacts.c.id == contact_id, contacts.c.status != "customer")
            .values(status="customer", updated_by=person_id)
        )
