# Status

The MVP in `docs/changes/mvp/intent.md` is built, following `docs/changes/mvp/plan.md`. Dark mode (`docs/changes/dark-mode/`) is built, following its plan. Sign-in, search and the user menu (`docs/changes/multi-user/`) are built, following its plan, apart from the steps only a person can do (see "Still to do"). `docs/spec.md` describes the product as it stands. All automated tests pass. Success criterion 8, a person using it end to end in a real browser, is still to do (see "Still to do").

## How to run it

You need, once per computer:

- [Node.js](https://nodejs.org) 24 or later
- [uv](https://docs.astral.sh/uv/getting-started/installation/) (it fetches Python 3.12 by itself)
- [Google Chrome](https://www.google.com/chrome/), only for running the end-to-end tests

Then, in this folder:

1. Copy `.env.example` to `.env` and fill in the settings: from Supabase's dashboard `DATABASE_URL` (the session pooler connection string), `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`, and in `ALLOWED_EMAILS` the team's emails, separated by commas. `.env.example` says where each one is. `.env` is never committed.
2. In Supabase, check the project uses JWT signing keys (Settings, JWT Keys), turn off "Allow new users to sign up" (Authentication, Sign In / Providers), and add the team's people under Authentication. There is no sign-up page, but Supabase's Auth API accepts sign-ups with the publishable key unless that setting is off. `ALLOWED_EMAILS` keeps out anyone who signs up anyway.

| Command | What it does |
|---|---|
| `npm install` | Once, and after pulling changes: installs everything, Python packages included |
| `npm run dev` | Starts Accountable against Supabase and opens it at http://localhost:5173. Needs `.env` and an internet connection. On first start it creates the tables in Supabase and adds the sample data. Stop it with Ctrl+C |
| `npm run dev:test` | The same, but with test sign-in on a local file, `data/dev-test.db`: no `.env`, no internet. Sign in as `ana@example.test` or `ben@example.test` with `test-password`. ui-check uses this |
| `npm run build` then `npm start` | Builds the frontend and serves it with the API on one port, http://localhost:8000, the way Render runs it |
| `npm run seed` | Deletes all data in the `.env` database and restores the sample data, after asking; the question names the database host. `npm run seed -- --yes` skips the question. Never use `--yes` against Supabase once the team uses it |
| `npm test` | Runs every test: backend (pytest), frontend (type check and Vitest) and end to end (Playwright in Chrome). Never reads `.env` or reaches Supabase |

The tests use their own SQLite databases (`data/e2e-test.db` for the end-to-end tests) with test sign-in, and their own ports (8011 and 5181), so they can run while `npm run dev` is running.

### Deploying to Render

`render.yaml` describes one web service on the free plan. In Render, create a Blueprint from the repository, then enter `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `ALLOWED_EMAILS` and `TZ` (the team's time zone, such as `America/New_York`). The service builds the frontend, runs the migrations when it starts, and answers at its onrender.com address. On the free plan it sleeps after 15 minutes, so the first visit after that waits about a minute.

## Where things are

- `backend/app/`: FastAPI and SQLAlchemy Core. `rules.py` holds the business rules (stage probabilities, late, overdue, what a stage change does), `seed.py` the sample data and the reset command, `auth.py` the token check and test sign-in, `settings.py` and `serve.py` the settings and the entry point, `migrations/` the numbered migrations.
- `frontend/src/`: React app. `pages/` has one file per section (`records.tsx` holds the three record pages), `components/` the shared pieces, `pipeline.ts` the board's layout and totals.
- `e2e/`: Playwright tests, one file per area. Each test starts from fresh sample data and fails on any browser console error or warning.
- `.claude/agents/`: Claude Code subagents, among these two, both on Sonnet. `reviewer` reviews a branch against `docs/REVIEW.md` and reports findings by severity; the hook `.claude/hooks/reviewer-read-only.sh` lets its Bash run only commands that read. `ui-check` signs in to `npm run dev:test` and opens each page in light and dark mode, plus the sign-in screen, the search and the user menu, with the Playwright MCP server, saves screenshots in `.playwright-mcp/` (git ignores it), and reports anything broken or off-brand. Neither changes code. Claude Code loads new subagents only when a session starts.

## Tests

- Backend: 206 pytest tests (205 run by `npm test`) covering every rule in the spec (R9–R15, R31, R33), the reset command, sign-in and the 401 sweep over every route (`test_auth.py`), settings, migrations, trusted hosts and serving the built frontend (`test_platform.py`), who added and changed (`test_who.py`) and search (`test_search.py`). `test_postgres.py` runs the app on a real Postgres, and only when `ACCOUNTABLE_TEST_POSTGRES_URL` names a throwaway local one, for example after `docker run --rm -d -p 127.0.0.1:55432:5432 -e POSTGRES_PASSWORD=pw postgres:17`, run `ACCOUNTABLE_TEST_POSTGRES_URL=postgresql://postgres:pw@127.0.0.1:55432/postgres npm run test:api`. It empties that database, so it refuses any host but this computer and any database holding tables that are not Accountable's. Pick a free port: another project may already use 55432. `npm test` skips it.
- Frontend: 153 Vitest tests, including sign-in (`auth.test.ts`, `SignIn.test.tsx`, `App.test.tsx`), `AddedBy`, the search box, the theme store and the user menu.
- End to end: 64 Playwright tests, including `auth.spec.ts`, `who.spec.ts`, `search.spec.ts` and `mode.spec.ts` (the theme through the user menu). `e2e/screenshots.spec.ts` saves the dark-mode screenshots and runs only with `SCREENSHOTS=1`.

## Choices made while building

- The spec's 14 concerns were built as the spec decided them, for example the cumulative funnel and setting the close date to today when a deal is won or lost.
- The MVP's top bar had no global search box; the multi-user change added one (R46). The tables keep their own search boxes (R16).
- Multi-user: the backend lets in only the emails in `ALLOWED_EMAILS` (decision 21), because Supabase accepts sign-ups through its Auth API unless the project turns them off, and a stranger's valid token would otherwise see everything. Found in review on 2026-12-14; not in the plan.
- Multi-user: migration `002` turns on row level security on every table on Postgres, with no policies, so Supabase's REST API, reachable with the publishable key the browser holds, shows no rows. The backend connects as the tables' owner, so it is not affected. It was not in the plan.
- Multi-user: the top-bar search's options take `tabIndex={-1}` and open on Enter if focused, to satisfy jsx-a11y; focus normally stays in the box (`aria-activedescendant`).
- Multi-user: `useTheme` lives in `UserMenu`, as the plan says, so the sign-in screen gets the theme from the `index.html` script at load but does not follow a device change made while it is open.
- The board's left and right arrow keys move a held card to the next column; up and down move it within the column.
- Forms check required fields before sending, so a missing field never shows as a failed request in the console.
- Vite 8 refuses a second dev server for the same folder, so the end-to-end tests start theirs with `--bypass-lock`.

## Still to do

- Success criterion 8: someone uses every section and action in a real browser, the way a salesperson would, with the console open. The automated tests and screenshots checked by Claude are not a substitute.
- Dark mode: a person walks every section, dialog and message in both modes in Chrome, by eye, with the console open (dark-mode plan, Phase 5). Claude checked screenshots of the main screens only, and the chart tooltip only in code.
- Multi-user, by a person: Phase 0 (Supabase JWT signing keys, "Allow new users to sign up" turned off, `ALLOWED_EMAILS` in `.env` and Render, two people, the display-name key in a real token), Phase 1 steps 3 to 5 (`npm run check` with `.env` renamed away and offline; `npm run dev` against Supabase, signing in as both people; `npm run build && npm start`; the Render deploy), and Phase 4 step 3 (every section by hand against Supabase, as each person, in Light, Dark and System). Claude ran `npm run check` only with `.env` present.
- Multi-user, unit test speed: each unit test runs under one second alone, but in the full parallel Vitest run the first test of `App.test.tsx` (3.3 s) and of `SearchBox.test.tsx` (1.1 s) pay for importing the app's modules. Backend tests are all under 0.1 s.
- Not checked: Windows and macOS (only run on Linux), and screen widths below 1440 px.

## Review findings (2026-12-09)

Found by reviewing the `mvp` branch against `main` with `docs/REVIEW.md`. None was Important. What was done about each is in brackets.

Bugs:

1. Pipeline: a second drag made while the first move is still saving can be lost, or the board flickers back to the server's layout until it saves (`Pipeline.tsx`, the move's `onSuccess` cleared the drag layout). [Fixed: the board returns to the server's layout only when no drag or move is in progress. End-to-end test added.]
2. Tables: a record could only be opened by clicking its row with the mouse, not with the keyboard (`DataTable.tsx`). [Fixed: the first cell of each row is a button that opens the record. Unit test added.]
3. Pipeline: dropping a card in the empty space at the bottom of its own column left it where it was instead of moving it to the bottom (`Pipeline.tsx` `onDragEnd`). [Not a bug: dnd-kit's `closestCorners` matches the last card, so the card already goes to the bottom. An end-to-end test now covers it; no code change.]
4. Tables: search matched stored values, not the visible text, so `$48,000`, `75%` or `Late` found nothing (R16). [Fixed: columns give the text they show in `meta.text`, and search matches that and the stored value. Unit test added.]

Security:

5. The API did not check the Host header, so a web page could reach it through DNS rebinding. [Fixed: `TrustedHostMiddleware` allows only `localhost` and `127.0.0.1`. Test added.]

Spec:

6. The funnel's Won figure covered only the last 12 months; spec concern 5 says every Won deal counts. [Fixed: every Won deal counts. Test added.]
7. The organization page had "Add contact" and "Add deal" buttons the spec does not ask for (R21). [Fixed: removed.]
8. Success criterion 8, a person using the app end to end in a real browser, is still to do. [Open: a person has to do this; see "Still to do".]

## Review findings, second pass (2026-12-09)

Found by a second review of the `mvp` branch against `main` with `docs/REVIEW.md`. What was done about each is in brackets.

Bugs:

1. Important. A deal created straight into Won (the Won column's "Add deal", or Won chosen in the deal form) skipped the Won rules: its close date stayed empty, so it never counted in revenue won, and its main contact did not become a customer (R12, R13, concern 4). A deal created as Lost kept a future close date. [Fixed: `create_deal` applies the same close-date and customer rules as a stage change. Tests added.]
2. A Won or Lost deal could be edited to a future or empty close date, which took it out of the 12-month figures. [Fixed: on a closed deal, an empty or future close date becomes today, the same rule as concern 4; a past date is kept. Test added.]
3. A failed delete's error stayed in the delete dialog and showed again when deleting the next record (`ConfirmDelete.tsx`). [Fixed: the error is cleared when the dialog closes. Unit test added.]
4. A missing activity returned "No activitie with id N" (`queries.py`). [Fixed: each table has its singular name. Test added.]

Spec (not fixed, decisions for later):

5. The spec's tables list a `created_at` column on organizations, contacts and deals; the database has none. Nothing uses it yet.
6. The spec's visual design still describes a search box in the top bar; it was left out on purpose (see "Choices made while building"), but `docs/spec.md` was not updated.
7. The plan's `Pipeline.test.tsx` rollback unit test was not written; the rollback is covered by the end-to-end test "a move the server refuses goes back, with a message".

## Review findings, third pass (2026-12-09)

Found by a third review of the `mvp` branch against `main` with `docs/REVIEW.md`. None was Important. What was done about each is in brackets.

Bugs:

1. Pipeline: if a move fails while another card is being dragged, the board keeps showing the failed move until the drop, so the second card's index is worked out against the wrong column and can land one slot off. The "card is back where it was" message also shows while the card is still out of place (`Pipeline.tsx`). [Fixed: a refused move puts its card back on the board at once, also during another drag (`putBack` in `pipeline.ts`). Unit tests and an end-to-end test added.]
2. The end-to-end test "a second drag made while the first move is saving is kept" calls `waitForLoadState('networkidle')`, which returns at once on a page that has already loaded, so the first move may not have saved before the drop and the case is not really tested (`e2e/pipeline.spec.ts`). [Fixed: the test waits for the move's response and the board's refetch while the card is held.]

Nits:

3. Other pipeline end-to-end tests use the same `networkidle` wait before `reload()`, so a reload can race the move's save and make the tests flaky. [Fixed: each test waits until the API has the new order before reloading.]
4. Giving a Won deal a new main contact does not make that contact a customer; R12 covers only the move to Won. [Fixed: a Won deal's new main contact becomes a customer; editing it without changing the contact leaves their status alone. Tests added.]
5. The dashboard's funnel Won step counts every Won deal while the headline counts the last 12 months, and the funnel caption no longer says so. [Fixed: the caption says Won counts every deal ever won.]

## Review findings, dark mode (2026-12-10)

Found by reviewing the `dark-mode` branch against `main` with `docs/REVIEW.md`. None was Important. What was done about each is in brackets.

Bugs:

1. In dark mode the Open pipeline key's "Expected revenue" swatch (`--shade-key`, Sea Mist at 35%) does not match the part of the track it labels (`--shade`, Midnight at 30%), which is also barely visible on the Negotiation track. The spec's Tokens table sets both values. [Fixed: dark `--shade` is Sea Mist at 30%, so the shaded part reads lighter, like its swatch; spec updated. End-to-end test added.]

Spec:

2. The spec's Testing section does not mention the mode store and toggle Vitest tests, or the no-flash, keyboard, bad-value and record-page end-to-end tests. [Fixed: the Testing section lists them.]

## Review findings, multi-user (2026-12-14)

Found by reviewing the `multi-user` branch against `main` with `docs/REVIEW.md`. What was done about each is in brackets.

Security:

1. Important. The backend let in any valid token from the Supabase project. Supabase accepts sign-ups through its Auth API with the publishable key, which the browser holds, unless the project turns them off, so a stranger could make an account and read and edit every record (decision 21). [Fixed: the token's email must be in the new `ALLOWED_EMAILS` setting, in any case, or the request gets 401. STATUS and Phase 0 say to turn off "Allow new users to sign up". Tests added.]

Bugs:

2. Important. The tests ran only on SQLite, so the Postgres path (psycopg, the `ON CONFLICT` upsert, the RLS migration, `returning`) had no test; `lastrowid` had already failed there. [Fixed: `test_postgres.py` runs the app, a create of each record, a move and the seed reset on a real local Postgres, when `ACCOUNTABLE_TEST_POSTGRES_URL` is set. `npm test` skips it.]
3. Search reads every name in the three tables on each request (`search.py`); the code marks it as a shortcut. [Open: fine at this size.]

Matches the spec:

4. `move_deal` sets `updated_by` even when the deal is dropped back in the same stage and slot; R24 counts only a save that changes the record. [Open.]
5. A record whose adder was removed from `users` shows "Sample data", which decision 22 keeps for seeded records (`AddedBy.tsx`). [Open.]

Follows STANDARDS.md:

6. `frontend/.vitest/json/output.json`, a generated test report, is tracked in git. [Open: `git rm --cached` it.]

Found after the review:

7. The first run of `test_postgres.py` reached another project's Postgres on port 55432, which only a wrong password kept from being emptied. The test's one guard was that the host is this computer. [Fixed: it also refuses a database holding tables that are not Accountable's. Checked against a database with another table: refused, table kept.]
8. `npm start` failed for the person: `.env` had no `ALLOWED_EMAILS`, added by fix 1, and `frontend/dist` was not built. The course's Week 1 Day 5 instructions say to run `npm start` and don't mention either. [Explained to the person; STATUS "How to run it" covers both.]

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
- 2026-12-09: Branch reviewed against `main` with `docs/REVIEW.md`; findings and fixes under "Review findings". `npm test` passes (81 + 30 + 37).
- 2026-12-09: Second review pass: four bugs fixed (Won rules on create, close date on closed deals, stale delete error, "activitie" message), three spec gaps noted under "Review findings, second pass". `npm test` passes (86 + 31 + 37).
- 2026-12-09: Third review pass: refused pipeline move during another drag fixed, flaky pipeline waits replaced, Won deal's new contact becomes a customer, funnel caption explains Won. `npm test` passes (88 + 33 + 38).
- 2026-12-09: Docs reorganized for future changes: `docs/intent.md` and `docs/plan.md` moved to `docs/changes/mvp/`; `docs/spec.md` rewritten to describe the whole product as it stands today (problem statement, decisions, and the rules added during review, such as Won rules on create and the trusted-host check); it drops the `created_at` columns and the top-bar search that were never built. AGENTS.md says to read `docs/spec.md` first and only the current change's folder. `docs/REVIEW.md` flags code `docs/spec.md` doesn't describe.
- 2026-12-09: `npm run check` added: Prettier and ESLint (TypeScript, React Hooks, jsx-a11y, complexity 15), ruff format and check (C901 at 15), tsc and ty, gitleaks (`.gitleaks.toml` allows the git-ignored `.env`), then `npm test` with 80% unit line coverage. `npm run check:quick` skips the end-to-end tests, and `npm run format` fixes the formatting. To pass, the code was reformatted; ty's `None` findings were fixed with `lastrowid` and `scalar_one()`; `autoFocus` was replaced by `RecordDialog` focusing the field marked `data-autofocus`; `DealForm` was split; and Pipeline's layout ref now updates in an effect. New Vitest tests raised frontend coverage from 36% to 97%. `npm run check` passes (88 + 99 + 38 tests).
- 2026-12-10: CI added: `.github/workflows/ci.yml` runs one job, `check`, on every push to any branch. It installs gitleaks and runs `npm run secrets` first, then sets up Node 26 and uv (`astral-sh/setup-uv@v10.4.2`, latest uv), runs `npm ci` and `npm run check` with the runner's Google Chrome, and uploads `playwright-report/` if the run fails. Playwright writes that HTML report only when `CI` is set. No secrets used.
- 2026-12-10: Hooks added. Lefthook (`lefthook.yml`, installed by `postinstall`, as npm blocks lefthook's own install script) runs on pre-commit: Prettier and ruff format the staged files and restage them, then `npm run lint`, `npm run typecheck` and `gitleaks git --pre-commit --staged`; no tests. Claude Code hooks in `.claude/settings.json`: a Stop hook runs `npm run check:quick` and sends failures back once (it lets Claude stop when `stop_hook_active` is set), and a PreToolUse hook refuses Edit, Write, MultiEdit and NotebookEdit on `.env` and `.env.*` except `.env.example`. Fixed `.prettierignore`: its `{ts,tsx,css}` braces matched nothing, so Prettier had never checked the frontend; the 33 unformatted frontend files were formatted. `npm run check` passes (88 + 99 + 38).
- 2026-12-10: Dark mode built (`docs/changes/dark-mode/plan.md`). Every color in `theme.css` is now a token, with one `:root[data-mode='dark']` block for the dark values; badges, charts and pipeline headers read tokens instead of hex values. Light mode was checked pixel for pixel against screenshots taken before the change: identical apart from the new toggle. New tokens beyond the spec's table: `--on-brand`, `--on-deep`, `--shade-key`, `--axis` (now in the spec). Primary buttons and stage-change icons now set Midnight text explicitly, so it stays Midnight in dark mode. `src/mode.ts` stores the choice in `localStorage` (`accountable-mode`); an inline script in `index.html` applies it before the first paint. Sun/moon toggle in the top bar. Screenshots of the dashboard and pipeline in both modes in `docs/changes/dark-mode/`. `npm run check` passes (88 + 110 + 44). One run hit a failure in the pipeline test "a second drag made while the first move is saving is kept"; it then passed 38 times in a row and on the next full run, so it looks like a timing flake unrelated to this change.
- 2026-12-11: CI now runs `npm run check:quick` instead of `npm run check`, so it leaves out the end-to-end tests; run `npm run check` locally for those. The `playwright-report/` upload step is gone, and `playwright.config.ts` no longer writes an HTML report when `CI` is set, as only that upload used it.
- 2026-12-11: `docs/spec.md` split by product area. It keeps the problem, product summary and Out of scope, plus an index of the area files in `docs/specs/` (`platform`, `records`, `tables`, `record-pages`, `pipeline`, `dashboard`, `appearance`, `testing`). Each area file holds its own decisions, requirements and design, word for word; decision and requirement numbers are unchanged. AGENTS.md says to read `docs/spec.md` first, then only the area files a change touches, and to update every spec file a change affects in the same change. `docs/REVIEW.md`, `docs/STANDARDS.md` and the reviewer and ui-check agents point at the area files. No code changed.
- 2026-12-11: Multi-user built (`docs/changes/multi-user/plan.md`), Phases 1 to 4 apart from the steps only a person can do. Sign-in through Supabase Auth (test sign-in for the tests and ui-check), Postgres on Supabase with numbered migrations, who added and last changed each record, the top-bar search (`GET /api/search`, `SearchBox`), the user menu with Light, Dark and System (replacing the toggle), `npm start` serving the built frontend, and `render.yaml`. `npm run check` passes (201 + 153 + 64).
- 2026-12-11: Flaky pipeline end-to-end tests fixed. "A card dropped higher, lower, or in the middle of a column" failed in a full `npm run check` run and passed 8 times alone. Cause: the board is 3241 px tall in the 900 px test window. A drag near the window's edge makes dnd-kit scroll the page, and the scroll distance depends on timing. On a busy machine the page had scrolled away from the boxes the test measured, so the card dropped one slot off. The same cause explains the earlier flake in "a second drag made while the first move is saving is kept". `e2e/pipeline.spec.ts` now runs in a 1440 × 3400 window, so the page can't scroll. Before the fix, with every CPU core kept busy, 2 to 17 of 66 runs (the spec 6 times) failed. After the fix, 66 of 66 passed. No app code changed. `npm run check` passes (201 + 153 + 64). The unit test "routes a section URL to its page" (`App.test.tsx`) also timed out once at 5.6 s while a dev server ran, from the first import of the app's modules; that import now runs in a `beforeAll`.
- 2026-12-14: Fixed the ui-check findings this change caused. The sign-in panel is centred in a narrow window: the app's 1024 px minimum width no longer applies on the sign-in screen, and its padding is even. "Added by … · Last changed by …" sits 8 px under the title and 20 px above the first panel. In timelines the time and the name share one span, so the "·" has a space on both sides. Checked in the browser at 765 × 690 and 1440 × 900. Not fixed, as this change didn't cause them: the dashboard chart labels "$31k" and "$60k" sit on the line, and pipeline cards in a row differ by a few px. `npm run check` passes (201 + 153 + 64), once a browser console log from another tab's Google sign-in was deleted from the git-ignored `.playwright-mcp/`; gitleaks scans that folder too.
- 2026-12-14: Fixed seeding and record creation on Postgres. The seed and the four create routes read the new id from `lastrowid`, which psycopg's cursor doesn't have (`AttributeError: 'Cursor' object has no attribute 'lastrowid'`). So the first `npm run dev` against Supabase made the tables but no sample data, and adding any record would have failed. They now use `insert(...).returning(table.c.id)` with `.scalar_one()`, which works on SQLite and Postgres. `npm run seed -- --yes` then filled Supabase (16 organizations, 40 contacts, 42 deals, 190 activities). The README says to type `yes` at the seed prompt, but the code accepts only `y` (R4). `npm run check` passes (201 + 153 + 64).
- 2026-12-14: Review fixes. The backend lets in only the emails in the new `ALLOWED_EMAILS` setting (`.env`, Render, `.env.example`, `render.yaml`), and STATUS says to turn off sign-up in Supabase. `test_postgres.py` runs the app on a real local Postgres when `ACCOUNTABLE_TEST_POSTGRES_URL` is set; it passed against `postgres:17` in Docker. Findings and what was done under "Review findings, multi-user". `npm run check` passes (205 + 153 + 64, with 1 backend test skipped).
