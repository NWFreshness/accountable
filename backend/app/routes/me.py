"""The signed-in person, and the two routes the browser needs before signing in."""

import re

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, ConfigDict, Field

from .. import auth
from ..auth import Me

router = APIRouter(tags=["me"])
# Included without the sign-in dependency: they are how the browser gets to sign in.
open_router = APIRouter(tags=["sign-in"])


def initials(person: auth.Person) -> str:
    """First letters of the first and last words of the name, or of the email before the @."""
    words = person.name.split() if person.name else re.split(r"[._+-]+", person.email.split("@")[0])
    words = [w for w in words if w]
    return "".join(w[0] for w in (words[:1] + words[1:][-1:])).upper()


@router.get("/me")
def me(person: Me):
    return {
        "id": person.id,
        "email": person.email,
        "name": person.name,
        "initials": initials(person),
    }


@open_router.get("/config")
def config(request: Request):
    s = request.app.state.settings
    return {
        "supabase_url": s.supabase_url,
        "supabase_publishable_key": s.supabase_publishable_key,
        "test_sign_in": s.test_sign_in,
    }


class TestSignIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    email: str = Field(max_length=200)
    password: str = Field(max_length=200)


@open_router.post("/test-sign-in")
def test_sign_in(body: TestSignIn, request: Request):
    if not request.app.state.settings.test_sign_in:
        raise HTTPException(404, "Not Found")
    person = auth.check_test_password(body.email, body.password)
    if person is None:
        raise HTTPException(401, "Email or password is incorrect.")
    return {"access_token": auth.sign_test_token(person)}
