from datetime import date

from backend.app.routes.dashboard import last_12_months


def test_last_12_months_ends_with_the_current_month():
    months = last_12_months(date(2026, 3, 15))
    assert months[0] == (2025, 4) and months[-1] == (2026, 3) and len(months) == 12


def test_open_pipeline_and_expected_revenue(api):
    api.deal(value=1000, stage="New")  # 10%
    api.deal(value=2000, stage="Negotiation")  # 75%
    api.deal(value=5000, stage="Won", close_date="2026-12-01")
    api.deal(value=7000, stage="Lost", close_date="2026-12-01")
    dash = api.get("dashboard")
    assert dash["open_pipeline"] == {"value": 3000, "count": 2}
    assert dash["expected_revenue"] == 1600
    assert [(s["stage"], s["count"], s["value"]) for s in dash["stages"]] == [
        ("New", 1, 1000),
        ("Qualified", 0, 0),
        ("Proposal", 0, 0),
        ("Negotiation", 1, 2000),
    ]


def test_won_by_month_covers_the_last_12_months(api):
    api.deal(value=100, stage="Won", close_date="2026-12-02")
    api.deal(value=200, stage="Won", close_date="2026-12-05")
    api.deal(value=300, stage="Won", close_date="2026-01-31")
    api.deal(value=999, stage="Won", close_date="2025-12-31")  # 12 months back: outside
    dash = api.get("dashboard")
    months = dash["months"]
    assert months[0]["month"] == "2026-01" and months[-1]["month"] == "2026-12"
    assert (months[-1]["revenue"], months[-1]["deals"]) == (300, 2)
    assert (months[0]["revenue"], months[0]["deals"]) == (300, 1)
    assert dash["won_12_months"] == {"value": 600, "count": 3}


def test_funnel_is_cumulative_and_leaves_lost_out(api):
    api.deal(value=100, stage="New")
    api.deal(value=200, stage="Proposal")
    api.deal(value=400, stage="Won", close_date="2026-11-01")
    api.deal(value=800, stage="Lost", close_date="2026-11-01")
    funnel = {f["stage"]: f["value"] for f in api.get("dashboard")["funnel"]}
    assert funnel == {"New": 700, "Qualified": 600, "Proposal": 600, "Negotiation": 400, "Won": 400}


def test_recent_activity_lists_the_10_latest(api):
    c = api.contact()
    for day in range(1, 13):
        api.activity(f"Day {day}", contact_id=c["id"], happened_at=f"2026-11-{day:02d}T09:00:00")
    recent = api.get("dashboard")["recent_activity"]
    assert [a["description"] for a in recent] == [f"Day {d}" for d in range(12, 2, -1)]


def test_follow_ups_overdue_first_then_next_7_days(api):
    c = api.contact()
    for desc, due, done in [
        ("Next week", "2026-12-15", False),
        ("Too far", "2026-12-16", False),
        ("Overdue", "2026-12-01", False),
        ("Done", "2026-12-02", True),
        ("Today", "2026-12-08", False),
    ]:
        api.activity(desc, contact_id=c["id"], follow_up_date=due, done=done)
    follow_ups = api.get("dashboard")["follow_ups"]
    assert [(a["description"], a["overdue"]) for a in follow_ups] == [
        ("Overdue", True),
        ("Today", False),
        ("Next week", False),
    ]


def test_dashboard_reflects_a_won_deal_and_a_new_follow_up(api):
    d = api.deal(value=900)
    api.patch(f"deals/{d['id']}", stage="Won")
    api.activity(deal_id=d["id"], follow_up_date="2026-12-09")
    dash = api.get("dashboard")
    assert dash["won_12_months"] == {"value": 900, "count": 1}
    assert len(dash["follow_ups"]) == 1


def test_funnel_counts_won_deals_of_any_date(api):
    api.deal(value=100, stage="New")
    api.deal(value=400, stage="Won", close_date="2024-03-01")
    funnel = {f["stage"]: f["value"] for f in api.get("dashboard")["funnel"]}
    assert funnel["New"] == 500 and funnel["Won"] == 400


def test_requests_for_another_host_are_refused(client):
    assert client.get("/api/health", headers={"host": "evil.example"}).status_code == 400
