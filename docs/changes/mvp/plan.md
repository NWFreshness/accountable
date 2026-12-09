# Plan: building the Accountable MVP

How to build what `docs/intent.md` asks for and `docs/spec.md` designs. The visual target is mockup D (`docs/mockups/d-combined-*`): mockup C's top bar and dashboard, and mockup B's pipeline. Where the spec's "Visual design" section describes the sidebar layout of mockup A, mockup D wins. Phase 0 updates the spec to say so.

## Files that change

Nothing exists yet, so every file below is new except the three docs at the end.

### Root

| File | Purpose |
|---|---|
| `package.json` | npm workspace `frontend/`; scripts `dev`, `test`, `seed`, `postinstall` (`uv sync`); dev dependencies `concurrently`, `@playwright/test` |
| `package-lock.json` | lock file |
| `pyproject.toml`, `uv.lock` | Python 3.12 project: `fastapi`, `uvicorn`, `sqlalchemy`; dev group `pytest`, `httpx` |
| `.gitignore` | add `data/`, `test-results/`, `playwright-report/`, `.venv/` |
| `playwright.config.ts` | Chrome channel, `webServer` starting backend and frontend on test ports with `ACCOUNTABLE_DB` pointing at a test file |

### Backend (`backend/`)

| File | Purpose |
|---|---|
| `backend/__init__.py`, `backend/app/__init__.py` | packages |
| `backend/app/main.py` | FastAPI app, routers under `/api` |
| `backend/app/db.py` | engine from `ACCOUNTABLE_DB`, table definitions, `PRAGMA foreign_keys=ON` on every connection, create and seed when the file is new |
| `backend/app/models.py` | Pydantic request and response models |
| `backend/app/rules.py` | stage probabilities, `today()`, late, overdue, stage-change side effects (R9–R13) |
| `backend/app/routes/organizations.py` | CRUD, list counts, delete impact |
| `backend/app/routes/contacts.py` | CRUD, detail with deals and timeline, delete impact |
| `backend/app/routes/deals.py` | CRUD, `POST /deals/{id}/move`, detail with timeline, delete impact |
| `backend/app/routes/activities.py` | create, update, delete; refuses `stage_change` |
| `backend/app/routes/dashboard.py` | every R31 figure |
| `backend/app/seed.py` | sample data relative to today, `python -m backend.app.seed [--yes]` |
| `backend/tests/conftest.py` | temporary database per test, `TestClient`, fixed `today()` |
| `backend/tests/test_*.py` | see Proof |

### Frontend (`frontend/`)

| File | Purpose |
|---|---|
| `frontend/package.json`, `vite.config.ts`, `tsconfig.json`, `index.html` | Vite React TypeScript app; `/api` proxied to the backend |
| `frontend/src/main.tsx`, `App.tsx` | router, Query client, fonts import |
| `frontend/src/theme.css` | brand tokens from the spec, base type |
| `frontend/src/api.ts` | typed fetch helpers and Query keys |
| `frontend/src/format.ts` | money, short money, dates, "days late", relative time |
| `frontend/src/components/TopBar.tsx` | wordmark, tabs, search, Add deal (mockup D) |
| `frontend/src/components/DataTable.tsx` | TanStack Table: search, sort, row actions, empty state |
| `frontend/src/components/RecordDialog.tsx`, `ConfirmDelete.tsx` | Radix dialogs; field errors from 422 responses; delete-impact text |
| `frontend/src/components/Timeline.tsx`, `ActivityForm.tsx` | timeline entries, log, edit, delete, done checkbox |
| `frontend/src/components/Badges.tsx` | stage, status, Late, Overdue |
| `frontend/src/forms/*.tsx` | organization, contact and deal forms |
| `frontend/src/pages/Dashboard.tsx` | Recharts line and bars, open pipeline tracks, funnel steps, follow-ups, recent activity |
| `frontend/src/pages/Organizations.tsx`, `OrganizationPage.tsx` | table and record page |
| `frontend/src/pages/Contacts.tsx`, `ContactPage.tsx` | table with status filter, record page |
| `frontend/src/pages/Deals.tsx`, `DealPage.tsx` | table with late tag, record page |
| `frontend/src/pages/Pipeline.tsx` | dnd-kit board, optimistic totals, add in column |
| `frontend/src/**/*.test.ts(x)` | see Proof |

### End to end (`e2e/`)

| File | Purpose |
|---|---|
| `e2e/fixtures.ts` | fresh seeded test database per test file; fails a test on any console error |
| `e2e/*.spec.ts` | see Proof |

### Docs

| File | Change |
|---|---|
| `docs/spec.md` | visual design points at mockup D; top bar replaces sidebar |
| `docs/STATUS.md` | how to install and run; progress after each phase |
| `docs/plan.md` | this file |

## Order of work

Each phase ends with `npm test` passing and a line in `docs/STATUS.md`.

### Phase 0: skeleton

1. Update `docs/spec.md` to point the visual design at mockup D.
2. Root `package.json` with the workspace and scripts, `pyproject.toml`, `.gitignore`.
3. Vite React TypeScript app in `frontend/` with one placeholder page.
4. FastAPI app with `GET /api/health`.
5. `playwright.config.ts` and one smoke test that opens the app.
6. One trivial pytest and one trivial Vitest, so `npm test` runs all three suites.

Done when `npm install && npm run dev` opens the placeholder page on Mac, Linux and Windows path rules (no shell-only syntax in scripts), and `npm test` passes.

### Phase 1: backend data and rules

1. Tables in `db.py`, with foreign keys switched on for every connection.
2. `rules.py`: stage probabilities, late, overdue, and the stage-change side effects.
3. CRUD routes for organizations, contacts, deals and activities, plus delete impact.
4. `POST /deals/{id}/move`, which renumbers positions in one transaction.
5. `GET /dashboard`.
6. `seed.py`: sample data relative to today, the confirmation prompt and `--yes`; seed on first start.

Done when every backend test in Proof passes. Written test-first: each rule gets its failing test before its code.

### Phase 2: frontend shell

1. `theme.css` tokens, `@fontsource` fonts, base type.
2. `TopBar` and routes for all five sections, with empty pages.
3. `api.ts` with TanStack Query, `format.ts`, badges.

Done when every route renders under the top bar with no console errors.

### Phase 3: tables and record pages

1. `DataTable`, `RecordDialog`, `ConfirmDelete`.
2. Organizations, Contacts (with status filter) and Deals tables.
3. Organization, contact and deal pages.
4. `Timeline` and `ActivityForm`: log, edit, delete, mark a follow-up done.

Done when success criteria 2, 3 and 5 pass end to end.

### Phase 4: pipeline

1. Six columns in mockup B's style, with the summary strip.
2. dnd-kit drag across and within columns, with keyboard support.
3. Optimistic update of positions and totals; roll back and show an error if the move fails.
4. Add deal straight into a column.

Done when success criterion 4 passes end to end.

### Phase 5: dashboard

1. Figures from `GET /dashboard`.
2. Revenue won line with deals-won bars on the same months, open pipeline tracks, funnel steps, follow-ups, recent activity (mockup C).
3. Refetch each time the dashboard opens.

Done when success criteria 6 and 7 pass end to end and the page matches mockup D by eye.

### Phase 6: finish

1. Fill any gaps in the end-to-end suite.
2. A person walks every section and action in a real browser, the way a salesperson would, with the console open (success criterion 8).
3. Fix what the walk-through finds.
4. Final `docs/STATUS.md`: prerequisites, `npm install`, `npm run dev`, `npm run seed`, `npm test`.

## Risks

| Risk | What could go wrong | Mitigation |
|---|---|---|
| SQLite foreign keys | SQLite ignores `ON DELETE` unless `PRAGMA foreign_keys=ON` is set on each connection, so deletes would silently break R14 | set it in a SQLAlchemy `connect` event; tests check both cascade and set-null |
| Cross-platform scripts | `VAR=x cmd`, `rm` and `&&` chains break on Windows | use `concurrently` for `dev`, pass the test database path through Playwright's `webServer.env` and pytest fixtures, no shell syntax in scripts |
| Prerequisites | a non-technical user may not have Node 24+, uv or Chrome | `docs/STATUS.md` lists them with download links; `postinstall` runs `uv sync` |
| Chrome for end-to-end tests | `TECH_STACK.md` asks for installed Google Chrome; this machine only has Chromium | config uses `channel: 'chrome'`; install Chrome here, or the tests fail on this machine |
| Pipeline drag and drop | dnd-kit sorting across containers is the hardest UI part; drops can land in the wrong place or flicker on refetch | build it on its own in phase 4; the server returns the new positions and the client uses them; end-to-end tests drag across and within columns and reload |
| Optimistic totals | totals update before the server replies, so a rejected move leaves wrong figures | TanStack Query `onMutate` snapshot and `onError` rollback; a unit test for the rollback |
| "Today" in tests | late, overdue and the 12-month window depend on the date, so tests can pass today and fail next month | backend tests patch `rules.today()`; the seed is relative to today, so end-to-end tests stay valid on any date |
| Time zones | the backend and browser may disagree on "today" near midnight | the backend computes late, overdue and month buckets; the frontend only displays them |
| Fonts offline | Google Fonts needs the internet | `@fontsource` packages bundled by Vite |
| Spec decisions not yet confirmed | the 14 concerns in `docs/spec.md` hold decisions the user has not approved, such as the cumulative funnel and the close date on Won | ask before phase 1; each is a small change while only the backend exists |
| Spec and mockup drift | the spec text describes mockup A's sidebar; the mockup chosen is D | phase 0 updates the spec |
| Scope creep | adding features outside the intent | `docs/intent.md`'s "Not in the MVP" list is the boundary |

## Proof

`npm test` runs all three suites and fails if any test fails. Every suite uses its own database, never `data/accountable.db`.

### Backend unit tests (pytest, `backend/tests/`)

- `test_rules.py`
  - each stage's usual probability
  - a new deal takes its stage's probability unless one is given
  - a stage change sets the new stage's probability
  - a stage change in the same request as a different probability keeps the sent probability
  - a hand-set probability survives edits that do not change the stage
  - a deal is late only when open and its close date is before today
  - a follow-up is overdue only when not done and its date is before today
- `test_stage_change.py`
  - a stage change adds one `stage_change` entry with "Moved from X to Y"
  - moving to Won makes the main contact a customer
  - moving out of Won leaves the contact a customer
  - moving to Won with no main contact succeeds
  - moving to Won or Lost sets an empty or future close date to today and keeps a past one
  - changing the stage by edit and by move behaves the same
- `test_move.py`
  - move within a column puts the deal at the given index and renumbers the rest
  - move across columns renumbers both columns
  - move to an out-of-range index puts the deal at the end
  - a new deal goes to the bottom of its column
- `test_crud.py`
  - each record saves with only its required fields
  - missing required fields return 422 with the field named
  - unknown ids return 404
  - updates and deletes persist across a new engine (restart)
- `test_delete.py`
  - deleting an organization keeps its contacts and deals with no organization
  - deleting a contact deletes its activities and keeps its deals with no main contact
  - deleting a deal deletes its activities, stage-change entries included
  - delete-impact counts match what is then deleted or kept
- `test_activities.py`
  - an activity needs exactly one of contact or deal
  - `stage_change` entries cannot be edited or deleted (409)
  - a contact's timeline includes their deals' activities, newest first, marked with the deal's name
  - changing a deal's main contact moves its history to the new contact's timeline
- `test_dashboard.py`
  - open pipeline value and count
  - expected revenue is the sum of value times probability
  - revenue and deals won per month cover the current month and the 11 before, by close date
  - the funnel is cumulative and leaves Lost out
  - recent activity lists the 10 latest entries
  - follow-ups list overdue first, then those due in the next 7 days, and leave out done ones
- `test_seed.py`
  - a new database is seeded on start
  - the seed meets R33's counts: every stage, every status, late deals, overdue and upcoming follow-ups
  - `seed` without `--yes` does nothing unless the answer is `y`
  - `seed --yes` replaces all data with the sample data

### Frontend unit tests (Vitest)

- `format.test.ts`: money with `$` and commas, short money (`$1.67M`, `$844k`), dates, "1 day late" and "3 days late"
- `Badges.test.tsx`: Late and Overdue show only when the data says so
- `DataTable.test.tsx`: search filters rows, heading click sorts and reverses, empty and no-match states
- `ConfirmDelete.test.tsx`: shows the delete-impact counts in the R14 wording
- `Pipeline.test.tsx`: column and board totals after an optimistic move; rollback restores them when the move fails
- `ActivityForm.test.tsx`: happened-at defaults to now; field errors from a 422 show next to the field

### End-to-end tests (Playwright with installed Chrome, `e2e/`)

Each test starts from fresh sample data and fails on any console error.

- `start.spec.ts` (criterion 1): the app opens on the dashboard with sample data on every section
- `organizations.spec.ts`, `contacts.spec.ts`, `deals.spec.ts` (criterion 2): add with only the required fields, search, sort, edit, delete with the confirmation text, and see each change after a reload
- `contacts.spec.ts` (criterion 3): the status filter shows only the chosen status; each record page shows its linked records
- `pipeline.spec.ts` (criterion 4)
  - drag a card to another column: stage and probability change, on the board and in the deals table
  - drag a card higher and lower in its own column and drop it in the middle of another: it stays there after a reload
  - board and column totals change as soon as the card drops
  - a deal added in a column starts at that stage
  - late cards show the Late tag
  - moving a deal to Won makes its main contact a customer
- `timeline.spec.ts` (criterion 5)
  - an activity with a follow-up, logged on a deal, shows on the deal's and its main contact's timelines, newest first
  - a stage change adds an entry to the timeline
  - the follow-up shows on the dashboard until it is marked done
- `dashboard.spec.ts` (criterion 6): the figures match `GET /dashboard`; they change after a deal is won and after a follow-up is added
- `reset.spec.ts`: `npm run seed -- --yes` brings back the sample data after changes

### Checked by a person (criteria 7 and 8)

- Every screen compared with mockup D and `docs/BRAND.md`.
- A full walk-through of every section and action in a real browser, with the console open and no errors.
