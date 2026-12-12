"""GET /api/search: by part of a name, any case, the same on every database (decision 25, R46)."""

import pytest

EMPTY = {"organizations": [], "contacts": [], "deals": []}


def names(result: dict) -> dict:
    return {kind: [r["name"] for r in rows] for kind, rows in result.items()}


@pytest.mark.parametrize("q", ["Glo", "obe", "ex"])
def test_finds_each_kind_by_start_middle_and_end(api, q):
    org = api.org("Globex")
    api.contact("Globex Contact")
    api.deal("Globex deal")
    api.org("Initech")
    assert names(api.get(f"search?q={q}")) == {
        "organizations": ["Globex"],
        "contacts": ["Globex Contact"],
        "deals": ["Globex deal"],
    }
    assert api.get(f"search?q={q}")["organizations"] == [{"id": org["id"], "name": "Globex"}]


@pytest.mark.parametrize("q", ["acme", "ACME", "aCmE"])
def test_ignores_case(api, q):
    api.org("Acme")
    assert names(api.get(f"search?q={q}"))["organizations"] == ["Acme"]


def test_accented_letters_ignore_case(api):
    api.org("ÉCOLE")
    assert names(api.get("search?q=é"))["organizations"] == ["ÉCOLE"]


def test_percent_and_underscore_match_only_themselves(api):
    api.org("100% Cotton")
    api.org("snake_case")
    api.org("Plain")
    assert names(api.get("search?q=%25"))["organizations"] == ["100% Cotton"]
    assert names(api.get("search?q=_"))["organizations"] == ["snake_case"]


def test_spaces_at_either_end_are_ignored(api):
    api.org("Acme")
    assert names(api.get("search?q=%20%20acme%20"))["organizations"] == ["Acme"]


@pytest.mark.parametrize("q", ["", "%20%20%20"])
def test_empty_or_blank_gives_three_empty_lists(api, q):
    api.org("Acme")
    assert api.get(f"search?q={q}") == EMPTY


def test_missing_q_gives_three_empty_lists(api):
    api.org("Acme")
    assert api.get("search") == EMPTY


def test_at_most_five_per_group_sorted_by_name(api):
    for n in ["Fox f", "fox B", "Fox a", "fox E", "Fox d", "fox C", "Fox g"]:
        api.org(n)
    assert names(api.get("search?q=fox"))["organizations"] == [
        "Fox a",
        "fox B",
        "fox C",
        "Fox d",
        "fox E",
    ]


def test_contact_carries_organization_and_deal_its_organization_and_stage(api):
    org = api.org("Acme")
    c = api.contact("Ada", organization_id=org["id"])
    d = api.deal("Ada's deal", organization_id=org["id"], stage="Proposal")
    lone = api.contact("Adam")
    result = api.get("search?q=ada")
    assert result["contacts"] == [
        {"id": c["id"], "name": "Ada", "organization": "Acme"},
        {"id": lone["id"], "name": "Adam", "organization": None},
    ]
    assert result["deals"] == [
        {"id": d["id"], "name": "Ada's deal", "organization": "Acme", "stage": "Proposal"}
    ]


def test_needs_a_token(anon_client):
    assert anon_client.get("/api/search?q=a").status_code == 401
