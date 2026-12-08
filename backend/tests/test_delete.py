def test_deleting_an_organization_keeps_its_contacts_and_deals(api):
    org = api.org()
    c = api.contact(organization_id=org["id"])
    d = api.deal(organization_id=org["id"])
    assert api.get(f"organizations/{org['id']}/delete-impact") == {"contacts": 1, "deals": 1}
    assert api.c.delete(f"/api/organizations/{org['id']}").status_code == 204
    assert api.get(f"contacts/{c['id']}")["organization_id"] is None
    assert api.get(f"deals/{d['id']}")["organization_id"] is None


def test_deleting_a_contact_deletes_its_activities_and_keeps_its_deals(api):
    c = api.contact()
    d = api.deal(contact_id=c["id"])
    api.activity(contact_id=c["id"])
    api.activity(contact_id=c["id"])
    on_deal = api.activity(deal_id=d["id"])
    assert api.get(f"contacts/{c['id']}/delete-impact") == {"activities": 2, "deals": 1}
    assert api.c.delete(f"/api/contacts/{c['id']}").status_code == 204
    deal = api.get(f"deals/{d['id']}")
    assert deal["contact_id"] is None
    # Activities logged on the deal belong to the deal and stay.
    assert [a["id"] for a in deal["timeline"]] == [on_deal["id"]]
    assert api.get("dashboard")["recent_activity"] == deal["timeline"]


def test_deleting_a_deal_deletes_its_activities_and_stage_changes(api):
    c = api.contact()
    d = api.deal(contact_id=c["id"])
    api.activity(deal_id=d["id"])
    api.move(d["id"], "Qualified", 0)
    assert api.get(f"deals/{d['id']}/delete-impact") == {"activities": 2}
    assert api.c.delete(f"/api/deals/{d['id']}").status_code == 204
    assert api.get(f"contacts/{c['id']}")["timeline"] == []
    assert api.get("dashboard")["recent_activity"] == []
