"""The live path on Postgres: migrations, row level security, the users upsert, creates and the seed.

Skipped unless ACCOUNTABLE_TEST_POSTGRES_URL names a throwaway Postgres on this computer, such as
`docker run --rm -d -p 127.0.0.1:55432:5432 -e POSTGRES_PASSWORD=pw postgres:17` with
`ACCOUNTABLE_TEST_POSTGRES_URL=postgresql://postgres:pw@localhost:55432/postgres`.
The test empties that database first, so it refuses one holding other tables.
"""

import os

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, func, inspect, make_url, select, text

from backend.app import seed
from backend.app.db import deals, make_engine, metadata, users
from backend.app.main import app
from backend.tests.conftest import ANA, bearer

URL = os.environ.get("ACCOUNTABLE_TEST_POSTGRES_URL", "")

pytestmark = pytest.mark.skipif(not URL, reason="ACCOUNTABLE_TEST_POSTGRES_URL is not set")


@pytest.fixture
def postgres(monkeypatch):
    url = make_url(URL).set(drivername="postgresql+psycopg")
    # The test drops every table, so never anything but a local database.
    assert url.host in ("localhost", "127.0.0.1"), "ACCOUNTABLE_TEST_POSTGRES_URL must be local"
    engine = create_engine(url)
    with engine.begin() as conn:
        # Another project's Postgres can be local too, so refuse one holding tables not ours.
        others = set(inspect(conn).get_table_names()) - set(metadata.tables) - {"schema_migrations"}
        assert not others, f"ACCOUNTABLE_TEST_POSTGRES_URL holds other tables: {sorted(others)}"
        conn.execute(text("DROP SCHEMA public CASCADE; CREATE SCHEMA public"))
    engine.dispose()
    monkeypatch.setenv("DATABASE_URL", URL)
    monkeypatch.delenv("ACCOUNTABLE_TEST_SIGN_IN")
    return URL


def test_the_app_runs_on_postgres(postgres, make_token):
    with TestClient(app, base_url="http://localhost", headers=bearer(make_token())) as c:
        assert len(c.get("/api/deals").json()) >= 40  # migrated and seeded on start
        org = c.post("/api/organizations", json={"name": "Pg Org"}).json()
        contact = c.post("/api/contacts", json={"name": "Pg Ada", "organization_id": org["id"]})
        deal = c.post(
            "/api/deals",
            json={"name": "Pg deal", "value": 10, "contact_id": contact.json()["id"]},
        ).json()
        r = c.post(
            "/api/activities",
            json={"description": "Pg call", "type": "call", "deal_id": deal["id"]},
        )
        assert r.status_code == 201, r.text
        moved = c.post(f"/api/deals/{deal['id']}/move", json={"stage": "Won", "index": 0})
        assert moved.status_code == 200, moved.text
        engine = app.state.engine
        with engine.connect() as conn:
            assert conn.execute(select(users.c.id)).scalars().all() == [ANA.id]
            unprotected = conn.execute(
                text(
                    "SELECT relname FROM pg_class WHERE relkind = 'r'"
                    " AND relnamespace = 'public'::regnamespace AND NOT relrowsecurity"
                )
            )
            assert unprotected.all() == []

    seed.main(["--yes"])
    with make_engine(postgres).connect() as conn:
        assert (
            conn.execute(
                select(func.count()).select_from(deals).where(deals.c.name == "Pg deal")
            ).scalar()
            == 0
        )
        assert conn.execute(select(users.c.id)).scalars().all() == [ANA.id]
