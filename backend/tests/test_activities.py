import pytest


@pytest.mark.parametrize("links", [{}, {"contact_id": "c", "deal_id": "d"}])
def test_activity_needs_exactly_one_record(client, api, links):
    c, d = api.contact(), api.deal()
    body = {
        "type": "note",
        "description": "x",
        **{k: (c if v == "c" else d)["id"] for k, v in links.items()},
    }
    assert client.post("/api/activities", json=body).status_code == 422


def test_activity_defaults(api):
    a = api.activity(contact_id=api.contact()["id"])
    assert a["happened_at"] == "2026-12-08T12:00:00"
    assert a["done"] is False and a["follow_up_date"] is None


def test_activity_can_be_edited_and_deleted(api):
    a = api.activity(contact_id=api.contact()["id"], follow_up_date="2026-12-01")
    assert a["overdue"] is True
    edited = api.patch(f"activities/{a['id']}", description="Emailed", type="email", done=True)
    assert (edited["description"], edited["type"], edited["overdue"]) == ("Emailed", "email", False)
    assert api.c.delete(f"/api/activities/{a['id']}").status_code == 204


def test_stage_changes_cannot_be_edited_or_deleted(client, api):
    d = api.deal()
    api.move(d["id"], "Proposal", 0)
    [entry] = api.get(f"deals/{d['id']}")["timeline"]
    assert (
        client.patch(f"/api/activities/{entry['id']}", json={"description": "x"}).status_code == 409
    )
    assert client.delete(f"/api/activities/{entry['id']}").status_code == 409


def test_contact_timeline_includes_their_deals_newest_first(api):
    c = api.contact()
    d = api.deal("Big deal", contact_id=c["id"])
    api.activity("Old call", contact_id=c["id"], happened_at="2026-12-01T09:00:00")
    api.activity("Deal email", type="email", deal_id=d["id"], happened_at="2026-12-03T09:00:00")
    api.activity("Newest note", type="note", contact_id=c["id"], happened_at="2026-12-05T09:00:00")
    timeline = api.get(f"contacts/{c['id']}")["timeline"]
    assert [a["description"] for a in timeline] == ["Newest note", "Deal email", "Old call"]
    assert timeline[1]["deal_name"] == "Big deal"


def test_changing_main_contact_moves_the_deal_history(api):
    first, second = api.contact("First"), api.contact("Second")
    d = api.deal(contact_id=first["id"])
    api.activity(deal_id=d["id"])
    api.patch(f"deals/{d['id']}", contact_id=second["id"])
    assert api.get(f"contacts/{first['id']}")["timeline"] == []
    assert len(api.get(f"contacts/{second['id']}")["timeline"]) == 1
