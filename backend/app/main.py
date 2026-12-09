from contextlib import asynccontextmanager

from fastapi import FastAPI
from starlette.middleware.trustedhost import TrustedHostMiddleware

from .db import make_engine
from .routes import activities, contacts, dashboard, deals, organizations


@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.engine = make_engine()
    yield
    app.state.engine.dispose()


app = FastAPI(title="Accountable", lifespan=lifespan)
# Only answer requests addressed to this computer, so a web page cannot reach the API through DNS rebinding.
app.add_middleware(TrustedHostMiddleware, allowed_hosts=["localhost", "127.0.0.1"])
for module in (organizations, contacts, deals, activities, dashboard):
    app.include_router(module.router, prefix="/api")


@app.get("/api/health")
def health():
    return {"ok": True}
