"""App setup: settings, the database, trusted hosts, the routers, and the built frontend."""

import os
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import Depends, FastAPI, HTTPException
from fastapi.responses import FileResponse
from starlette.middleware.trustedhost import TrustedHostMiddleware

from . import settings
from .auth import current_person
from .db import make_engine
from .routes import activities, contacts, dashboard, deals, me, organizations, search

DIST = Path(__file__).resolve().parents[2] / "frontend" / "dist"


@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.settings = settings.load()
    app.state.engine = make_engine(app.state.settings.database_url)
    app.state.seen = {}  # people whose users row is up to date, so most requests write nothing
    yield
    app.state.engine.dispose()


def allowed_hosts() -> list[str]:
    render = os.environ.get("RENDER_EXTERNAL_HOSTNAME")
    return ["localhost", "127.0.0.1"] + ([render] if render else [])


app = FastAPI(title="Accountable", lifespan=lifespan)
# Only answer requests addressed to this computer (or the Render service's own host),
# so a web page cannot reach the API through DNS rebinding.
app.add_middleware(TrustedHostMiddleware, allowed_hosts=allowed_hosts())
for module in (me, organizations, contacts, deals, activities, dashboard, search):
    app.include_router(module.router, prefix="/api", dependencies=[Depends(current_person)])
app.include_router(me.open_router, prefix="/api")


@app.get("/api/health")
def health():
    return {"ok": True}


@app.get("/{path:path}", include_in_schema=False)
def frontend(path: str):
    """The built frontend: a file from `dist`, else `index.html` so the app's routes survive a reload."""
    root = DIST.resolve()
    if path.startswith("api/") or not root.is_dir():
        raise HTTPException(404, "Not Found")
    file = (root / path).resolve()
    if file.is_relative_to(root) and file.is_file():
        return FileResponse(file)
    return FileResponse(root / "index.html")
