import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select

from backend.app import rules, seed
from backend.app.auth import sign_test_token
from backend.app.db import activities, contacts, deals, make_engine, organizations, users
from backend.app.main import app
from backend.tests.conftest import ANA, bearer


def test_a_new_database_is_seeded_on_start(tmp_path, monkeypatch):
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{tmp_path / 'new.db'}")
    token = sign_test_token(ANA)
    with TestClient(app, base_url="http://localhost", headers=bearer(token)) as c:
        assert len(c.get("/api/organizations").json()) >= 12


def test_sample_data_has_every_case(tmp_path):
    engine = make_engine(f"sqlite:///{tmp_path / 's.db'}")
    with engine.connect() as conn:
        orgs = conn.execute(select(organizations)).mappings().all()
        assert len(orgs) >= 12 and len({o["industry"] for o in orgs}) >= 6
        statuses = [r.status for r in conn.execute(select(contacts.c.status))]
        assert len(statuses) >= 40 and set(statuses) == {"lead", "qualified", "customer"}
        all_deals = conn.execute(select(deals)).mappings().all()
        assert len(all_deals) >= 40 and {d["stage"] for d in all_deals} == set(rules.STAGES)
        won = [d for d in all_deals if d["stage"] == "Won"]
        assert len(won) >= 15 and len({d["close_date"].month for d in won}) >= 10
        assert sum(d["stage"] == "Lost" for d in all_deals) >= 5
        assert sum(rules.is_late(d["stage"], d["close_date"]) for d in all_deals) >= 4
        assert conn.execute(select(func.count()).select_from(activities)).scalar_one() >= 80
        follow_ups = (
            conn.execute(
                select(activities.c.follow_up_date).where(
                    activities.c.follow_up_date.is_not(None), ~activities.c.done
                )
            )
            .scalars()
            .all()
        )
        today = rules.today()
        assert sum(f < today for f in follow_ups) >= 3
        assert sum(0 <= (f - today).days <= 7 for f in follow_ups) >= 5
        # Every won deal's contact is a customer, as the stage rule would have made them.
        customer_ids = {
            r.id for r in conn.execute(select(contacts.c.id).where(contacts.c.status == "customer"))
        }
        assert all(d["contact_id"] in customer_ids for d in won)


def test_seed_asks_first_and_does_nothing_without_yes(db_file, monkeypatch, capsys):
    monkeypatch.setattr("builtins.input", lambda _prompt: "n")
    assert seed.main([]) == 0
    assert "Nothing changed" in capsys.readouterr().out
    with make_engine(f"sqlite:///{db_file}").connect() as conn:
        assert conn.execute(select(func.count()).select_from(organizations)).scalar() == 0


def test_seed_with_y_or_yes_replaces_all_data(db_file, monkeypatch, api):
    api.org("Mine")
    monkeypatch.setattr("builtins.input", lambda _prompt: "y")
    assert seed.main([]) == 0
    names = [o["name"] for o in api.get("organizations")]
    assert "Mine" not in names and len(names) >= 12

    api.org("Mine again")
    monkeypatch.setattr(
        "builtins.input", lambda _prompt: (_ for _ in ()).throw(AssertionError("asked"))
    )
    assert seed.main(["--yes"]) == 0
    assert "Mine again" not in [o["name"] for o in api.get("organizations")]


def test_the_prompt_names_the_database(db_file, monkeypatch):
    prompts = []
    monkeypatch.setattr("builtins.input", lambda prompt: prompts.append(prompt) or "n")
    seed.main([])
    monkeypatch.setenv("DATABASE_URL", "postgresql://u:p@db.example.test:5432/postgres")
    monkeypatch.delenv("ACCOUNTABLE_TEST_SIGN_IN")
    seed.main([])
    assert prompts == [
        "This deletes all data in test.db and restores the sample data. Continue? (y/N) ",
        "This deletes all data in db.example.test and restores the sample data. Continue? (y/N) ",
    ]


def test_a_reseed_keeps_the_people(api, db_file):
    api.org("Mine")
    seed.main(["--yes"])
    with make_engine(f"sqlite:///{db_file}").connect() as conn:
        assert conn.execute(select(users.c.id)).scalars().all() == ["user-ana"]


def test_seed_refuses_a_real_database_with_test_sign_in(monkeypatch):
    monkeypatch.setenv("ACCOUNTABLE_TEST_SIGN_IN", "1")
    monkeypatch.setenv("DATABASE_URL", "postgresql://u:p@db.example.test:5432/postgres")
    monkeypatch.setattr("builtins.input", lambda _prompt: pytest.fail("asked"))
    with pytest.raises(SystemExit, match="SQLite"):
        seed.main(["--yes"])
