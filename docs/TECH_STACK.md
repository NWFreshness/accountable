This project will use the following high level technical stack:

1. Node.js 26, the current LTS (24 or later works) / TypeScript for the frontend, using React and Vite, in `frontend/`
2. Python 3.12 for the backend using uv, with FastAPI, in `backend/`, with `pyproject.toml` and `uv.lock` at the repo root

The frontend gets its data from the backend's JSON API. The backend keeps the data in Postgres on Supabase (the tests use SQLite files), using SQLAlchemy Core with no raw SQL, runs its migrations on start, and fills the database with the sample data when the migrations have just created the tables.

Prefer popular, well-supported libraries to custom code, such as for the data tables, the charts and the drag-and-drop pipeline. Don't hand-roll what a mature library does well.

Supabase provides sign-in (Supabase Auth, through `@supabase/auth-js` in the browser and PyJWT checking tokens in the backend) and the database (psycopg 3 as the driver). The app deploys to Render's free plan as one web service, described in `render.yaml`: FastAPI serves the API and the built frontend.

Commands are npm scripts in a `package.json` at the repo root, with `frontend/` as an npm workspace, so they work the same on Mac, Linux and Windows:

- `npm run dev` starts the backend and the frontend together, against Supabase (settings in `.env`)
- `npm run dev:test` does the same with test sign-in on a local SQLite file, offline and without `.env`
- `npm run build` builds the frontend, and `npm start` serves it with the API on one port, as Render does
- `npm test` runs all the tests and fails if any test fails
- `npm run check` runs every check: Prettier, ESLint, ruff, tsc, ty, gitleaks, then `npm test` with coverage. `npm run check:quick` skips the end-to-end tests, and `npm run format` fixes the formatting
- `npm run seed` resets the database to the sample data

`docs/STATUS.md` says how to run the app. `README.md` is the course's own guide, so leave it as it is.

Testing will cover:

1. Unit tests for the frontend, using Vitest
2. Unit tests for the backend, using pytest
3. End-to-end tests of the whole app in a browser, in `e2e/`, using Playwright Test (`@playwright/test`) with the installed Google Chrome. They start the app themselves, so `npm test` needs nothing else running.

Checks: Prettier and ESLint (typescript-eslint, react-hooks and jsx-a11y recommended rules) for TypeScript, ruff for Python, a complexity limit of 15 per function, tsc and ty for types, gitleaks for secrets (`.gitleaks.toml`), and 80% line coverage from `@vitest/coverage-v8` and `pytest-cov`. ESLint runs from the repo root with TypeScript 6, because typescript-eslint cannot use the frontend's TypeScript 7; `tsc` still uses TypeScript 7.

The tests use a database of their own, so running them never changes your data.
