def stage_entries(api, deal_id):
    return [
        a["description"]
        for a in api.get(f"deals/{deal_id}")["timeline"]
        if a["type"] == "stage_change"
    ]


def test_stage_change_adds_one_timeline_entry(api):
    d = api.deal(stage="Proposal")
    api.patch(f"deals/{d['id']}", stage="Negotiation")
    assert stage_entries(api, d["id"]) == ["Moved from Proposal to Negotiation"]


def test_edit_without_stage_change_adds_no_entry(api):
    d = api.deal(stage="Proposal")
    api.patch(f"deals/{d['id']}", stage="Proposal", name="Same stage")
    assert stage_entries(api, d["id"]) == []


def test_won_makes_main_contact_a_customer(api):
    c = api.contact(status="lead")
    d = api.deal(contact_id=c["id"])
    api.patch(f"deals/{d['id']}", stage="Won")
    assert api.get(f"contacts/{c['id']}")["status"] == "customer"


def test_leaving_won_keeps_the_contact_a_customer(api):
    c = api.contact(status="qualified")
    d = api.deal(contact_id=c["id"])
    api.patch(f"deals/{d['id']}", stage="Won")
    api.patch(f"deals/{d['id']}", stage="Negotiation")
    assert api.get(f"contacts/{c['id']}")["status"] == "customer"


def test_won_without_main_contact_succeeds(api):
    d = api.deal()
    assert api.patch(f"deals/{d['id']}", stage="Won")["stage"] == "Won"


def test_other_stages_do_not_change_contact_status(api):
    c = api.contact(status="lead")
    d = api.deal(contact_id=c["id"])
    api.patch(f"deals/{d['id']}", stage="Negotiation")
    api.patch(f"deals/{d['id']}", stage="Lost")
    assert api.get(f"contacts/{c['id']}")["status"] == "lead"


def test_won_sets_empty_close_date_to_today(api):
    d = api.deal()
    assert api.patch(f"deals/{d['id']}", stage="Won")["close_date"] == "2026-12-08"


def test_lost_sets_future_close_date_to_today(api):
    d = api.deal(close_date="2027-02-01")
    assert api.patch(f"deals/{d['id']}", stage="Lost")["close_date"] == "2026-12-08"


def test_won_keeps_a_past_close_date(api):
    d = api.deal(close_date="2026-11-20")
    assert api.patch(f"deals/{d['id']}", stage="Won")["close_date"] == "2026-11-20"


def test_move_and_edit_have_the_same_side_effects(api):
    c1, c2 = api.contact("One"), api.contact("Two")
    by_edit = api.deal("By edit", contact_id=c1["id"])
    by_move = api.deal("By move", contact_id=c2["id"])
    api.patch(f"deals/{by_edit['id']}", stage="Won")
    api.move(by_move["id"], "Won", 0)
    a, b = api.get(f"deals/{by_edit['id']}"), api.get(f"deals/{by_move['id']}")
    for field in ("stage", "probability", "close_date"):
        assert a[field] == b[field]
    assert (
        stage_entries(api, by_edit["id"])
        == stage_entries(api, by_move["id"])
        == ["Moved from New to Won"]
    )
    assert api.get(f"contacts/{c2['id']}")["status"] == "customer"


def test_a_deal_created_as_won_gets_todays_close_date_and_a_customer(api):
    c = api.contact(status="lead")
    d = api.deal(stage="Won", contact_id=c["id"])
    assert d["close_date"] == "2026-12-08"
    assert api.get(f"contacts/{c['id']}")["status"] == "customer"


def test_a_deal_created_as_lost_with_a_future_date_closes_today(api):
    assert api.deal(stage="Lost", close_date="2027-02-01")["close_date"] == "2026-12-08"


def test_a_deal_created_open_keeps_its_dates_and_contact_status(api):
    c = api.contact(status="lead")
    d = api.deal(stage="Proposal", close_date="2027-02-01", contact_id=c["id"])
    assert d["close_date"] == "2027-02-01"
    assert api.get(f"contacts/{c['id']}")["status"] == "lead"


def test_a_closed_deal_cannot_be_given_a_future_or_empty_close_date(api):
    d = api.deal(stage="Won", close_date="2026-11-20")
    assert api.patch(f"deals/{d['id']}", close_date="2027-06-01")["close_date"] == "2026-12-08"
    assert api.patch(f"deals/{d['id']}", close_date=None)["close_date"] == "2026-12-08"
    assert api.patch(f"deals/{d['id']}", close_date="2026-10-01")["close_date"] == "2026-10-01"


def test_a_won_deals_new_main_contact_becomes_a_customer(api):
    old, new = api.contact("Old", status="lead"), api.contact("New", status="lead")
    d = api.deal(stage="Won", contact_id=old["id"])
    api.patch(f"contacts/{old['id']}", status="qualified")  # set by hand after the win
    api.patch(f"deals/{d['id']}", contact_id=new["id"])
    assert api.get(f"contacts/{new['id']}")["status"] == "customer"
    assert api.get(f"contacts/{old['id']}")["status"] == "qualified"


def test_editing_a_won_deal_without_changing_its_contact_leaves_their_status(api):
    c = api.contact(status="lead")
    d = api.deal(stage="Won", contact_id=c["id"])
    api.patch(f"contacts/{c['id']}", status="qualified")
    api.patch(f"deals/{d['id']}", value=5, contact_id=c["id"])
    assert api.get(f"contacts/{c['id']}")["status"] == "qualified"
