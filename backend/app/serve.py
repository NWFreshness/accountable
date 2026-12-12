"""Starts the backend for `npm run dev`, `npm run dev:test` and `npm start`. Only this reads `.env`."""

import argparse
import os
import sys

import uvicorn
from dotenv import load_dotenv

from . import settings


def main(argv: list[str]) -> None:
    parser = argparse.ArgumentParser(description="Run the Accountable backend.")
    parser.add_argument("--test", action="store_true", help="test sign-in on a local SQLite file")
    parser.add_argument("--host", default="127.0.0.1")
    args = parser.parse_args(argv)
    if args.test:
        os.environ["DATABASE_URL"] = "sqlite:///data/dev-test.db"
        os.environ["ACCOUNTABLE_TEST_SIGN_IN"] = "1"
    else:
        load_dotenv(".env")  # the working folder is the repo root under npm and on Render
    settings.load()  # stop with a clear message before uvicorn starts
    uvicorn.run("backend.app.main:app", host=args.host, port=int(os.environ.get("PORT", "8000")))


if __name__ == "__main__":
    main(sys.argv[1:])
