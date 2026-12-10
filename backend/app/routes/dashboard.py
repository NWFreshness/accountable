from datetime import date, timedelta

from fastapi import APIRouter
from sqlalchemy import select

from .. import rules
from ..db import activities, deals
from ..queries import Eng, timeline

router = APIRouter(tags=["dashboard"])


def last_12_months(today: date) -> list[tuple[int, int]]:
    """(year, month) for the current month and the 11 before it, oldest first."""
    months = []
    y, m = today.year, today.month
    for _ in range(12):
        months.append((y, m))
        y, m = (y - 1, 12) if m == 1 else (y, m - 1)
    return months[::-1]


@router.get("/dashboard")
def dashboard(engine: Eng):
    today = rules.today()
    months = last_12_months(today)
    with engine.connect() as conn:
        all_deals = [dict(r) for r in conn.execute(select(deals)).mappings()]
        open_deals = [d for d in all_deals if d["stage"] in rules.OPEN_STAGES]
        won = [
            d
            for d in all_deals
            if d["stage"] == "Won"
            and d["close_date"]
            and (d["close_date"].year, d["close_date"].month) in months
        ]

        def expected(ds):
            return sum(d["value"] * d["probability"] / 100 for d in ds)

        by_month = [
            {
                "month": f"{y}-{m:02d}",
                "revenue": sum(
                    d["value"]
                    for d in won
                    if (d["close_date"].year, d["close_date"].month) == (y, m)
                ),
                "deals": sum(
                    1 for d in won if (d["close_date"].year, d["close_date"].month) == (y, m)
                ),
            }
            for y, m in months
        ]
        stages = [
            {
                "stage": s,
                "count": sum(1 for d in open_deals if d["stage"] == s),
                "value": sum(d["value"] for d in open_deals if d["stage"] == s),
                "expected_revenue": expected([d for d in open_deals if d["stage"] == s]),
            }
            for s in rules.OPEN_STAGES
        ]
        # Cumulative: a deal counts in its stage and every stage before it. Every Won deal counts in
        # all; Lost deals are left out because where they were lost is not recorded.
        won_value = sum(d["value"] for d in won)
        all_won_value = sum(d["value"] for d in all_deals if d["stage"] == "Won")
        funnel = [
            {
                "stage": s,
                "value": sum(d["value"] for d in open_deals if d["stage"] in rules.OPEN_STAGES[i:])
                + all_won_value,
            }
            for i, s in enumerate(rules.OPEN_STAGES)
        ] + [{"stage": "Won", "value": all_won_value}]

        horizon = today + timedelta(days=rules.UPCOMING_DAYS)
        follow_ups = timeline(
            conn,
            activities.c.follow_up_date.is_not(None),
            activities.c.done.is_(False),
            activities.c.follow_up_date <= horizon,
        )
        follow_ups.sort(key=lambda a: (a["follow_up_date"], a["id"]))

        return {
            "today": today,
            "open_pipeline": {
                "value": sum(d["value"] for d in open_deals),
                "count": len(open_deals),
            },
            "expected_revenue": expected(open_deals),
            "won_12_months": {"value": won_value, "count": len(won)},
            "months": by_month,
            "stages": stages,
            "funnel": funnel,
            "follow_ups": follow_ups,
            "recent_activity": timeline(conn, limit=10),
        }
