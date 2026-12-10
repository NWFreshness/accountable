def test_new_deal_goes_to_the_bottom_of_its_column(api):
    for name in ("A", "B", "C"):
        api.deal(name, stage="Proposal")
    assert api.column("Proposal") == ["A", "B", "C"]


def test_move_within_a_column(api):
    _a, _b, c = (api.deal(n, stage="Proposal") for n in "ABC")
    api.move(c["id"], "Proposal", 0)
    assert api.column("Proposal") == ["C", "A", "B"]
    api.move(c["id"], "Proposal", 1)
    assert api.column("Proposal") == ["A", "C", "B"]
    positions = sorted(d["position"] for d in api.get("deals"))
    assert positions == [0, 1, 2]


def test_move_across_columns_renumbers_both(api):
    for n in "ABC":
        api.deal(n, stage="New")
    x = api.deal("X", stage="Proposal")
    api.deal("Y", stage="Proposal")
    b = next(d for d in api.get("deals") if d["name"] == "B")
    api.move(b["id"], "Proposal", 1)
    assert api.column("New") == ["A", "C"]
    assert api.column("Proposal") == ["X", "B", "Y"]
    deals = api.get("deals")
    assert sorted(d["position"] for d in deals if d["stage"] == "New") == [0, 1]
    assert sorted(d["position"] for d in deals if d["stage"] == "Proposal") == [0, 1, 2]
    assert api.get(f"deals/{x['id']}")["stage"] == "Proposal"


def test_move_to_an_index_past_the_end_puts_it_last(api):
    api.deal("A", stage="Won")
    b = api.deal("B")
    api.move(b["id"], "Won", 99)
    assert api.column("Won") == ["A", "B"]


def test_move_sets_the_new_stage_probability(api):
    d = api.deal(stage="New", probability=33)
    api.move(d["id"], "Negotiation", 0)
    assert api.get(f"deals/{d['id']}")["probability"] == 75


def test_move_within_a_column_keeps_a_hand_set_probability(api):
    d = api.deal(stage="Proposal", probability=65)
    api.deal(stage="Proposal")
    api.move(d["id"], "Proposal", 1)
    assert api.get(f"deals/{d['id']}")["probability"] == 65


def test_edit_to_a_new_stage_puts_the_deal_at_the_bottom(api):
    api.deal("A", stage="Proposal")
    b = api.deal("B")
    api.patch(f"deals/{b['id']}", stage="Proposal")
    assert api.column("Proposal") == ["A", "B"]


def test_move_rejects_unknown_stage_and_deal(client, api):
    d = api.deal()
    assert (
        client.post(f"/api/deals/{d['id']}/move", json={"stage": "Maybe", "index": 0}).status_code
        == 422
    )
    assert client.post("/api/deals/999/move", json={"stage": "New", "index": 0}).status_code == 404
