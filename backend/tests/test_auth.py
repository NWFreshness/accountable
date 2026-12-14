"""Sign-in: every API route refuses without a valid token, and the person comes from the token."""

import re
import time

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import ec
from sqlalchemy import select

from backend.app import auth
from backend.app.db import users
from backend.app.main import app

OPEN = {"/api/health", "/api/config", "/api/test-sign-in"}


def guarded_calls():
    """(method, path) for every API route that needs sign-in, read from the app itself."""
    for path, operations in app.openapi()["paths"].items():
        if path.startswith("/api") and path not in OPEN:
            for method in operations:
                yield method.upper(), re.sub(r"\{[^}]+\}", "1", path)


CALLS = sorted(guarded_calls())


def test_the_sweep_sees_the_routes():
    assert ("GET", "/api/organizations") in CALLS and ("POST", "/api/deals/1/move") in CALLS


@pytest.mark.parametrize(("method", "path"), CALLS)
def test_every_route_refuses_without_a_token(anon_client, method, path):
    r = anon_client.request(method, path)
    assert r.status_code == 401
    assert r.json() == {"detail": "Sign in required"}


def bad_tokens(make_token):
    other_key = ec.generate_private_key(ec.SECP256R1())
    return {
        "malformed": "not-a-token",
        "expired": make_token(exp=int(time.time()) - 10),
        "other key": jwt.encode(
            jwt.decode(make_token(), options={"verify_signature": False}),
            other_key,
            algorithm="ES256",
            headers={"kid": "test-key"},
        ),
        "other project": make_token(iss="https://other.supabase.test/auth/v1"),
        "wrong audience": make_token(aud="anon"),
        "no email": make_token(email=None),
        "HS256 on the Supabase path": jwt.encode(
            jwt.decode(make_token(), options={"verify_signature": False}),
            "test-publishable-key-of-32-bytes-or-more",
            algorithm="HS256",
        ),
    }


@pytest.mark.parametrize(
    "kind",
    [
        "malformed",
        "expired",
        "other key",
        "other project",
        "wrong audience",
        "no email",
        "HS256 on the Supabase path",
    ],
)
def test_a_bad_token_is_refused(anon_client, make_token, monkeypatch, kind):
    monkeypatch.setattr(app.state.settings, "test_sign_in", False)  # the Supabase path only
    token = bad_tokens(make_token)[kind]
    r = anon_client.get("/api/organizations", headers={"Authorization": f"Bearer {token}"})
    assert r.status_code == 401
    assert r.json() == {"detail": "Sign in required"}


@pytest.mark.parametrize("email", ["stranger@example.test", "ana@example.test.evil"])
def test_a_valid_token_for_someone_not_allowed_is_refused(anon_client, make_token, email):
    token = make_token(sub="user-stranger", email=email)
    r = anon_client.get("/api/organizations", headers={"Authorization": f"Bearer {token}"})
    assert r.status_code == 401
    with app.state.engine.connect() as conn:
        assert conn.execute(select(users)).first() is None


def test_allowed_emails_ignore_case(anon_client, make_token):
    token = make_token(sub="user-ben", email="BEN@example.TEST")
    r = anon_client.get("/api/organizations", headers={"Authorization": f"Bearer {token}"})
    assert r.status_code == 200


def test_a_token_without_bearer_is_refused(anon_client, make_token):
    r = anon_client.get("/api/organizations", headers={"Authorization": make_token()})
    assert r.status_code == 401


def person_for(anon_client, engine, token):
    r = anon_client.get("/api/organizations", headers={"Authorization": f"Bearer {token}"})
    assert r.status_code == 200, r.text
    with engine.connect() as conn:
        return conn.execute(select(users)).mappings().all()


@pytest.mark.parametrize(
    ("metadata", "name"),
    [
        ({"display_name": "Cher", "full_name": "Cherilyn S", "name": "C"}, "Cher"),
        ({"full_name": "Cherilyn Sarkisian", "name": "C"}, "Cherilyn Sarkisian"),
        ({"name": "Cherie"}, "Cherie"),
        ({"display_name": "  "}, None),
        ({}, None),
    ],
)
def test_a_supabase_token_is_accepted_and_names_the_person(anon_client, make_token, metadata, name):
    token = make_token(sub="user-cher", email="cher@example.test", user_metadata=metadata)
    rows = person_for(anon_client, app.state.engine, token)
    assert [dict(r) for r in rows] == [
        {"id": "user-cher", "email": "cher@example.test", "name": name}
    ]


def test_the_users_row_follows_the_latest_token(anon_client, make_token):
    engine = app.state.engine
    person_for(anon_client, engine, make_token(sub="u1", email="a@example.test"))
    rows = person_for(
        anon_client,
        engine,
        make_token(sub="u1", email="b@example.test", user_metadata={"display_name": "Bea"}),
    )
    assert [dict(r) for r in rows] == [{"id": "u1", "email": "b@example.test", "name": "Bea"}]


def test_the_person_comes_from_the_token_not_the_request(client, client_as):
    ben = auth.Person(id="user-ben", email="ben@example.test", name=None)
    r = client_as(ben).post(
        "/api/organizations?user=user-ana", json={"name": "Mine"}, headers={"X-User": "user-ana"}
    )
    assert r.status_code == 201
    with app.state.engine.connect() as conn:
        assert {r.id for r in conn.execute(select(users))} == {"user-ben"}


def test_a_test_sign_in_token_works(anon_client):
    token = auth.sign_test_token(auth.TEST_PEOPLE["ana@example.test"])
    r = anon_client.get("/api/organizations", headers={"Authorization": f"Bearer {token}"})
    assert r.status_code == 200


def test_a_test_token_is_refused_with_test_sign_in_off(monkeypatch, client):
    monkeypatch.setattr(app.state.settings, "test_sign_in", False)
    r = client.get("/api/organizations")
    assert r.status_code == 401


def test_a_test_token_signed_by_another_server_is_refused(anon_client):
    claims = jwt.decode(
        auth.sign_test_token(auth.TEST_PEOPLE["ana@example.test"]),
        options={"verify_signature": False},
    )
    token = jwt.encode(claims, "x" * 32, algorithm="HS256")
    r = anon_client.get("/api/organizations", headers={"Authorization": f"Bearer {token}"})
    assert r.status_code == 401


def test_the_test_people():
    ana, ben = auth.TEST_PEOPLE["ana@example.test"], auth.TEST_PEOPLE["ben@example.test"]
    assert ana == auth.Person("user-ana", "ana@example.test", "Ana Ruiz")
    assert ben == auth.Person("user-ben", "ben@example.test", None)
    assert auth.check_test_password("ana@example.test", "test-password") == ana
    assert auth.check_test_password("ana@example.test", "nope") is None
    assert auth.check_test_password("cat@example.test", "test-password") is None


@pytest.mark.parametrize(
    ("metadata", "email", "name", "initials"),
    [
        ({"display_name": "Ana Ruiz"}, "ana@example.test", "Ana Ruiz", "AR"),
        (
            {"display_name": "Ana María de la Ruiz"},
            "ana@example.test",
            "Ana María de la Ruiz",
            "AR",
        ),
        ({"display_name": "Cher"}, "cher@example.test", "Cher", "C"),
        ({}, "ben.ode@example.test", None, "BO"),
        ({}, "ben_van-ode+crm@example.test", None, "BC"),
        ({}, "ben@example.test", None, "B"),
    ],
)
def test_me_names_the_person(anon_client, make_token, metadata, email, name, initials):
    token = make_token(sub="u9", email=email, user_metadata=metadata)
    r = anon_client.get("/api/me", headers={"Authorization": f"Bearer {token}"})
    assert r.json() == {"id": "u9", "email": email, "name": name, "initials": initials}


def test_test_sign_in_gives_a_token_that_works(anon_client):
    r = anon_client.post(
        "/api/test-sign-in", json={"email": "ben@example.test", "password": "test-password"}
    )
    assert r.status_code == 200
    me = anon_client.get(
        "/api/me", headers={"Authorization": f"Bearer {r.json()['access_token']}"}
    ).json()
    assert me == {"id": "user-ben", "email": "ben@example.test", "name": None, "initials": "B"}


@pytest.mark.parametrize(
    ("email", "password"),
    [("ana@example.test", "wrong"), ("nobody@example.test", "test-password")],
)
def test_test_sign_in_refuses_a_wrong_password_or_person(anon_client, email, password):
    r = anon_client.post("/api/test-sign-in", json={"email": email, "password": password})
    assert r.status_code == 401


def test_test_sign_in_is_404_when_off(anon_client, monkeypatch):
    monkeypatch.setattr(app.state.settings, "test_sign_in", False)
    r = anon_client.post(
        "/api/test-sign-in", json={"email": "ana@example.test", "password": "test-password"}
    )
    assert r.status_code == 404
