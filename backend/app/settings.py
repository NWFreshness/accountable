"""The backend's settings, read from the environment."""

import os
from dataclasses import dataclass


@dataclass
class Settings:
    database_url: str
    supabase_url: str | None
    supabase_publishable_key: str | None
    test_sign_in: bool


def required(name: str) -> str:
    value = os.environ.get(name, "").strip()
    if not value:
        raise SystemExit(f"{name} is not set. Copy .env.example to .env and fill it in.")
    return value


def database_url() -> str:
    """DATABASE_URL, refused when test sign-in is on and it is not a SQLite file."""
    url = required("DATABASE_URL")
    # Test sign-in lets anyone in with a known password, so never in front of the team's data.
    if os.environ.get("ACCOUNTABLE_TEST_SIGN_IN") == "1" and not url.startswith("sqlite"):
        raise SystemExit(
            "ACCOUNTABLE_TEST_SIGN_IN is on, but DATABASE_URL is not a SQLite file. "
            "Test sign-in only runs against a test database."
        )
    return url


def load() -> Settings:
    """Read and check the settings; a missing or unsafe one stops the backend with a message."""
    url = database_url()
    test_sign_in = os.environ.get("ACCOUNTABLE_TEST_SIGN_IN") == "1"
    if test_sign_in:
        supabase = os.environ.get("SUPABASE_URL") or None
        key = os.environ.get("SUPABASE_PUBLISHABLE_KEY") or None
    else:
        supabase, key = required("SUPABASE_URL"), required("SUPABASE_PUBLISHABLE_KEY")
    return Settings(url, supabase and supabase.rstrip("/"), key, test_sign_in)
