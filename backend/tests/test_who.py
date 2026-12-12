"""Who added each record and who last changed it (decision 24)."""

import pytest

from backend.app import auth, seed
from backend.app.main import app

from .conftest import Api

BEN = auth.TEST_PEOPLE["ben@example.test"]
ANA_NAME = "Ana Ruiz"
BEN_NAME = "ben@example.test"  # Ben has no display name, so he shows by email


@pytest.fixture
def ben(client_as):
    return Api(client_as(BEN))


def who(record):
    return record["created_by"], record["updated_by"]


def test_creating_each_kind_of_record_names_the_creator(api):
    org = api.org()
    contact = api.contact(organization_id=org["id"])
    deal = api.deal(organization_id=org["id"], contact_id=contact["id"])
    activity = api.activity(deal_id=deal["id"])
    for record in (org, contact, deal, activity):
        assert who(record) == (ANA_NAME, ANA_NAME)
    assert who(api.get(f"organizations/{org['id']}")) == (ANA_NAME, ANA_NAME)
    assert who(api.get(f"contacts/{contact['id']}")) == (ANA_NAME, ANA_NAME)
    assert who(api.get(f"deals/{deal['id']}")) == (ANA_NAME, ANA_NAME)
    assert who(api.get("organizations")[0]) == (ANA_NAME, ANA_NAME)
    assert who(api.get("contacts")[0]) == (ANA_NAME, ANA_NAME)
    assert who(api.get("deals")[0]) == (ANA_NAME, ANA_NAME)
    detail = api.get(f"organizations/{org['id']}")
    assert who(detail["contacts"][0]) == (ANA_NAME, ANA_NAME)
    assert who(detail["deals"][0]) == (ANA_NAME, ANA_NAME)


def test_an_edit_by_ben_changes_last_changed_and_keeps_added(api, ben):
    org = api.org()
    contact = api.contact()
    deal = api.deal()
    activity = api.activity(contact_id=contact["id"])
    assert who(ben.patch(f"organizations/{org['id']}", name="Renamed")) == (ANA_NAME, BEN_NAME)
    assert who(ben.patch(f"contacts/{contact['id']}", phone="123")) == (ANA_NAME, BEN_NAME)
    assert who(ben.patch(f"deals/{deal['id']}", value=5)) == (ANA_NAME, BEN_NAME)
    assert who(ben.patch(f"activities/{activity['id']}", description="Again")) == (
        ANA_NAME,
        BEN_NAME,
    )


def test_a_move_changes_only_the_moved_deal(api, ben):
    first = api.deal("First")
    second = api.deal("Second")
    moved = {d["name"]: d for d in ben.move(second["id"], "New", 0)}
    assert who(moved["Second"]) == (ANA_NAME, BEN_NAME)
    assert who(moved["First"]) == (ANA_NAME, ANA_NAME)
    assert moved["First"]["position"] != first["position"]


def test_ticking_a_follow_up_done_changes_the_activity(api, ben):
    a = api.activity(contact_id=api.contact()["id"], follow_up_date="2026-12-20")
    assert who(ben.patch(f"activities/{a['id']}", done=True)) == (ANA_NAME, BEN_NAME)


@pytest.mark.parametrize("how", ["edit", "move"])
def test_a_stage_change_is_by_the_mover(api, ben, how):
    contact = api.contact()
    deal = api.deal(contact_id=contact["id"])
    if how == "edit":
        ben.patch(f"deals/{deal['id']}", stage="Won")
    else:
        ben.move(deal["id"], "Won", 0)
    [entry] = api.get(f"deals/{deal['id']}")["timeline"]
    assert entry["type"] == "stage_change"
    assert who(entry) == (BEN_NAME, BEN_NAME)
    assert who(api.get(f"contacts/{contact['id']}")) == (ANA_NAME, BEN_NAME)


def test_a_contact_already_a_customer_is_not_changed_by_a_win(api, ben):
    contact = api.contact(status="customer")
    deal = api.deal(contact_id=contact["id"])
    ben.patch(f"deals/{deal['id']}", stage="Won")
    assert who(api.get(f"contacts/{contact['id']}")) == (ANA_NAME, ANA_NAME)


def test_sample_data_names_nobody(api):
    seed.seed(app.state.engine)
    records = api.get("organizations") + api.get("contacts") + api.get("deals")
    records += api.get("dashboard")["recent_activity"]
    assert records and {who(r) for r in records} == {(None, None)}


def test_timelines_and_recent_activity_carry_the_names(api, ben):
    contact = api.contact()
    deal = api.deal(contact_id=contact["id"])
    api.activity(contact_id=contact["id"])
    ben.activity(deal_id=deal["id"], follow_up_date="2026-12-10")
    expected = {("call", ANA_NAME), ("call", BEN_NAME)}
    by = {(e["type"], e["created_by"]) for e in api.get(f"contacts/{contact['id']}")["timeline"]}
    assert by == expected
    [entry] = api.get(f"deals/{deal['id']}")["timeline"]
    assert entry["created_by"] == BEN_NAME
    dash = api.get("dashboard")
    assert {(e["type"], e["created_by"]) for e in dash["recent_activity"]} == expected
    assert [e["created_by"] for e in dash["follow_ups"]] == [BEN_NAME]


@pytest.mark.parametrize("field", ["created_by", "updated_by"])
def test_a_request_cannot_set_who(api, field):
    assert (
        api.c.post("/api/organizations", json={"name": "X", field: "user-ben"}).status_code == 422
    )
    org = api.org()
    r = api.c.patch(f"/api/organizations/{org['id']}", json={field: "user-ben"})
    assert r.status_code == 422
    assert who(api.get(f"organizations/{org['id']}")) == (ANA_NAME, ANA_NAME)


def test_a_save_that_changes_nothing_keeps_last_changed(api, ben):
    org = api.org(website="acme.com")
    contact = api.contact(organization_id=org["id"])
    deal = api.deal(close_date="2026-12-20", contact_id=contact["id"])
    activity = api.activity(contact_id=contact["id"], happened_at="2026-12-01T09:00:00")
    same = {
        f"organizations/{org['id']}": {"name": "Acme", "website": "acme.com"},
        f"contacts/{contact['id']}": {"name": "Ada", "status": "lead"},
        f"deals/{deal['id']}": {"stage": "New", "value": 1000, "close_date": "2026-12-20"},
        f"activities/{activity['id']}": {"type": "call", "happened_at": "2026-12-01T09:00:00"},
    }
    for path, body in same.items():
        assert who(ben.patch(path, **body)) == (ANA_NAME, ANA_NAME), path
