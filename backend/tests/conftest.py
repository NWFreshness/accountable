from datetime import date, datetime

import pytest
from fastapi.testclient import TestClient

from backend.app import rules
from backend.app.db import make_engine
from backend.app.main import app

TODAY = date(2026, 12, 8)
NOW = datetime(2026, 12, 8, 12, 0)


@pytest.fixture(autouse=True)
def fixed_today(monkeypatch):
    monkeypatch.setattr(rules, "today", lambda: TODAY)
    monkeypatch.setattr(rules, "now", lambda: NOW)


@pytest.fixture
def db_file(tmp_path, monkeypatch):
    """An empty database of the test's own."""
    path = tmp_path / "test.db"
    make_engine(path, seed_if_new=False).dispose()
    monkeypatch.setenv("ACCOUNTABLE_DB", str(path))
    return path


@pytest.fixture
def client(db_file):
    with TestClient(app, base_url="http://localhost") as c:
        yield c


class Api:
    """Short helpers that create records and fail loudly if the API refuses."""

    def __init__(self, client: TestClient):
        self.c = client

    def post(self, path, **body):
        r = self.c.post(f"/api/{path}", json=body)
        assert r.status_code == 201, r.text
        return r.json()

    def org(self, name="Acme", **kw):
        return self.post("organizations", name=name, **kw)

    def contact(self, name="Ada", **kw):
        return self.post("contacts", name=name, **kw)

    def deal(self, name="Big deal", value=1000, **kw):
        return self.post("deals", name=name, value=value, **kw)

    def activity(self, description="Called", type="call", **kw):
        return self.post("activities", description=description, type=type, **kw)

    def get(self, path):
        r = self.c.get(f"/api/{path}")
        assert r.status_code == 200, r.text
        return r.json()

    def patch(self, path, **body):
        r = self.c.patch(f"/api/{path}", json=body)
        assert r.status_code == 200, r.text
        return r.json()

    def move(self, id, stage, index):
        r = self.c.post(f"/api/deals/{id}/move", json={"stage": stage, "index": index})
        assert r.status_code == 200, r.text
        return r.json()

    def column(self, stage):
        return [
            d["name"]
            for d in sorted(self.get("deals"), key=lambda d: d["position"])
            if d["stage"] == stage
        ]


@pytest.fixture
def api(client):
    return Api(client)
