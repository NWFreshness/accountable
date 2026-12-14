"""Who is asking: checks the access token on every request and keeps a `users` row per person."""

import secrets
import time
from dataclasses import dataclass
from functools import cache
from typing import Annotated

import jwt
from fastapi import Depends, HTTPException, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.dialects.sqlite import insert as sqlite_insert
from sqlalchemy.engine import Engine

from .db import users
from .queries import Eng


@dataclass(frozen=True)
class Person:
    id: str
    email: str
    name: str | None


# Test sign-in (decision 20): two fixed people with a password that is not a secret.
TEST_PASSWORD = "test-password"
TEST_ISSUER = "accountable-test"
TEST_PEOPLE = {
    p.email: p
    for p in (
        Person("user-ana", "ana@example.test", "Ana Ruiz"),
        Person("user-ben", "ben@example.test", None),
    )
}
# Made at start, so a test token works only on the server that issued it.
_TEST_KEY = secrets.token_bytes(32)

NAME_KEYS = ("display_name", "full_name", "name")
REQUIRED = ["exp", "sub", "email", "iss", "aud"]


def check_test_password(email: str, password: str) -> Person | None:
    person = TEST_PEOPLE.get(email.strip().lower())
    return person if person and secrets.compare_digest(password, TEST_PASSWORD) else None


def sign_test_token(person: Person) -> str:
    """A test sign-in token for the person, valid for one hour."""
    metadata = {"display_name": person.name} if person.name else {}
    claims = {
        "sub": person.id,
        "email": person.email,
        "user_metadata": metadata,
        "iss": TEST_ISSUER,
        "aud": "authenticated",
        "exp": int(time.time()) + 3600,
    }
    return jwt.encode(claims, _TEST_KEY, algorithm="HS256")


@cache
def _jwks(supabase_url: str) -> jwt.PyJWKClient:
    # Caches the project's keys, so only the first request after a start fetches them.
    return jwt.PyJWKClient(f"{supabase_url}/auth/v1/.well-known/jwks.json")


def _claims(token: str, request: Request) -> dict:
    settings = request.app.state.settings
    if settings.test_sign_in and jwt.get_unverified_header(token).get("alg") == "HS256":
        key, algorithms, issuer = _TEST_KEY, ["HS256"], TEST_ISSUER
    elif settings.supabase_url:
        key = _jwks(settings.supabase_url).get_signing_key_from_jwt(token).key
        algorithms, issuer = ["ES256", "RS256"], f"{settings.supabase_url}/auth/v1"
    else:
        raise jwt.InvalidTokenError("no way to check this token")
    claims = jwt.decode(
        token,
        key,
        algorithms=algorithms,
        audience="authenticated",
        issuer=issuer,
        options={"require": REQUIRED},
    )
    # Supabase may let strangers sign up, so a valid token is not enough (decision 21).
    email = claims["email"]
    if issuer != TEST_ISSUER and not (
        isinstance(email, str) and email.lower() in settings.allowed_emails
    ):
        raise jwt.InvalidTokenError("not on the team")
    return claims


def _person(claims: dict) -> Person:
    metadata = claims.get("user_metadata")
    metadata = metadata if isinstance(metadata, dict) else {}
    names = (metadata.get(k) for k in NAME_KEYS)
    name = next((n.strip() for n in names if isinstance(n, str) and n.strip()), None)
    sub, email = claims["sub"], claims["email"]
    if not (isinstance(sub, str) and isinstance(email, str)):
        raise jwt.InvalidTokenError("sub and email must be text")
    return Person(sub, email, name)


def _remember(engine: Engine, seen: dict[str, Person], person: Person) -> None:
    """Upsert the person's `users` row, but only when it differs from the last one seen."""
    if seen.get(person.id) == person:
        return
    insert = pg_insert if engine.dialect.name == "postgresql" else sqlite_insert
    values = {"email": person.email, "name": person.name}
    with engine.begin() as conn:
        conn.execute(
            insert(users)
            .values(id=person.id, **values)
            .on_conflict_do_update(index_elements=[users.c.id], set_=values)
        )
    seen[person.id] = person


bearer = HTTPBearer(auto_error=False)


def current_person(
    request: Request,
    engine: Eng,
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)],
) -> Person:
    """The signed-in person, from the token only. Any failure is 401."""
    if credentials is None:
        raise HTTPException(401, "Sign in required")
    try:
        person = _person(_claims(credentials.credentials, request))
    except jwt.PyJWTError as e:
        raise HTTPException(401, "Sign in required") from e
    _remember(engine, request.app.state.seen, person)
    return person


Me = Annotated[Person, Depends(current_person)]
