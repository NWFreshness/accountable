"""Settings, migrations, trusted hosts, serving the built frontend, and the tests' own isolation."""

import os

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, func, inspect, select

from backend.app import db, main, migrations, serve, settings
from backend.app.db import make_engine, organizations
from backend.app.main import app
from backend.app.migrations import m001_initial, m002_row_level_security


def env(monkeypatch, **values):
    for name in ("DATABASE_URL", "SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY", "ALLOWED_EMAILS"):
        monkeypatch.delenv(name, raising=False)
    monkeypatch.delenv("ACCOUNTABLE_TEST_SIGN_IN", raising=False)
    for name, value in values.items():
        monkeypatch.setenv(name, value)


SUPABASE = {
    "SUPABASE_URL": "https://x.supabase.test",
    "SUPABASE_PUBLISHABLE_KEY": "pk",
    "ALLOWED_EMAILS": " Ana@Example.test ,ben@example.test,",
}


@pytest.mark.parametrize(
    "missing", ["DATABASE_URL", "SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY", "ALLOWED_EMAILS"]
)
def test_a_missing_setting_stops_with_its_name(monkeypatch, missing):
    values = {"DATABASE_URL": "postgresql://h/db", **SUPABASE}
    del values[missing]
    env(monkeypatch, **values)
    with pytest.raises(SystemExit, match=f"{missing} is not set. Copy .env.example to .env"):
        settings.load()


def test_supabase_settings_are_not_needed_with_test_sign_in(monkeypatch):
    env(monkeypatch, DATABASE_URL="sqlite:///data/x.db", ACCOUNTABLE_TEST_SIGN_IN="1")
    s = settings.load()
    assert s.test_sign_in and s.supabase_url is None


def test_supabase_settings_are_read(monkeypatch):
    env(monkeypatch, DATABASE_URL="postgresql://h/db", **SUPABASE)
    s = settings.load()
    assert (s.database_url, s.supabase_url, s.supabase_publishable_key, s.test_sign_in) == (
        "postgresql://h/db",
        "https://x.supabase.test",
        "pk",
        False,
    )
    assert s.allowed_emails == {"ana@example.test", "ben@example.test"}


def test_test_sign_in_refuses_a_database_that_is_not_sqlite(monkeypatch):
    env(monkeypatch, DATABASE_URL="postgresql://h/db", ACCOUNTABLE_TEST_SIGN_IN="1", **SUPABASE)
    with pytest.raises(SystemExit, match="SQLite"):
        settings.load()


def test_the_tests_use_sqlite_and_test_sign_in():
    s = settings.load()
    assert s.database_url.startswith("sqlite:///") and s.test_sign_in
    assert s.supabase_url is not None and s.supabase_url.endswith(".test")


def test_migrations_create_every_table_once(tmp_path):
    engine = create_engine(f"sqlite:///{tmp_path / 'm.db'}")
    assert migrations.run(engine) is True
    tables = set(inspect(engine).get_table_names())
    assert tables == set(db.metadata.tables) | {"schema_migrations"}
    with engine.connect() as conn:
        assert conn.execute(select(migrations.schema_migrations.c.version)).scalars().all() == [
            1,
            2,
        ]
    assert migrations.run(engine) is False


def test_row_level_security_covers_every_table_on_postgres():
    tables = set(db.metadata.tables) | {"schema_migrations"}
    assert m002_row_level_security.statements() == [
        f"ALTER TABLE {t} ENABLE ROW LEVEL SECURITY" for t in sorted(tables)
    ]


def test_a_database_with_only_001_gets_002_and_is_not_reseeded(tmp_path):
    engine = create_engine(f"sqlite:///{tmp_path / 'old.db'}")
    with engine.begin() as conn:
        migrations.schema_migrations.create(conn)
        m001_initial.up(conn)
        conn.execute(migrations.schema_migrations.insert().values(version=1))
    assert migrations.run(engine) is False
    with engine.connect() as conn:
        assert conn.execute(select(migrations.schema_migrations.c.version)).scalars().all() == [
            1,
            2,
        ]


def test_a_new_database_is_seeded_and_an_old_one_is_not(tmp_path):
    url = f"sqlite:///{tmp_path / 'sub' / 'n.db'}"
    engine = make_engine(url)
    with engine.begin() as conn:
        assert conn.execute(select(func.count()).select_from(organizations)).scalar_one() >= 12
        conn.execute(organizations.delete())
    engine.dispose()
    with make_engine(url).connect() as conn:
        assert conn.execute(select(func.count()).select_from(organizations)).scalar_one() == 0


def test_the_engine_turns_foreign_keys_on_for_sqlite(tmp_path):
    engine = make_engine(f"sqlite:///{tmp_path / 'f.db'}", seed_if_new=False)
    with engine.connect() as conn:
        assert conn.exec_driver_sql("PRAGMA foreign_keys").scalar() == 1


def test_postgres_urls_use_psycopg():
    engine = db.create("postgresql://u:p@localhost:1/none")
    assert engine.dialect.driver == "psycopg" and engine.pool._pre_ping


def test_the_test_database_is_not_the_real_one():
    assert "accountable.db" not in os.environ["DATABASE_URL"]


def test_config_gives_only_what_the_browser_needs(anon_client):
    assert anon_client.get("/api/config").json() == {
        "supabase_url": "https://project.supabase.test",
        "supabase_publishable_key": "test-publishable-key",
        "test_sign_in": True,
    }


@pytest.mark.parametrize("host", ["localhost", "127.0.0.1"])
def test_local_hosts_are_answered(client, host):
    assert TestClient(app, base_url=f"http://{host}").get("/api/health").status_code == 200


def test_another_host_is_refused(client):
    assert TestClient(app, base_url="http://evil.test").get("/api/health").status_code == 400


def test_the_render_host_is_trusted_when_set(monkeypatch):
    assert main.allowed_hosts() == ["localhost", "127.0.0.1"]
    monkeypatch.setenv("RENDER_EXTERNAL_HOSTNAME", "accountable.onrender.com")
    assert main.allowed_hosts() == ["localhost", "127.0.0.1", "accountable.onrender.com"]


@pytest.fixture
def dist(tmp_path, monkeypatch):
    folder = tmp_path / "dist"
    (folder / "assets").mkdir(parents=True)
    (folder / "index.html").write_text("<p>app</p>")
    (folder / "assets" / "x.js").write_text("js()")
    (tmp_path / "secret.txt").write_text("secret")
    monkeypatch.setattr(main, "DIST", folder)
    return folder


@pytest.mark.parametrize(
    "path", ["/", "/deals/3", "/..%2Fsecret.txt", "/assets/..%2F..%2Fsecret.txt"]
)
def test_app_paths_get_index_html(anon_client, dist, path):
    r = anon_client.get(path)
    assert r.status_code == 200 and r.text == "<p>app</p>"


def test_a_built_file_is_served(anon_client, dist):
    assert anon_client.get("/assets/x.js").text == "js()"


def test_an_unknown_api_path_is_404_json(anon_client, dist):
    r = anon_client.get("/api/nope")
    assert r.status_code == 404 and r.json() == {"detail": "Not Found"}


def test_without_a_build_app_paths_are_404(anon_client, tmp_path, monkeypatch):
    monkeypatch.setattr(main, "DIST", tmp_path / "none")
    assert anon_client.get("/deals").status_code == 404


def test_serve_test_mode_uses_the_test_database(monkeypatch):
    runs = []
    monkeypatch.setattr(serve.uvicorn, "run", lambda app, **kw: runs.append((app, kw)))
    monkeypatch.setenv("PORT", "9123")
    monkeypatch.setenv("ACCOUNTABLE_TEST_SIGN_IN", "1")  # restored after the test
    serve.main(["--test"])
    assert os.environ["DATABASE_URL"] == "sqlite:///data/dev-test.db"
    assert os.environ["ACCOUNTABLE_TEST_SIGN_IN"] == "1"
    assert runs == [("backend.app.main:app", {"host": "127.0.0.1", "port": 9123})]


def test_serve_stops_when_a_setting_is_missing(monkeypatch, tmp_path):
    monkeypatch.chdir(tmp_path)  # no .env here
    env(monkeypatch)
    monkeypatch.setattr(serve.uvicorn, "run", lambda *a, **kw: pytest.fail("started"))
    with pytest.raises(SystemExit, match="DATABASE_URL is not set"):
        serve.main(["--host", "0.0.0.0"])
