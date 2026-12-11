# Spec: Platform

How Accountable runs, stores its data and is built: running it, the database, the API, the frontend's structure and the sample data. Part of `docs/spec.md`.

## Decisions

2\. **First install.** `npm run dev` needs `npm install` first, and Node 24+ and uv on the machine. A root `postinstall` script runs `uv sync`. `docs/STATUS.md` says so in its run instructions.

3\. **Sample data stays fresh.** The seed computes every date relative to the day it runs ("won 4 months ago", "follow-up due in 2 days").
14\. **"Today" and time zones.** Everything uses the computer's local date and time. Late deals and overdue follow-ups are judged against the local date, computed by the backend.

## Requirements

### General

- R1. `npm run dev` starts the backend and frontend together and opens the browser at the dashboard. It needs no internet connection. It works on Mac, Linux and Windows.
- R2. Data lives in one SQLite file (`data/accountable.db`, git-ignored). When the file does not exist, the backend creates it and fills it with sample data.
- R3. Every change is saved straight away through the API. It survives a browser refresh and an app restart.
- R4. `npm run seed` asks "This deletes all data and restores the sample data. Continue? (y/N)" and does nothing unless the answer is `y`. `npm run seed -- --yes` skips the question.
- R5. Tests use their own database file, set by the `ACCOUNTABLE_DB` environment variable. Running `npm test` never touches `data/accountable.db`.
- R6. Light mode by default, with a dark mode (R34–R36). Laid out for laptop and desktop screens 1280 px wide and up. No sign-in.
- R7. No errors or warnings in the browser console during normal use. Forms check required fields before sending, so a missing field never shows as a failed request.
- R8. The API answers only requests addressed to `localhost` or `127.0.0.1`, so a web page cannot reach it through DNS rebinding.

### Sample data

- R33. Dates relative to the day the seed runs. At least: 12 organizations across 6+ industries; 40 contacts at all three statuses; 40 deals at every stage, with 15+ Won spread over the last 12 months, 5+ Lost, open deals closing over the next 4 months and 4+ open deals already late; 80+ activities across contacts and deals, with stage-change entries for deals that have moved, 5+ follow-ups due in the next 7 days and 3+ overdue. Names and companies are fictional and realistic.

## Design

### Architecture

```
browser ──► Vite dev server :5173 (React app)
                │  /api/* proxied
                ▼
            FastAPI :8000 ──► SQLAlchemy Core ──► SQLite file
```

- Root `package.json`: workspace `frontend/`. Scripts:
  - `dev`: `concurrently` runs `uv run uvicorn backend.app.main:app --port 8000` and the frontend dev server with `--open`.
  - `test`: backend pytest, then frontend type check and Vitest, then Playwright.
  - `seed`: `uv run python -m backend.app.seed`.
  - `postinstall`: `uv sync`.
- The backend owns every business rule (R9–R15, late, totals, funnel). The frontend displays what it gets and does optimistic updates only on the pipeline.

### Backend (`backend/app/`)

| File | Job |
|---|---|
| `db.py` | engine from `ACCOUNTABLE_DB` (default `data/accountable.db`), `MetaData` with the tables, `foreign_keys=ON`, create and seed when new |
| `models.py` | Pydantic request and response models |
| `queries.py` | shared reads and lookups, such as 404 for an unknown id |
| `rules.py` | stage probabilities, stage change side effects, late, overdue, date helpers |
| `routes/*.py` | one router per resource, plus `dashboard.py` |
| `seed.py` | sample data generator and the `seed` CLI with the confirm prompt and `--yes` |
| `main.py` | FastAPI app, trusted-host check (R8), routers under `/api` |

Tables (SQLAlchemy Core):

```
organizations  id, name, website, industry, notes
contacts       id, name, email, phone, job_title, status,
               organization_id → organizations ON DELETE SET NULL
deals          id, name, value INTEGER, probability INTEGER, stage, close_date DATE,
               position INTEGER, organization_id → organizations ON DELETE SET NULL,
               contact_id → contacts ON DELETE SET NULL
activities     id, type (note|call|email|stage_change), description, happened_at DATETIME,
               follow_up_date DATE NULL, done BOOLEAN,
               contact_id → contacts ON DELETE CASCADE NULL,
               deal_id → deals ON DELETE CASCADE NULL
               CHECK exactly one of contact_id, deal_id
```

The deletion rules come from the foreign keys, so they hold however a row is deleted.

API (JSON, all under `/api`):

| Method and path | Notes |
|---|---|
| `GET /health` | `{ok: true}` |
| `GET/POST /organizations`, `GET/PATCH/DELETE /organizations/{id}` | GET one includes contacts and deals; list includes counts and open value |
| `GET/POST /contacts`, `GET/PATCH/DELETE /contacts/{id}` | GET one includes organization, deals, timeline |
| `GET/POST /deals`, `GET/PATCH/DELETE /deals/{id}` | each deal includes `expected_revenue` and `late`; GET one includes timeline |
| `POST /deals/{id}/move` | body `{stage, index}`; sets stage (with side effects) and renumbers positions in the old and new columns in one transaction |
| `GET /{organizations,contacts,deals}/{id}/delete-impact` | counts for the delete dialog (R14) |
| `POST /activities`, `PATCH/DELETE /activities/{id}` | refuses to change or delete `stage_change` (409) |
| `GET /dashboard` | every R31 figure in one response |

Validation errors return 422 with a field-level message the form shows next to the field. Unknown ids return 404.

Search and sort happen in the browser: one user's data is a few thousand rows at most. `shortcut: client-side search/sort, move to server-side when data reaches ~10k rows or multi-user arrives.`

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
| Icons | lucide-react |
| Dates | date-fns |
| Fonts | `@fontsource/instrument-sans`, `@fontsource/instrument-serif`, `@fontsource/jetbrains-mono` |

Routes: `/` dashboard, `/organizations`, `/organizations/:id`, `/contacts`, `/contacts/:id`, `/deals`, `/deals/:id`, `/pipeline`. Any other path says "This page does not exist."

Where things are:

| Path | Job |
|---|---|
| `api.ts` | API calls and types |
| `format.ts` | money, dates, relative times, plurals |
| `index.html` | a small inline script that reads the saved mode and sets it on `<html>` before the app loads (R35) |
| `pipeline.ts` | the board's layout, moves, put-back of a refused move, totals |
| `pages/` | one file per section; `records.tsx` holds the three record pages |
| `forms/` | `OrganizationForm`, `ContactForm`, `DealForm` |
| `components/` | `TopBar`, `DataTable` (search, sort, row actions, empty state), `RecordDialog` (form in a dialog), `ConfirmDelete` (fetches delete impact), `Timeline`, `ActivityForm`, `Badges` (`StageBadge`, `StatusBadge`, `LateTag`, `OverdueTag`) |
| `theme.css` | every style: tokens below for both modes, and the shared classes. No UI kit, so the brand is not fighting a default theme. Components and charts take every color from these tokens, with no color values of their own |
