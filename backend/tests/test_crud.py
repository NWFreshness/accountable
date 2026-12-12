import pytest
from fastapi.testclient import TestClient

from backend.app.main import app


def test_records_save_with_only_required_fields(api):
    org = api.org("Acme")
    assert org["website"] is None and org["industry"] is None
    contact = api.contact("Ada")
    assert contact["status"] == "lead" and contact["organization_id"] is None
    deal = api.deal("Deal", value=500)
    assert deal["stage"] == "New" and deal["contact_id"] is None and deal["close_date"] is None


@pytest.mark.parametrize(
    "path, body, field",
    [
        ("organizations", {}, "name"),
        ("organizations", {"name": "   "}, "name"),
        ("contacts", {"status": "lead"}, "name"),
        ("contacts", {"name": "Ada", "status": "friend"}, "status"),
        ("deals", {"value": 10}, "name"),
        ("deals", {"name": "D"}, "value"),
        ("deals", {"name": "D", "value": -1}, "value"),
        ("deals", {"name": "D", "value": 1, "stage": "Maybe"}, "stage"),
        ("deals", {"name": "D", "value": 1, "probability": 101}, "probability"),
    ],
)
def test_invalid_records_are_refused_with_the_field_named(client, path, body, field):
    r = client.post(f"/api/{path}", json=body)
    assert r.status_code == 422
    assert field in r.json()["detail"][0]["loc"]


def test_an_edit_cannot_clear_a_required_field(client, api):
    d = api.deal()
    assert client.patch(f"/api/deals/{d['id']}", json={"name": None}).status_code == 422


def test_links_to_missing_records_are_refused(client):
    r = client.post("/api/contacts", json={"name": "Ada", "organization_id": 42})
    assert r.status_code == 422
    assert r.json()["detail"][0]["loc"] == ["body", "organization_id"]


@pytest.mark.parametrize("path", ["organizations/9", "contacts/9", "deals/9"])
def test_unknown_ids_are_404(client, path):
    assert client.get(f"/api/{path}").status_code == 404
    assert client.patch(f"/api/{path}", json={}).status_code == 404
    assert client.delete(f"/api/{path}").status_code == 404


def test_lists_and_links(api):
    org = api.org("Acme", industry="Retail")
    c = api.contact("Ada", organization_id=org["id"], email="ada@acme.com")
    api.deal("Open", value=1000, organization_id=org["id"], contact_id=c["id"])
    api.deal("Won", value=500, stage="Won", organization_id=org["id"])
    [o] = api.get("organizations")
    assert (o["contact_count"], o["open_deal_count"], o["open_value"]) == (1, 1, 1000)
    [contact] = api.get("contacts")
    assert contact["organization_name"] == "Acme"
    deal = next(d for d in api.get("deals") if d["name"] == "Open")
    assert (deal["organization_name"], deal["contact_name"], deal["expected_revenue"]) == (
        "Acme",
        "Ada",
        100,
    )
    detail = api.get(f"organizations/{org['id']}")
    assert [x["name"] for x in detail["contacts"]] == ["Ada"]
    assert {x["name"] for x in detail["deals"]} == {"Open", "Won"}
    assert [x["name"] for x in api.get(f"contacts/{c['id']}")["deals"]] == ["Open"]


def test_changes_survive_a_restart(db_file, api):
    org = api.org("Before")
    api.patch(f"organizations/{org['id']}", name="After", website="after.com")
    d = api.deal()
    api.c.delete(f"/api/deals/{d['id']}")
    with TestClient(
        app, base_url="http://localhost", headers=api.c.headers
    ) as again:  # a new engine on the same file
        orgs = again.get("/api/organizations").json()
        assert [(o["name"], o["website"]) for o in orgs] == [("After", "after.com")]
        assert again.get("/api/deals").json() == []


def test_empty_optional_text_is_saved_as_null(api):
    org = api.org("Acme", website="")
    assert org["website"] is None


def test_unknown_activity_message_names_the_record(client):
    assert client.delete("/api/activities/999").json()["detail"] == "No activity with id 999"
