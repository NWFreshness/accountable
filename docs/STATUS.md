# Status

The MVP in `docs/intent.md` is built, following `docs/plan.md`. All automated tests pass. Success criterion 8, a person using it end to end in a real browser, is still to do (see "Still to do").

## How to run it

You need, once per computer:

- [Node.js](https://nodejs.org) 24 or later
- [uv](https://docs.astral.sh/uv/getting-started/installation/) (it fetches Python 3.12 by itself)
- [Google Chrome](https://www.google.com/chrome/), only for running the end-to-end tests

Then, in this folder:

| Command | What it does |
|---|---|
| `npm install` | Once, and after pulling changes: installs everything, Python packages included |
| `npm run dev` | Starts Accountable and opens it in the browser at http://localhost:5173. Stop it with Ctrl+C |
| `npm run seed` | Deletes all data and restores the sample data, after asking. `npm run seed -- --yes` skips the question |
| `npm test` | Runs every test: backend (pytest), frontend (type check and Vitest) and end to end (Playwright in Chrome) |

The data lives in `data/accountable.db`. It is created with the sample data the first time Accountable starts. The tests use their own database, `data/e2e-test.db`, and their own ports (8011 and 5181), so they can run while `npm run dev` is running.

## Where things are

- `backend/app/`: FastAPI and SQLAlchemy Core. `rules.py` holds the business rules (stage probabilities, late, overdue, what a stage change does), `seed.py` the sample data and the reset command.
- `frontend/src/`: React app. `pages/` has one file per section (`records.tsx` holds the three record pages), `components/` the shared pieces, `pipeline.ts` the board's layout and totals.
- `e2e/`: Playwright tests, one file per area. Each test starts from fresh sample data and fails on any browser console error or warning.

## Tests

- Backend: 79 pytest tests covering every rule in the spec (R9–R15, R31, R33) and the reset command.
- Frontend: 27 Vitest tests for formats, badges, the table, the delete wording, the activity form and the pipeline totals.
- End to end: 35 Playwright tests, at least one per success criterion 1 to 6.

## Choices made while building

- The spec's 14 concerns were built as the spec decided them, for example the cumulative funnel and setting the close date to today when a deal is won or lost.
- The top bar has no global search box, unlike mockup D. Each table has its own search box (R16), and a global search was not in the intent.
- The board's left and right arrow keys move a held card to the next column; up and down move it within the column.
- Forms check required fields before sending, so a missing field never shows as a failed request in the console.
- Vite 8 refuses a second dev server for the same folder, so the end-to-end tests start theirs with `--bypass-lock`.

## Still to do

- Success criterion 8: someone uses every section and action in a real browser, the way a salesperson would, with the console open. The automated tests and screenshots checked by Claude are not a substitute.
- Not checked: Windows and macOS (only run on Linux), and screen widths below 1440 px.

## History

- 2026-12-08: Intent clarified with the user (deletion rules, required fields, stage probabilities, timelines, Won makes contact a customer, 12-month dashboard charts, reset confirmation).
- 2026-12-08: `docs/spec.md` written: MVP requirements, design and 14 concerns with proposed decisions.
- 2026-12-08: Three dashboard and pipeline mockups in `docs/mockups/` (A panels, B Midnight rail, C top bar), then combined mockup D: C's dashboard and B's pipeline under C's top bar. D is the visual target.
- 2026-12-08: `docs/plan.md` written: files, 7 phases (0–6), risks, and the tests.
- 2026-12-08: Phase 0, skeleton: npm workspace, uv project, Vite app, Playwright config, `npm test` running all three suites. Spec's visual design pointed at mockup D.
- 2026-12-08: Phase 1, backend: tables, rules, routes, dashboard figures, sample data, reset command. 79 tests.
- 2026-12-08: Phase 2, frontend shell: theme tokens, bundled fonts, top bar, routes.
- 2026-12-08: Phase 3, tables and record pages: search, sort, add, edit, delete with linked-record counts, contact status filter, timelines, activities and follow-ups.
- 2026-12-08: Phase 4, pipeline: drag across and within columns with mouse or keyboard, totals that update on drop, rollback with a message if the save fails, add deal in a column.
- 2026-12-08: Phase 5, dashboard: revenue won line chart, deals won bar chart, open pipeline tracks, funnel, follow-ups, recent activity.
- 2026-12-08: Phase 6, finish: full `npm test` passes (79 + 27 + 35); `npm run dev` checked from a clean start.
- 2026-12-08: `npm test` documented in AGENTS.md as the check to run before work is done; re-run, all 141 tests pass.
- 2026-12-08: Dashboard checked against mockup D with Playwright screenshots. Revenue chart now starts at $0 with round steps, its points sit over the deals-won bars, labels go under points where the line falls, and stage-change icons in Recent activity are grey like the others. Pipeline already matched.
