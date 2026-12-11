# Plan: sign-in, search and a user menu

How to build what `docs/changes/multi-user/intent.md` asks for and `docs/spec.md` describes: `docs/specs/platform.md` (decisions 14, 18, 19, R1–R8, R37–R39), `docs/specs/accounts.md` (decisions 20–24, R40–R45), `docs/specs/search.md` (decision 25, R46–R47), and the theme in `docs/specs/appearance.md` (decision 16, R34–R36).

## New dependencies, and the case for each

| Dependency | Where | Why not without it |
|---|---|---|
| `psycopg[binary]` | backend | SQLAlchemy needs a driver to reach Postgres at all. psycopg 3 is the driver SQLAlchemy recommends |
| `PyJWT[crypto]` | backend | Supabase signs tokens with ES256 keys published as a JWKS. Checking an ES256 signature and the JWKS key rotation by hand is security code we should not write. `PyJWKClient` fetches and caches the keys. The `crypto` extra brings `cryptography`, which the unit tests also use to make a local key, so no test reaches Supabase |
| `@supabase/auth-js` | frontend | Signing in, keeping the session in `localStorage`, renewing the token before it expires and sharing the session across tabs (R42) are fiddly and security-sensitive. `auth-js` is Supabase's own client for Auth only, smaller than `@supabase/supabase-js`, which also bundles database, storage and realtime clients we must not use (the browser never queries the database). `docs/specs/platform.md` names `@supabase/supabase-js`; the Docs part corrects it |

Not added:

- **Alembic.** One migration today, a dozen lines to run numbered migrations and record them in a `schema_migrations` table. `shortcut: hand-rolled migrations, move to Alembic when a migration needs to alter a SQLite table`.
- **python-dotenv.** Already installed with `uvicorn[standard]`; it becomes a direct dependency in `pyproject.toml` because `serve.py` imports it, but nothing new is downloaded.
- **cross-env.** `serve.py` takes `--test` instead of setting environment variables in an npm script, so the scripts work on Windows.

## Files that change

Seven parts. Each file belongs to exactly one part, so a different agent can build each part without two agents editing the same file. A part may span phases: the owner of a shared file such as `main.py`, `TopBar.tsx` or `theme.css` makes that file's change in every phase.

### Contracts between parts

The parts meet only at these points. Each is fixed here so the parts can be built at the same time.

- **The signed-in person (backend).** `backend/app/auth.py` exports `Person` (a frozen dataclass: `id: str`, `email: str`, `name: str | None`) and `Me = Annotated[Person, Depends(current_person)]`. Every router is included with `dependencies=[Depends(current_person)]`, so a route that needs the person declares `me: Me` and one that doesn't still refuses without a token.
- **Tables (backend).** `db.py` defines `users (id String PK, email String NOT NULL, name String NULL)` and on each of `organizations`, `contacts`, `deals` and `activities` the columns `created_by` and `updated_by`, both `String NULL → users.id`.
- **Names in responses (backend).** `queries.py` exports `person_name(alias)`, the SQL expression `coalesce(alias.c.name, alias.c.email)`, and `with_people(select, table)`, which left-joins two aliases of `users` and adds `created_by` and `updated_by` name columns. Every record and timeline entry in every response carries `created_by` and `updated_by` as a name or `null`.
- **Test fixtures (backend).** `conftest.py` keeps `client` and `api` working as they do today, signed in as Ana Ruiz (`id "user-ana"`), and adds `client_as(person)`, `anon_client` and `make_token(**claims)` (a token signed with the session's local ES256 key, for the Supabase path).
- **API client (frontend).** `api.ts` adds `created_by: string | null` and `updated_by: string | null` to `Organization`, `Contact`, `Deal` and `TimelineEntry`, and exports `Me = {id, name, email, initials}`, `getMe()`, `SearchResults` and `search(q, signal)`. Every call sends `Authorization: Bearer <token>` from `auth.ts`.
- **Auth (frontend).** `auth.ts` exports `useSession()` (`{status: 'loading' | 'signed-out' | 'signed-in'}`), `signIn(email, password)` (resolves, or rejects with `'wrong-password' | 'unreachable'`), `signOut()` and `getToken()`.
- **Theme (frontend).** `mode.ts` exports `type Theme = 'light' | 'dark' | 'system'`, `readTheme()`, `saveTheme(t)` and `useTheme()` (current choice, a setter, and the mode it resolves to). `UserMenu` is the only caller.
- **Components the shell mounts.** `SearchBox` and `UserMenu` take no props. `AddedBy` takes `{created_by, updated_by}` and renders the "Added by … · Last changed by …" line, with `null` shown as "Sample data".
- **CSS classes.** The Shell part writes the styles in `theme.css` from the Design sections of `accounts.md` and `search.md`. The other parts use only these class names: `signin`, `signin-panel`, `search`, `search-input`, `search-list`, `search-group`, `search-option` (with `aria-selected="true"` when highlighted), `search-note`, `user-button`, `user-menu`, `user-menu-head`, `user-menu-label`, `user-menu-item`, `added-by`.
- **End-to-end fixtures.** `e2e/fixtures.ts` exports `test` (signed in as Ana before each test unless the test uses `signedOut`), `signedOut`, `signInAs(page, who)`, `apiGet`, `apiPost` and `apiPatch` (each sends the token), and `TEST_PEOPLE`.

### Part 1: Backend platform and sign-in

| File | Change |
|---|---|
| `pyproject.toml`, `uv.lock` | Add `psycopg[binary]`, `PyJWT[crypto]`, and `python-dotenv` as a direct dependency |
| `backend/app/settings.py` (new) | `Settings` read from the environment once: `database_url`, `supabase_url`, `supabase_publishable_key`, `test_sign_in`. `DATABASE_URL` is always required; the two Supabase settings are required unless test sign-in is on. A missing one raises `SystemExit` with "DATABASE_URL is not set. Copy .env.example to .env and fill it in." Test sign-in with a URL that does not start with `sqlite` raises `SystemExit` too (decision 20) |
| `backend/app/serve.py` (new) | Entry point for `npm run dev`, `dev:test` and `start`: loads `.env` if it exists, `--test` sets `DATABASE_URL=sqlite:///data/dev-test.db` and `ACCOUNTABLE_TEST_SIGN_IN=1` instead, checks the settings, then runs uvicorn on `--host` (default `127.0.0.1`) and `$PORT` (default 8000). Only this file reads `.env`, so the tests never do |
| `backend/app/db.py` | Engine from `DATABASE_URL`: `foreign_keys=ON` and `check_same_thread=False` on SQLite only; `pool_pre_ping=True` on Postgres, since the pooler drops idle connections. Adds the `users` table and the `created_by` / `updated_by` columns. `make_engine()` runs the migrations and seeds when they have just created the tables. `ACCOUNTABLE_DB` is gone |
| `backend/app/migrations/__init__.py` (new) | `run(engine)`: creates `schema_migrations (version INTEGER PK)` if missing, runs each numbered migration not yet recorded, in one transaction each, and returns whether `001` ran (so `db.py` knows to seed) |
| `backend/app/migrations/m001_initial.py` (new) | Creates every table as `db.py` defines it, through `metadata.create_all` |
| `backend/app/auth.py` (new) | `current_person`: reads `Authorization: Bearer`, verifies with `PyJWKClient(f"{SUPABASE_URL}/auth/v1/.well-known/jwks.json")` (ES256 and RS256 only, audience `authenticated`, issuer `f"{SUPABASE_URL}/auth/v1"`, expiry), or with test sign-in's key. Takes `sub`, `email` and the name from `user_metadata` (`display_name`, then `full_name`, then `name`). Upserts the `users` row only when the id, email or name differs from an in-memory cache, so most requests write nothing. Any failure is 401 `{"detail": "Sign in required"}`. Test sign-in: a random HS256 key made at start, issuer `accountable-test`, the two people and `test-password` from decision 20, tokens valid for one hour |
| `backend/app/routes/me.py` (new) | `GET /me`, and `GET /config` and `POST /test-sign-in` on a second router included without the sign-in dependency. Initials as decision 22 describes |
| `backend/app/main.py` | Each router included with the sign-in dependency (`me`, the five existing ones, then `search` in Phase 2). Trusted hosts add `RENDER_EXTERNAL_HOSTNAME` when it is set. After the routers: when `frontend/dist` exists, a catch-all `GET` serves a file from it if the resolved path is inside `dist`, `index.html` for any other non-`/api` path, and 404 JSON for unknown `/api/*` paths |
| `backend/app/seed.py` | Deletes the four record tables, keeps `users`. The prompt names `engine.url.host`, or the file name for SQLite. Sample rows leave `created_by` / `updated_by` empty |
| `backend/tests/conftest.py` | `DATABASE_URL` and test sign-in set in the environment for the session. A template database migrated once per session and copied per test, so a test does not pay for migrations. The fixtures in the contracts above |
| `backend/tests/test_auth.py` (new) | See Proof |
| `backend/tests/test_platform.py` (new) | Settings, migrations, trusted hosts, serving the built frontend. See Proof |
| `backend/tests/test_seed.py` | The prompt names the host; `users` kept |

### Part 2: Backend records: who added and who changed

| File | Change |
|---|---|
| `backend/app/queries.py` | `person_name` and `with_people` (contracts above); every read that returns a record or timeline entry uses them |
| `backend/app/models.py` | `created_by: str \| None` and `updated_by: str \| None` on every record and timeline entry response model. Not on request models, so a request cannot set them |
| `backend/app/rules.py` | The stage-change side effects take the person: the `stage_change` entry's `created_by`, and the contact made customer's `updated_by` (decision 24) |
| `backend/app/routes/organizations.py`, `contacts.py`, `deals.py`, `activities.py` | Every insert sets `created_by` and `updated_by` to `me.id`; every update that changes the row sets `updated_by`. A move sets it on the moved deal only, not on the deals it renumbers |
| `backend/app/routes/dashboard.py` | Recent activity carries `created_by` |
| `backend/tests/test_who.py` (new) | See Proof |
| `backend/tests/test_crud.py`, `test_activities.py`, `test_move.py`, `test_stage_change.py`, `test_dashboard.py`, `test_delete.py`, `test_rules.py` | Only where a response shape or a `rules` signature changes; they keep running as Ana through `client` |

### Part 3: Backend search

| File | Change |
|---|---|
| `backend/app/routes/search.py` (new) | `GET /search?q=`: strips `q`; empty gives three empty lists. Reads `id` and `name` (with the contact's and deal's organization name, and the deal's stage) from each table and keeps the rows whose `name.casefold()` contains `q.casefold()`, sorted by `name.casefold()`, at most 5 each. Matching in Python gives the same result on SQLite and Postgres, accented letters included, and treats `%` and `_` as themselves (decision 25). `shortcut: search reads every name, move to a stored casefolded column when a table passes ~10k rows` |
| `backend/tests/test_search.py` (new) | See Proof |

### Part 4: Frontend shell and sign-in

| File | Change |
|---|---|
| `frontend/package.json`, `package-lock.json` | Add `@supabase/auth-js` |
| `frontend/src/auth.ts` (new) | Fetches `GET /api/config` once. With Supabase: a `GoTrueClient` (`url: ${supabase_url}/auth/v1`, the publishable key as `apikey`, `persistSession`, `autoRefreshToken`). With test sign-in: `POST /api/test-sign-in`, the token kept in `localStorage` under `accountable-test-session`. The same exports either way (contracts). A 400 from Auth is `'wrong-password'`; a network failure is `'unreachable'` |
| `frontend/src/api.ts` | Adds the token header to every call. On a 401 it calls `signOut()` (local only), which shows the sign-in screen and keeps the URL (R41). New types and `getMe` and `search` (contracts) |
| `frontend/src/pages/SignIn.tsx` (new) | The sign-in screen (R40): native `required` fields, "Signing in…" while waiting, the two error messages in `form-error` |
| `frontend/src/App.tsx` | While `loading`, nothing; `signed-out`, `<SignIn />` at any path; `signed-in`, the app as today. Signing out calls `queryClient.clear()`. `refetchOnWindowFocus: true` (decision 19) |
| `frontend/src/components/TopBar.tsx` | Phase 1: no change in behavior. Phase 2: mounts `<SearchBox />` after the tabs. Phase 3: removes the light/dark toggle and mounts `<UserMenu />` after Add deal |
| `frontend/src/theme.css` | Styles for every class in the contracts, from the Design sections of `accounts.md` and `search.md`, using tokens only. Each phase adds the styles for its own part. The toggle's styles go in Phase 3 |
| `frontend/src/test-utils.tsx` | `renderWithApp` renders signed in by default (it mocks `auth.ts`); `mockFetch` checks the token header |
| `frontend/src/App.test.tsx`, `TopBar.test.tsx` | Signed-out and signed-in rendering; the toggle tests move to `UserMenu.test.tsx` |
| `frontend/src/auth.test.ts`, `pages/SignIn.test.tsx` (new) | See Proof |

### Part 5: Frontend who added it

| File | Change |
|---|---|
| `frontend/src/components/AddedBy.tsx` (new), `AddedBy.test.tsx` (new) | The line in the contracts |
| `frontend/src/pages/records.tsx`, `records.test.tsx` | `<AddedBy>` under each record page's title (R44) |
| `frontend/src/components/Timeline.tsx`, `Timeline.test.tsx` | "· Ana Ruiz" after each entry's time, "Sample data" for `null` |
| `frontend/src/pages/Dashboard.tsx`, `Dashboard.page.test.tsx` | The same in recent activity |
| `e2e/who.spec.ts` (new) | See Proof |

### Part 6: Frontend search and the user menu

Two agents can split this part along the blank line in the table.

| File | Change |
|---|---|
| `frontend/src/components/SearchBox.tsx` (new) | An input with `role="combobox"`, `aria-expanded`, `aria-controls` and `aria-activedescendant`, and a `role="listbox"` with one `role="group"` per kind. The query waits 200 ms after the last keystroke and is a TanStack query with `placeholderData: keepPreviousData` (the last results stay, R46). Up, Down, Enter, Esc and a click outside as R47 says. Opening a result navigates, clears the box and closes the list |
| `frontend/src/components/SearchBox.test.tsx` (new), `e2e/search.spec.ts` (new) | See Proof |
| | |
| `frontend/src/mode.ts`, `mode.test.ts` | `Theme` with `system`; nothing saved or an unknown value gives `system`. `useTheme()` resolves System through `matchMedia('(prefers-color-scheme: dark)')` and listens for its `change` event. Keeps the `accountable-mode` key, so a saved `light` or `dark` is kept (R35) |
| `frontend/index.html` | The inline script treats a missing or unknown value as System and reads `matchMedia` before the first paint |
| `frontend/src/components/UserMenu.tsx` (new), `UserMenu.test.tsx` (new) | Radix `DropdownMenu` (already in `radix-ui`): the initials button labelled "Account menu", name and email from `getMe()`, a `RadioGroup` for Light, Dark and System with Sun, Moon and Monitor icons, and Sign out |
| `e2e/mode.spec.ts`, `e2e/screenshots.spec.ts` | Rewritten for the menu: see Proof. The screenshots keep setting the mode through `localStorage` |

### Part 7: Test harness, deploy and docs

| File | Change |
|---|---|
| `package.json` | `dev`: `concurrently` runs `uv run python -m backend.app.serve` and the frontend dev server. `dev:test`: the same with `--test`. `build`: `npm -w frontend run build`. `start`: `uv run python -m backend.app.serve`, serving `frontend/dist` |
| `playwright.config.ts` | The API server gets `DATABASE_URL=sqlite:///data/e2e-test.db` and `ACCOUNTABLE_TEST_SIGN_IN=1`, and no Supabase setting. It still starts uvicorn directly, so it never reads `.env` |
| `e2e/fixtures.ts`, `e2e/helpers.ts` | Reseed through `DATABASE_URL`. Before each test, `POST /api/test-sign-in` as Ana and an `addInitScript` that puts the token in `localStorage`, so tests don't type a password each time. The fixtures in the contracts |
| `e2e/organizations.spec.ts`, `contacts.spec.ts`, `deals.spec.ts`, `pipeline.spec.ts`, `timeline.spec.ts`, `dashboard.spec.ts`, `reset.spec.ts`, `start.spec.ts` | The 15 bare `page.request` calls use `apiGet` / `apiPost` / `apiPatch`, so they send the token. Nothing else changes: these tests prove "Signed in, everything works as before" |
| `e2e/auth.spec.ts` (new) | See Proof |
| `render.yaml` (new) | One `web` service, `plan: free`, `runtime: python`. Build: `pip install uv && uv sync --frozen && npm ci && npm run build`. Start: `uv run python -m backend.app.serve --host 0.0.0.0`. `healthCheckPath: /api/health`. `envVars`: `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` and `TZ`, each `sync: false` |
| `.env.example` (new) | The three settings with placeholders, where each is in Supabase's dashboard, and that `DATABASE_URL` is the session pooler string. `.gitignore` already lets it through |
| `.claude/agents/ui-check.md` | Starts from `npm run dev:test` at `http://localhost:5173`, signs in as `ana@example.test` / `test-password`, checks the sign-in screen, the search dropdown and the user menu, and switches the theme through the menu |
| `docs/specs/platform.md` | `@supabase/auth-js` in place of `@supabase/supabase-js`. Initials come from `GET /api/me`, so `format.ts` loses "initials". `npm start` on port 8000, `$PORT` on Render. Anything else the build changes |
| `docs/specs/*.md`, `docs/spec.md` | Correct anything the build changes; `testing.md` lists the tests as built |
| `docs/TECH_STACK.md` | Supabase and Render are no longer "later" |
| `docs/STATUS.md` | Run instructions: `.env`, `npm run dev`, `npm run dev:test`, `npm start`, deploying to Render. What's done |

## Order of work

Each phase ends with `npm run check` passing before the next one starts. Inside a phase, the parts named can be built at the same time.

### Phase 0: the Supabase project (by you, about 15 minutes)

1. In Supabase's dashboard, check that the project uses JWT signing keys (Settings, JWT Keys), not only the legacy JWT secret. Without them the JWKS is empty and every request gets 401.
2. Add two people under Authentication, one with a display name. Sign in as each with `curl` against `/auth/v1/token?grant_type=password` and decode the token, to see which `user_metadata` key the dashboard writes the display name to. Fix `auth.py`'s order of keys if it is none of the three.
3. Copy the session pooler connection string, the project URL and the publishable key into `.env`.

### Phase 1: sign-in and the database (Parts 1, 2, 4, 5 and 7)

1. **Part 1 first, alone, until the contracts compile:** `settings.py`, the migrations, the new `db.py`, `auth.py` with test sign-in, and `conftest.py`. Write `test_auth.py` and `test_platform.py` first and watch them fail. Every existing backend test must then pass unchanged, signed in as Ana.
2. **Then in parallel:**
   - Part 1 finishes `me.py`, `main.py` (sign-in on every router, the Render host, serving `dist`), `seed.py` and `serve.py`.
   - Part 2 writes `test_who.py`, then adds who added and changed to every write and read.
   - Part 4 writes `auth.ts`, the token header in `api.ts`, `SignIn.tsx` and `App.tsx`, and the sign-in styles.
   - Part 5 writes `AddedBy`, adds it to the record pages, timelines and dashboard, and writes `who.spec.ts` once Part 7's fixtures exist.
   - Part 7 writes the root scripts, `playwright.config.ts`, the fixtures, the token on the 15 API calls, and `auth.spec.ts`.
3. `npm run check` passes with `.env` present, then with `.env` renamed, then offline (Wi-Fi off).
4. By hand: `npm run dev` with the real `.env`. Supabase's tables are created and seeded on first start. Sign in as both people, add a record, see who added it, sign out.
5. Part 7: `render.yaml` and `.env.example`. Run `npm run build && npm start` and sign in on `http://localhost:8000` (success criterion 6). Create the Render service from `render.yaml`, enter the four settings, and sign in on its onrender.com address.

### Phase 2: search (Parts 3, 6 and 4)

1. Part 3: `test_search.py` first, then `routes/search.py`. Part 1 adds the router to `main.py`.
2. Part 6: `SearchBox.test.tsx` first, then `SearchBox.tsx`, then `search.spec.ts`.
3. Part 4 mounts `<SearchBox />` in `TopBar.tsx` and adds its styles.
4. `npm run check` passes. By hand: search by mouse and by keyboard, in both modes.

### Phase 3: the user menu (Parts 6 and 4)

1. Part 6: `mode.test.ts` and `UserMenu.test.tsx` first, then `mode.ts`, the `index.html` script and `UserMenu.tsx`, then `mode.spec.ts` and `screenshots.spec.ts`.
2. Part 4, in the same step since the toggle uses the old `mode.ts`: removes the toggle from `TopBar.tsx`, mounts `<UserMenu />`, and swaps the toggle's styles for the menu's.
3. `npm run check` passes. Run ui-check from `npm run dev:test`.

### Phase 4: finish

1. Part 7 brings the spec files, `TECH_STACK.md`, `STATUS.md` and `ui-check.md` up to date.
2. Measure the unit test times (see Proof) and fix any test over one second.
3. A person walks every section in a real browser against Supabase, signed in as each test person, in Light, Dark and System, and watches the console.

## Risks

1. **Test sign-in is a way in that skips Supabase.** If it were ever on in front of the team's data, anyone could sign in with `test-password`. Three guards: `settings.py` refuses to start with it on unless `DATABASE_URL` is SQLite, `render.yaml` never sets it, and `POST /api/test-sign-in` answers 404 when it is off. All three are tested. Test tokens are signed with a random key made at start, so a test token never works on any other server.
2. **The project's JWT keys.** A Supabase project still on the legacy HS256 secret publishes no keys, and every request would get 401. Phase 0 step 1 checks it. `PyJWKClient` caches the keys, so only the first request after a start waits for the fetch; on Render's free plan that adds to the wake-up time.
3. **Where the display name lives.** The Supabase docs don't say which `user_metadata` key the dashboard's "Display name" writes to. Phase 0 step 2 finds out from a real token before `auth.py` is final.
4. **SQLite and Postgres differ.** The tests run only on SQLite, so a Postgres-only failure would show up only by hand. Points to watch: naive `DATETIME` columns become `TIMESTAMP WITHOUT TIME ZONE` (fine, every time is naive local time), the activity `CHECK` compares two booleans (valid on both), and the sequences behind the ids (the seed never sets an id, so they stay right). Phase 1 step 4 runs the whole app on Supabase before Phase 2 starts.
5. **Supabase connections.** The direct connection needs IPv6, which Render doesn't have, so `DATABASE_URL` is the session pooler (port 5432), not the transaction pooler (6543), which breaks psycopg's prepared statements. The free plan allows few pooler connections, so the SQLAlchemy pool stays at its default of 5. `pool_pre_ping` recovers from connections the pooler closed.
6. **Render's build.** It isn't certain that Render's Python runtime has Node for `npm ci`, or which Python it picks. Phase 1 step 5 deploys early, while there is time to switch to a `node` runtime that installs uv, or to set `PYTHON_VERSION`. On the free plan the service sleeps after 15 minutes, so the first visit after that waits about a minute.
7. **Time zone.** Without `TZ` in Render, "today" is UTC and deals go late hours early. `TZ` is in `render.yaml` with `sync: false`. You enter the team's zone, such as `America/New_York`.
8. **`npm run seed` against Supabase deletes the team's data.** The prompt names the host. Never run it with `--yes` against Supabase once the team uses it.
9. **Unit test speed.** Running the migrations and making a signing key for every test would cost tens of milliseconds each. The template database is copied per test and the key is made once per session. JWKS fetches are replaced by a local key set, so no test waits on the network.
10. **Coverage stays at 80%.** `auth.ts` has two paths, and the Supabase one can't run in the end-to-end tests. Its unit tests mock `GoTrueClient`. The backend's Supabase path is covered with tokens signed by the local ES256 key.
11. **Two people at once.** The last save wins (decision 19). Two people dragging cards in one pipeline column at once can get positions out of order until the next refetch. Accepted for a small team.
12. **Tokens in `localStorage`.** A script injected into the page could read them. React escapes all text, the app renders no HTML from data, and there are no third-party scripts, so this is the same exposure every Supabase app has.
13. **Data left behind on sign-out.** Clearing the TanStack Query cache on sign-out is what stops the next person seeing the last one's data. A test checks it (Proof).
14. **Secrets scanning.** `test-password` and the fixed test emails live in test code and `auth.py`. If gitleaks flags them, add the files to `.gitleaks.toml`'s allowlist with a comment saying they are not real passwords, after asking you, as AGENTS.md requires.

## Proof

Success criteria from the intent, and the tests that prove each:

| Criterion | Proven by |
|---|---|
| 1. `npm run check` passes and never touches Supabase | `npm run check` with `.env`, without it, and offline (Phase 1 step 3); CI with no secrets; `test_platform.py` checks the tests' settings point at SQLite |
| 2. Signed out, sign-in screen and API refuses; signed in, everything as before | `test_auth.py`, `auth.spec.ts`, and every existing end-to-end test passing signed in |
| 3. Every record and activity shows who added it | `test_who.py`, `AddedBy.test.tsx`, `who.spec.ts` |
| 4. Search finds by part of a name in any case | `test_search.py`, `SearchBox.test.tsx`, `search.spec.ts` |
| 5. Theme remembered; System follows the device | `mode.test.ts`, `UserMenu.test.tsx`, `mode.spec.ts` |
| 6. The built app runs here as on Render, signed in against Supabase | `test_platform.py` (serving `dist`), and by hand: `npm run build && npm start` against Supabase, then the Render deploy |

### Backend unit tests (pytest)

`test_auth.py`:

- Every route in `app.routes` under `/api`, except `/api/health` and `/api/config`, answers 401 "Sign in required" with no header. The list is built from the app, so a future route is covered without editing the test.
- The same for a malformed token, an expired token, a token signed by another key, another issuer (another project), the wrong audience, and an `HS256` token on the Supabase path (algorithm confusion).
- A valid Supabase-style token (the local ES256 key) is accepted. The person comes from `sub`, `email` and the display name; the name falls back through `display_name`, `full_name` and `name` to none.
- A body or query field naming another person changes nothing: the person always comes from the token.
- The `users` row is created on the first request and updated when the email or name in the token changes.
- `GET /api/me`: name, email fallback, and initials ("Ana Ruiz" AR, "Cher" C, `ben.ode@…` BO, `ben@…` B).
- Test sign-in: right password gives a token that works; wrong password or unknown email gives 401; with test sign-in off, `POST /api/test-sign-in` is 404 and a test-style token is refused.

`test_platform.py`:

- A missing `DATABASE_URL`, `SUPABASE_URL` or `SUPABASE_PUBLISHABLE_KEY` stops with a message naming it. The Supabase settings are not needed with test sign-in on.
- Test sign-in with a `postgresql://` `DATABASE_URL` refuses to start.
- The migrations create every table on an empty database, record `001`, and do nothing when run again. Seeding happens only when they have just created the tables.
- Trusted hosts: `localhost` and `127.0.0.1` answer; another host gets 400; the `RENDER_EXTERNAL_HOSTNAME` host answers when set.
- With a stand-in `dist` folder: `/` and `/deals/3` get `index.html`, `/assets/x.js` gets the file, `/../pyproject.toml` does not escape `dist`, and `/api/nope` is a 404 JSON.
- `GET /api/config` gives only the URL, the publishable key and the test flag.
- The test settings point at SQLite and test sign-in, so no test can reach Supabase.

`test_who.py`:

- Creating each kind of record sets "Added by" and "Last changed by" to the creator.
- An edit by Ben changes "Last changed by" to `ben@example.test` and keeps "Added by".
- A move sets the moved deal's `updated_by` and leaves the renumbered deals' alone.
- Ticking a follow-up done sets the activity's `updated_by`.
- A stage change's entry is added by the mover; a contact made customer is last changed by the mover (decision 24).
- Sample data gives `null` for both.
- Timelines (deal and contact, with deal entries) and the dashboard's recent activity carry the names.
- A request body with `created_by` or `updated_by` is ignored.

`test_search.py`:

- Finds an organization, a contact and a deal by part of a name: start, middle and end.
- Upper, lower and mixed case; `é` finds `É`.
- `%` and `_` match only themselves.
- Spaces at either end are ignored; an empty or blank `q` gives three empty lists.
- At most 5 per group, sorted by name.
- A contact carries its organization; a deal its organization and stage.
- 401 without a token (also in `test_auth.py`'s sweep).

`test_seed.py`: the prompt names the host or file; `users` rows survive a reseed.

The existing backend tests pass unchanged, signed in as Ana.

### Frontend unit tests (Vitest)

- `auth.test.ts`:
  - picks Supabase or test sign-in from `/api/config`;
  - `signIn` maps a 400 to `'wrong-password'` and a network failure to `'unreachable'`;
  - `signOut` changes the session to signed out;
  - `getToken` returns the current token.
- `SignIn.test.tsx`:
  - both fields required;
  - "Signing in…" and a disabled button while waiting;
  - each error message;
  - on success the requested page shows.
- `App.test.tsx`:
  - signed out, any path shows the sign-in screen;
  - a 401 from any call shows it, keeping the URL;
  - signing out clears the cached data, so a second person's first render shows none of the first person's records.
- `AddedBy.test.tsx`: both names; "Sample data" for `null`; a person shown by email.
- `Timeline.test.tsx`, `records.test.tsx`, `Dashboard.page.test.tsx`: the name shows where R44 says.
- `SearchBox.test.tsx`:
  - nothing is fetched before 200 ms;
  - groups in order, and an empty group is left out;
  - the stage badge on deals;
  - the no-match and error messages;
  - the last results stay while a new search loads;
  - Down, Up, Enter on the highlighted result and on none (the first result), Esc, and a click outside;
  - opening a result navigates and clears the box;
  - the combobox ARIA attributes.
- `mode.test.ts`:
  - `light`, `dark` and `system` are saved and read;
  - nothing saved, an unknown value, or unreadable storage gives `system`;
  - System resolves from `matchMedia` and follows its `change` event;
  - a saved `light` or `dark` from before is kept.
- `UserMenu.test.tsx`:
  - initials on the button, labelled "Account menu";
  - name and email, and the email only once when there is no name;
  - the current theme ticked; choosing one applies and saves it;
  - Sign out signs out;
  - works from the keyboard.
- `TopBar.test.tsx`: the search box and the menu button are in the bar; no toggle.

The existing Vitest tests pass, rendered signed in.

### End-to-end tests (Playwright)

Every test runs on the test servers with test sign-in, signed in as Ana unless it says otherwise, and fails on any console error or warning.

- `auth.spec.ts`:
  - signed out, `/`, `/deals`, `/contacts/1` and `/nope` show the sign-in screen and no top bar;
  - signing in at `/deals/3` opens deal 3;
  - a wrong password shows "Email or password is incorrect.";
  - an empty field is caught before sending;
  - the session survives a reload and a new tab;
  - a session ended by the server (token removed) returns to the sign-in screen on the next action, and signing in comes back to the same page;
  - Sign out shows the sign-in screen, and the back button shows no data;
  - a direct API call without a token gets 401.
- `who.spec.ts`:
  - Ana adds an organization and its page says "Added by Ana Ruiz · Last changed by Ana Ruiz";
  - signed in as Ben, an edit changes it to "Last changed by ben@example.test";
  - an activity Ana logs shows "Ana Ruiz" in the deal's timeline, the contact's timeline and the dashboard's recent activity;
  - a sample record shows "Sample data".
- `search.spec.ts`:
  - typing "acme" in any case lists the matching organization, and its contacts and deals by part of a name;
  - a click opens the organization;
  - Down, Down, Enter opens the second result;
  - Esc closes;
  - "zzz" shows the no-match message;
  - the search box is on record pages and the not-found page.
- `mode.spec.ts`:
  - with nothing saved the app follows an emulated dark device, and switches to light when the emulation changes;
  - choosing Dark in the menu keeps dark after a reload, even with the device light;
  - choosing Light the same the other way;
  - choosing System follows the device again;
  - a saved Dark is on before the app appears (no flash);
  - an unknown saved value opens in System;
  - the menu works from the keyboard and is on record pages and the not-found page;
  - the dark expected-revenue shade still matches its key swatch.
- `screenshots.spec.ts`: still saves the dark-mode screenshots with `SCREENSHOTS=1`, signed in.
- Every existing spec (`organizations`, `contacts`, `deals`, `pipeline`, `timeline`, `dashboard`, `reset`, `start`) passes signed in, with its API calls carrying the token.

### Speed and isolation

- Each unit test runs in under one second on this computer. Check with `uv run pytest --durations=10` and Vitest's per-test times, and fix the slowest before calling it done. Not enforced in CI, whose machine is slower.
- `npm run check` passes three times: with `.env`, with `.env` renamed away, and with the network off. Each must pass the first time; a test that fails and then passes is flaky, and is fixed or listed in `docs/STATUS.md`.
