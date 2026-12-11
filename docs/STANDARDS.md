# Coding standards

Every change to Accountable follows these standards. `docs/REVIEW.md` treats a broken standard marked **must** as an Important finding; the rest are nits. Where a tool can check a standard, the tool is the authority, and `npm run check` runs it.

## Principles

- **Simple first.** Write the least code that fully does the job. No option, layer, abstraction or setting "for later". Three similar lines beat a premature helper.
- **Reuse before writing.** Use what the codebase already has, then the standard library, then an installed dependency. Add a dependency only when it replaces real work, and prefer popular, maintained libraries to custom code (see `docs/TECH_STACK.md`).
- **One home for each fact.** A business rule, a constant or a type lives in one place and everything else imports it. When the frontend must mirror a backend value, such as the stage list, a test keeps the two in step.
- **Follow the surrounding code.** Match the existing layers, names and patterns. A change that wants a new pattern updates this file in the same branch.
- **Leave it working.** Every commit builds and passes `npm test`. Never skip, weaken or delete a test to make it pass.

## Architecture

The app is a React single-page app that talks to a FastAPI JSON API, which keeps data in SQLite through SQLAlchemy Core. Dependencies point one way:

```
frontend pages -> components / forms -> api.ts  ==HTTP==>  routes -> rules / queries -> db
```

### Backend layers (`backend/app/`)

| Module | Owns | Must not |
|---|---|---|
| `main.py` | App setup: middleware, routers, lifespan | Hold business logic |
| `routes/<resource>.py` | One router per resource: parse the request, open one transaction, call rules and queries, return the result | Hold rules that another route or a test needs |
| `models.py` | Pydantic request bodies and their validation | Touch the database |
| `rules.py` | Business rules: probabilities, late and overdue, stage-change side effects | Know about HTTP: raising `HTTPException` belongs to routes and `queries.py` |
| `queries.py` | Reads shared by routes, and request-level helpers (`get_or_404`, `check_links`, `Eng`) | Write data |
| `db.py` | Table definitions and the engine | Import from routes, rules or queries |
| `seed.py` | Sample data | Be imported by request code |

- **Must:** a lower layer never imports a higher one (`db` < `rules`/`queries` < `routes` < `main`).
- **Must:** one request is one transaction: `engine.begin()` for writes, `engine.connect()` for reads. Rules take the open `Connection`; they never open their own.
- Get the engine through the `Eng` dependency, not a module global, so tests can swap it.
- Read the clock only through `rules.today()` and `rules.now()`, so tests can fix the date.

### Frontend layers (`frontend/src/`)

| Folder / file | Owns |
|---|---|
| `pages/` | One component per route. Fetches its data and composes components |
| `components/` | Reusable UI with no knowledge of a particular page |
| `forms/` | One form per record type, used for both create and edit |
| `api.ts` | Response types, the shared constants, and the one `request` helper |
| Plain `.ts` modules (`format.ts`, `pipeline.ts`) | Pure logic with no React, so it unit-tests without rendering |

- **Must:** all HTTP goes through `api.ts`. No `fetch` anywhere else.
- **Must:** server data lives in TanStack Query, keyed by resource (`['deals']`, `['deal', id]`). After a write, invalidate the keys it changes; never copy server data into `useState`.
- Local UI state (an open dialog, a draft form) stays in the component that owns it. Add global state only when two distant components truly share it.
- Move logic that is not about rendering, such as sorting, grouping or maths, into a plain `.ts` function with a unit test.

## API design

- Resources are plural nouns under `/api`: `GET /deals`, `POST /deals`, `GET /deals/{id}`, `PATCH /deals/{id}`, `DELETE /deals/{id}`. An action that is not plain CRUD gets a verb sub-path, such as `POST /deals/{id}/move`.
- **Must:** status codes mean what HTTP says: `201` on create, `204` on delete, `404` for a missing record, `409` for a request that conflicts with the record's state, `422` for invalid input. Never `200` with an error inside.
- **Must:** errors use FastAPI's `{"detail": ...}` shape. A field error names the field in `loc`, so the form can show it beside the input.
- `PATCH` changes only the fields the client sent (`Body.values()`); a field left out keeps its value.
- Responses are plain JSON with snake_case keys, ISO-8601 dates, and money as whole numbers. The types in `api.ts` describe them exactly; change both in the same commit.
- A change that removes or renames a field the frontend reads updates the frontend in the same commit.

## Data and the database

- **Must:** SQLAlchemy Core expressions only. No raw SQL strings, except a `PRAGMA` or a `CheckConstraint` that has no Core form.
- **Must:** the schema states its own rules: `nullable=False`, foreign keys with an explicit `ondelete`, and check constraints for rules the database can hold. Validation in Pydantic is the first line; the schema is the last.
- Money is an integer number of whole dollars. Never a float.
- Every query that can grow with the data is one query, not a query per row (no N+1). Join or group instead.
- A schema change says in its `plan.md` what happens to an existing `data/accountable.db`. Until there is a migration tool, `npm run seed` rebuilding the database is the accepted answer.

## Validation and errors

- **Must:** validate every input at the trust boundary: Pydantic models reject unknown fields (`extra="forbid"`), bound every string and number, and use `Literal` for fixed choices.
- **Must:** a link to a record that does not exist is a `422`, checked by `check_links`, not a database crash.
- Let unexpected errors raise. Do not catch an exception only to log it or hide it; catch it only where the code can do something useful.
- **Must:** the frontend shows every failed request to the user in plain words, next to the field when the error names one. A failed write never looks like a success.
- Every page handles its loading, empty and error states.

## Security

- **Must:** no secrets in the repo. Keys go in the git-ignored `.env`; `.env.example` lists the names with no values. gitleaks checks every commit.
- **Must:** keep `TrustedHostMiddleware`, input bounds and parameterised Core queries. Do not loosen a security setting without asking.
- **Must:** never render user text as HTML (`dangerouslySetInnerHTML`) or build a URL or query by string concatenation with user input.
- Log no personal data: names, emails and phone numbers stay out of logs and error messages.
- Once sign-in arrives, every route checks who is asking and returns only their data. A test proves one user cannot read another's records.

## Frontend UI

- **Must:** follow `docs/BRAND.md`. Colours, spacing and type come from the variables in `theme.css`, never hard-coded values.
- **Must:** accessible by default. Use real elements (`button`, `a`, `label`, `table`), give every input a label and every icon-only button an `aria-label`, keep a visible focus ring, and make every action work with the keyboard. Radix primitives handle dialogs and menus; do not build your own.
- Text meets WCAG AA contrast in every theme.
- Tests and code find elements by role and accessible name, not by class or test id, so they also check accessibility.

## Naming and style

- Python: `snake_case` for functions and variables, `PascalCase` for classes, `UPPER_CASE` for constants. Type hints on every function signature.
- TypeScript: `camelCase` for functions and variables, `PascalCase` for components and types. `strict` mode stays on. No `any`; use `unknown` and narrow it.
- Names use the product's words from `docs/spec.md`: organization, contact, deal, activity, stage, follow-up. One word for one thing.
- Keep functions short and single-purpose. A file that grows past about 300 lines, or does two jobs, is a sign to split it.
- Comments explain *why*, never *what*. Every module starts with a one-line docstring or comment that says what it holds.
- Formatting is the formatter's job (`npm run format`): Ruff for Python, Prettier for TypeScript. Lint warnings are errors.

## Testing

- **Must:** every change that adds or changes behavior adds or changes a test that fails without it. A bug fix starts with a test that reproduces the bug.
- Test at the lowest level that proves the behavior:
  - **pytest** for every API route and business rule, through FastAPI's `TestClient` against a fresh database.
  - **Vitest** for pure functions and for components with real logic.
  - **Playwright** for each user flow in `docs/spec.md`, end to end in Chrome.
- Tests are independent: each starts from known data and does not depend on another test's order or leftovers. Fix the date through `rules.today()` instead of depending on the real clock.
- Test behavior through public interfaces, not internals. Mock only the network edge (`fetch` in Vitest), never the code under test.
- **Must:** no flaky tests. Wait for a condition, never for a fixed time.
- Coverage target: 80% of lines for the backend and the frontend unit tests, checked by `npm run check`. Coverage is a floor, not a goal; an untested branch in a rule matters more than the number.

## Dependencies

- Pin through the lock files (`uv.lock`, `package-lock.json`) and commit them with the change that needs them.
- Before adding a package, check it is maintained, widely used and licensed for our use. Say why in the change's `plan.md`.
- Remove a dependency in the same change that stops using it.

## Performance

- Lists the user sees load in one request each. Do not fetch inside a loop, on the server or the client.
- Do not optimise without a measurement. When something is slow, measure, fix the cause, and add a test or note that keeps it fixed.

## Git and change process

- Each change has its own branch and its own `docs/changes/<branch name>/` with `intent.md` and `plan.md`, written before the code.
- Commits are small and each one passes `npm test`. Messages say why, in the imperative: `Fix late flag for deals closing today`.
- **Must:** a finished change updates `docs/spec.md` and the area files in `docs/specs/` it affects to describe the product as it now stands, and `docs/STATUS.md` to say what is done.
- Every change is reviewed against `docs/REVIEW.md` before it merges into `main`.
