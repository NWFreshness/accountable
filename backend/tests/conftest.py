"""Shared fixtures: a fresh SQLite database per test, signed-in clients and Supabase-style tokens."""

import shutil
import time
from datetime import date, datetime

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import ec
from fastapi.testclient import TestClient
from jwt.algorithms import ECAlgorithm

from backend.app import auth, rules
from backend.app.db import make_engine
from backend.app.main import app

TODAY = date(2026, 12, 8)
NOW = datetime(2026, 12, 8, 12, 0)


@pytest.fixture(autouse=True)
def fixed_today(monkeypatch):
    monkeypatch.setattr(rules, "today", lambda: TODAY)
    monkeypatch.setattr(rules, "now", lambda: NOW)


SUPABASE_URL = "https://project.supabase.test"  # .test never resolves, and the keys are local
ANA = auth.TEST_PEOPLE["ana@example.test"]
# The people the tests' Supabase-style tokens name; any other email is refused (decision 21).
TEAM = (
    "ana@example.test",
    "Ben@Example.test",
    "cher@example.test",
    "a@example.test",
    "b@example.test",
    "ben.ode@example.test",
    "ben_van-ode+crm@example.test",
)
SIGNING_KEY = ec.generate_private_key(ec.SECP256R1())
JWKS = {
    "keys": [
        {
            **ECAlgorithm.to_jwk(SIGNING_KEY.public_key(), as_dict=True),
            "kid": "test-key",
            "alg": "ES256",
            "use": "sig",
        }
    ]
}


@pytest.fixture(scope="session")
def template_db(tmp_path_factory):
    """Test settings for the whole session, and an empty migrated database to copy per test."""
    path = tmp_path_factory.mktemp("template") / "template.db"
    with pytest.MonkeyPatch.context() as mp:
        mp.setenv("DATABASE_URL", f"sqlite:///{path}")
        mp.setenv("ACCOUNTABLE_TEST_SIGN_IN", "1")
        mp.setenv("SUPABASE_URL", SUPABASE_URL)
        mp.setenv("SUPABASE_PUBLISHABLE_KEY", "test-publishable-key")
        mp.setenv("ALLOWED_EMAILS", ", ".join(TEAM))
        mp.delenv("RENDER_EXTERNAL_HOSTNAME", raising=False)
        # The Supabase path reads its keys from this local set, never from the network.
        mp.setattr(jwt.PyJWKClient, "fetch_data", lambda _self: JWKS)
        make_engine(f"sqlite:///{path}", seed_if_new=False).dispose()
        yield path


@pytest.fixture(autouse=True)
def db_file(template_db, tmp_path, monkeypatch):
    """An empty database of the test's own."""
    path = tmp_path / "test.db"
    shutil.copy(template_db, path)
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{path}")
    return path


def bearer(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def client():
    """The API, signed in as Ana Ruiz through test sign-in."""
    with TestClient(
        app, base_url="http://localhost", headers=bearer(auth.sign_test_token(ANA))
    ) as c:
        yield c


@pytest.fixture
def client_as(client):
    """A client on the same running app, signed in as the given `auth.Person`."""
    return lambda person: TestClient(
        app, base_url="http://localhost", headers=bearer(auth.sign_test_token(person))
    )


@pytest.fixture
def anon_client(client):
    """A client on the same running app that sends no token."""
    return TestClient(app, base_url="http://localhost")


@pytest.fixture
def make_token():
    """A Supabase-style token signed with the session's local ES256 key. A claim set to None is left out."""

    def make(**claims):
        defaults = {
            "sub": ANA.id,
            "email": ANA.email,
            "user_metadata": {"display_name": ANA.name},
            "aud": "authenticated",
            "iss": f"{SUPABASE_URL}/auth/v1",
            "exp": int(time.time()) + 3600,
        }
        body = {k: v for k, v in {**defaults, **claims}.items() if v is not None}
        return jwt.encode(body, SIGNING_KEY, algorithm="ES256", headers={"kid": "test-key"})

    return make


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
