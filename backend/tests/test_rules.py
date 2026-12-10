from datetime import date

import pytest

from backend.app import rules


@pytest.mark.parametrize(
    "stage, probability",
    [
        ("New", 10),
        ("Qualified", 25),
        ("Proposal", 50),
        ("Negotiation", 75),
        ("Won", 100),
        ("Lost", 0),
    ],
)
def test_usual_probability(stage, probability):
    assert rules.PROBABILITY[stage] == probability


def test_new_deal_takes_its_stage_probability(api):
    assert api.deal(stage="Proposal")["probability"] == 50
    assert api.deal()["probability"] == 10


def test_new_deal_keeps_a_given_probability(api):
    assert api.deal(stage="Proposal", probability=65)["probability"] == 65


def test_stage_change_sets_new_stage_probability(api):
    d = api.deal(stage="Qualified", probability=40)
    assert api.patch(f"deals/{d['id']}", stage="Negotiation")["probability"] == 75


def test_stage_change_with_a_different_probability_keeps_it(api):
    d = api.deal(stage="Qualified")
    assert api.patch(f"deals/{d['id']}", stage="Proposal", probability=60)["probability"] == 60


def test_stage_change_with_the_same_probability_takes_the_new_default(api):
    # The edit form sends every field, so an unchanged probability is not a hand-set one.
    d = api.deal(stage="Qualified")
    assert api.patch(f"deals/{d['id']}", stage="Proposal", probability=25)["probability"] == 50


def test_hand_set_probability_survives_other_edits(api):
    d = api.deal(stage="Proposal", probability=65)
    assert api.patch(f"deals/{d['id']}", name="Renamed", value=5)["probability"] == 65


@pytest.mark.parametrize(
    "stage, close, late",
    [
        ("Proposal", date(2026, 12, 7), True),
        ("Proposal", date(2026, 12, 8), False),
        ("Proposal", None, False),
        ("Won", date(2026, 1, 1), False),
        ("Lost", date(2026, 1, 1), False),
    ],
)
def test_late(stage, close, late):
    assert rules.is_late(stage, close) is late


@pytest.mark.parametrize(
    "follow_up, done, overdue",
    [
        (date(2026, 12, 7), False, True),
        (date(2026, 12, 7), True, False),
        (date(2026, 12, 8), False, False),
        (None, False, False),
    ],
)
def test_overdue(follow_up, done, overdue):
    assert rules.is_overdue(follow_up, done) is overdue


def test_late_flag_in_api(api):
    assert api.deal(close_date="2026-12-01")["late"] is True
    assert api.deal(close_date="2026-12-20")["late"] is False
