# Spec: Platform

How Accountable runs, stores its data and is built: running it, the database, the API, the frontend's structure, hosting on Render and the sample data. Part of `docs/spec.md`.

## Decisions

2\. **First install.** `npm run dev` needs `npm install` first, and Node 24+ and uv on the machine. A root `postinstall` script runs `uv sync`. It also needs a `.env` with the three settings (R39): copy `.env.example` and fill it in. `docs/STATUS.md` says so in its run instructions.

3\. **Sample data stays fresh.** The seed computes every date relative to the day it runs ("won 4 months ago", "follow-up due in 2 days").

14\. **"Today" and time zones.** Everything uses the backend's local date and time, from its `TZ` setting. On this computer that is the computer's own time zone. Render runs in UTC unless `TZ` is entered with the other settings, so the team's time zone is entered there (R38). Late deals and overdue follow-ups are judged against that date, computed by the backend.

18\. **One database for the team.** The team's data lives in Postgres on Supabase, reached through SQLAlchemy Core with no raw SQL, so the same code runs on the SQLite files the tests use. The old `data/accountable.db` is no longer read, and its data is not moved: Supabase starts with the sample data.

19\. **Other people's changes.** There are no live updates. A page shows other people's changes when it is opened, and again when the browser window regains focus. When two people save the same record, the last save wins.

## Requirements

### General

- R1. `npm run dev` reads `.env`, starts the backend and frontend together and opens the browser at the dashboard. It needs an internet connection, for Supabase. When a setting is missing, the backend stops with a message that names it, such as "DATABASE_URL is not set. Copy .env.example to .env and fill it in." It works on Mac, Linux and Windows.
- R2. Data lives in the Postgres database that `DATABASE_URL` names, on Supabase (decision 18). Each time it starts, the backend runs the migrations the database has not had yet. When they have just created the tables, it fills them with the sample data.
- R3. Every change is saved straight away through the API. It survives a browser refresh and an app restart.
- R4. `npm run seed` asks "This deletes all data in <database host> and restores the sample data. Continue? (y/N)" and does nothing unless the answer is `y`. The question names the host, because on Supabase this resets the whole team's data. `npm run seed -- --yes` skips the question.
- R5. Tests use SQLite database files of their own, set by `DATABASE_URL` in the test setup. They never read `.env`, never reach Supabase or any other address on the internet, and pass the same with or without `.env`. CI needs no secrets.
- R6. Everyone signs in (R40). The theme is System by default, with Light and Dark (R34–R36). Laid out for laptop and desktop screens 1280 px wide and up.
- R7. No errors or warnings in the browser console during normal use. Forms check required fields before sending, so a missing field never shows as a failed request.
- R8. The API answers only requests addressed to `localhost`, `127.0.0.1` or, on Render, the service's own onrender.com host (from `RENDER_EXTERNAL_HOSTNAME`, which Render sets). A web page cannot reach it through DNS rebinding.

### Running it built, and on Render

- R37. `npm run build` builds the frontend into `frontend/dist`. `npm start` runs the built app the way Render runs it: one FastAPI server on `$PORT` (8000 when unset) that reads `.env`, runs the migrations, serves the API under `/api` and the built frontend at every other path. A path that is not a file gets `index.html`, so the app's own routes work on a reload. Signed in against Supabase, it works as it does under `npm run dev`.
- R38. `render.yaml` describes one web service on Render's free plan: its build command installs the dependencies and builds the frontend, its start command is the same as `npm start`, and its health check is `GET /api/health`. It declares `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `ALLOWED_EMAILS` and `TZ` with `sync: false`, so their values are entered in Render and never written in the file. The app answers at its onrender.com address. On the free plan the service sleeps after 15 minutes without a request, so the first visit after that waits while it wakes.
- R39. The settings are `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` and `ALLOWED_EMAILS` (the team's emails, separated by commas; decision 21), kept in `.env` on this computer. `.env` is git-ignored. `.env.example` lists them with placeholder values and says where in Supabase's dashboard to find each. `DATABASE_URL` is Supabase's session pooler connection string, which Render can reach; the direct connection needs IPv6. The publishable key is the only Supabase key the app uses, and it is safe in the browser.

### Sample data

- R33. Dates relative to the day the seed runs. At least: 12 organizations across 6+ industries; 40 contacts at all three statuses; 40 deals at every stage, with 15+ Won spread over the last 12 months, 5+ Lost, open deals closing over the next 4 months and 4+ open deals already late; 80+ activities across contacts and deals, with stage-change entries for deals that have moved, 5+ follow-ups due in the next 7 days and 3+ overdue. Names and companies are fictional and realistic. Sample records have no author: they show "Sample data" as who added and last changed them (decision 22).

## Design

### Architecture

```
npm run dev:
browser ──► Vite dev server :5173 (React app) ──► Supabase Auth (sign-in)
                │  /api/* proxied
                ▼
            FastAPI :8000 ──► SQLAlchemy Core ──► Postgres on Supabase
                  └─► Supabase Auth's public keys, to check tokens

npm start and Render:
browser ──► FastAPI :$PORT (frontend/dist and /api) ──► Postgres on Supabase
   └─► Supabase Auth (sign-in)

Tests:
browser ──► Vite and FastAPI on their own ports ──► SQLite test file
            (test sign-in, decision 20: no Supabase)
```

- Root `package.json`: workspace `frontend/`. Scripts:
  - `dev`: `concurrently` runs `uv run python -m backend.app.serve` (which reads `.env` and checks the settings before starting uvicorn on 8000) and the frontend dev server with `--open`.
  - `dev:test`: the same app through `serve --test`: test sign-in on `data/dev-test.db`, seeded when new, for ui-check. It needs no `.env` and no internet connection.
  - `build`: builds the frontend into `frontend/dist`.
  - `start`: `uv run python -m backend.app.serve`, serving the built app as Render does (R37).
  - `test`: backend pytest, then frontend type check and Vitest, then Playwright.
  - `seed`: `uv run --env-file .env python -m backend.app.seed`; it stops with a message when there is no `.env`.
  - `postinstall`: `uv sync` and `lefthook install`.
- The backend owns every business rule (R9–R15, late, totals, funnel, who added and changed, search). The frontend displays what it gets and does optimistic updates only on the pipeline.

### Backend (`backend/app/`)

| File | Job |
|---|---|
| `serve.py` | entry point for `dev`, `dev:test` and `start`: loads `.env` (the only code that reads it), or with `--test` sets test sign-in on `data/dev-test.db`, checks the settings, then runs uvicorn on `--host` and `$PORT` |
| `settings.py` | reads `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `ALLOWED_EMAILS` and `ACCOUNTABLE_TEST_SIGN_IN` from the environment; stops with a clear message when one is missing (R1) or test sign-in is on with a database that is not SQLite (decision 20) |
| `db.py` | engine from `DATABASE_URL`, `MetaData` with the tables, `foreign_keys=ON` on SQLite, runs the migrations, seeds when the tables are new |
| `migrations/` | numbered migrations, run in order on start and recorded in `schema_migrations`: `001` creates the tables; `002` turns on row level security on every table on Postgres, so Supabase's own REST API, reachable with the publishable key, shows no rows (the backend connects as the tables' owner, which RLS does not restrict) |
| `auth.py` | checks the token on every request, keeps the `users` row up to date, and gives routes the signed-in person (decision 21); test sign-in (decision 20) |
| `models.py` | Pydantic request and response models |
| `queries.py` | shared reads and lookups, such as 404 for an unknown id, and the names of who added and changed a record |
| `rules.py` | stage probabilities, stage change side effects, late, overdue, date helpers |
| `routes/*.py` | one router per resource, plus `dashboard.py`, `search.py` and `me.py` |
| `seed.py` | sample data generator and the `seed` CLI with the confirm prompt and `--yes` |
| `main.py` | FastAPI app, trusted-host check (R8), routers under `/api`, and the built frontend at every other path (R37) |

Tables (SQLAlchemy Core):

```
users          id (Supabase user id), email, name NULL
organizations  id, name, website, industry, notes,
               created_by → users NULL, updated_by → users NULL
contacts       id, name, email, phone, job_title, status,
               organization_id → organizations ON DELETE SET NULL,
               created_by → users NULL, updated_by → users NULL
deals          id, name, value INTEGER, probability INTEGER, stage, close_date DATE,
               position INTEGER, organization_id → organizations ON DELETE SET NULL,
               contact_id → contacts ON DELETE SET NULL,
               created_by → users NULL, updated_by → users NULL
activities     id, type (note|call|email|stage_change), description, happened_at DATETIME,
               follow_up_date DATE NULL, done BOOLEAN,
               contact_id → contacts ON DELETE CASCADE NULL,
               deal_id → deals ON DELETE CASCADE NULL,
               created_by → users NULL, updated_by → users NULL
               CHECK exactly one of contact_id, deal_id
```

The deletion rules come from the foreign keys, so they hold however a row is deleted. `created_by` and `updated_by` are empty only on sample data. A `users` row is never deleted, so a person removed from Supabase still shows by name on what they added.

API (JSON, all under `/api`). Every route except `GET /health` and `GET /config` needs a valid token and answers 401 without one (R41):

| Method and path | Notes |
|---|---|
| `GET /health` | `{ok: true}`. No sign-in needed |
| `GET /config` | `{supabase_url, supabase_publishable_key, test_sign_in}`, all safe to show anyone. No sign-in needed |
| `POST /test-sign-in` | only with test sign-in on (decision 20); 404 otherwise |
| `GET /me` | the signed-in person: `{id, name, email, initials}`; `name` is `null` when they have no display name, and `initials` already fall back to the email (decision 22) |
| `GET/POST /organizations`, `GET/PATCH/DELETE /organizations/{id}` | GET one includes contacts and deals; list includes counts and open value |
| `GET/POST /contacts`, `GET/PATCH/DELETE /contacts/{id}` | GET one includes organization, deals, timeline |
| `GET/POST /deals`, `GET/PATCH/DELETE /deals/{id}` | each deal includes `expected_revenue` and `late`; GET one includes timeline |
| `POST /deals/{id}/move` | body `{stage, index}`; sets stage (with side effects) and renumbers positions in the old and new columns in one transaction |
| `GET /{organizations,contacts,deals}/{id}/delete-impact` | counts for the delete dialog (R14) |
| `POST /activities`, `PATCH/DELETE /activities/{id}` | refuses to change or delete `stage_change` (409) |
| `GET /search?q=` | top-bar search (R46) |
| `GET /dashboard` | every R31 figure in one response |

Every organization, contact, deal and timeline entry in a response carries `created_by` and `updated_by`: the person's name (decision 22), or `null` for sample data, which the frontend shows as "Sample data". Requests never send them: the backend sets them from the token.

Validation errors return 422 with a field-level message the form shows next to the field. Unknown ids return 404.

Table search and sort happen in the browser: a small team's data is a few thousand rows at most. The top-bar search runs on the server. `shortcut: client-side table search/sort, move to server-side when data reaches ~10k rows.`

### Frontend (`frontend/src/`)

Libraries:

| Need | Library |
|---|---|
| Routing | React Router |
| Server data, caching, refetch | TanStack Query |
| Tables | TanStack Table |
| Charts | Recharts |
| Drag and drop | dnd-kit (`core`, `sortable`) |
| Dialogs, menus, checkbox | Radix UI primitives |
| Sign-in and the session | `@supabase/auth-js`, Supabase's Auth-only client: the browser never queries the database |
| Icons | lucide-react |
| Dates | date-fns |
| Fonts | `@fontsource/instrument-sans`, `@fontsource/instrument-serif`, `@fontsource/jetbrains-mono` |

Routes: `/` dashboard, `/organizations`, `/organizations/:id`, `/contacts`, `/contacts/:id`, `/deals`, `/deals/:id`, `/pipeline`. Any other path says "This page does not exist." Signed out, every path shows the sign-in screen (R40).

Where things are:

| Path | Job |
|---|---|
| `api.ts` | API calls and types; adds the token to every call, and on a 401 returns the app to the sign-in screen |
| `auth.ts` | sign-in, sign-out and the session, through Supabase Auth or test sign-in as `GET /api/config` says |
| `format.ts` | money, dates, relative times, plurals (initials come from `GET /api/me`) |
| `mode.ts` | the theme store: `readTheme`, `saveTheme` and `useTheme` (Light, Dark or System, following the device in System through `matchMedia`) (R35) |
| `index.html` | a small inline script that reads the saved theme, works out System from the device's setting and sets the mode on `<html>` before the app loads (R35) |
| `pipeline.ts` | the board's layout, moves, put-back of a refused move, totals |
| `pages/` | one file per section; `records.tsx` holds the three record pages; `SignIn.tsx` the sign-in screen |
| `forms/` | `OrganizationForm`, `ContactForm`, `DealForm` |
| `components/` | `TopBar`, `SearchBox` (R46–R47), `UserMenu` (R43), `DataTable` (search, sort, row actions, empty state), `RecordDialog` (form in a dialog), `ConfirmDelete` (fetches delete impact), `Timeline`, `ActivityForm`, `AddedBy` (R44), `Badges` (`StageBadge`, `StatusBadge`, `LateTag`, `OverdueTag`) |
| `theme.css` | every style: tokens below for both modes, and the shared classes. No UI kit, so the brand is not fighting a default theme. Components and charts take every color from these tokens, with no color values of their own |
