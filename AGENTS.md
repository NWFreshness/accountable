# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/spec.md`: read this first. A short summary of what the product is and does today, and an index of the area files
- `docs/specs/<area>.md`: the detail of each product area, such as `docs/specs/records.md` or `docs/specs/pipeline.md`. Together with `docs/spec.md` they are the authority on the product. Read only the area files the current change touches; the index in `docs/spec.md` says which file covers what
- `docs/changes/<branch name>/`: one folder per change, named after its git branch, holding its `intent.md` (what the change is for) and `plan.md` (how it gets built). Read only the folder for the current branch; the others are history
- `docs/TECH_STACK.md`: the stack
- `docs/BRAND.md`: the look, for UI work
- `docs/STANDARDS.md`: the coding standards every change follows
- `docs/STATUS.md`: what's done so far

Update `docs/STATUS.md` when you finish a piece of work. When a change is done, update in the same change every spec file it affects, so they describe the product as it stands after the change: `docs/spec.md` (its summary, index and Out of scope) and each area file in `docs/specs/` the change touches. Check every section of those files, not only the one the change is about: `docs/specs/testing.md` lists the new tests, and anything left out on purpose is removed from the spec (both were missed before). A new area gets its own file and a row in the index

At Deploy, after the review fixes and before the merge, follow `docs/IMPROVE.md`

## Testing

Run `npm test` before you call work done. It runs the backend unit tests (pytest), the frontend type check and unit tests (Vitest), then the end-to-end tests (Playwright in Chrome), and exits non-zero if any test fails. It starts its own servers and database, so nothing else needs to be running.

A test that fails and then passes on a rerun is flaky, which `docs/STANDARDS.md` forbids. Don't call it unrelated and move on: tell the user, and fix it or list it under "Still to do" in `docs/STATUS.md`.

Run `npm run check` before you call work done, and fix everything it finds. It runs Prettier and ESLint (frontend), ruff format and ruff check (backend), a cyclomatic complexity limit of 15 per function, tsc and ty, gitleaks, then `npm test` with at least 80% unit test line coverage, and exits non-zero if any of them fails. `npm run check:quick` runs the same without the end-to-end tests, for quick feedback while you work. `npm run format` fixes the formatting. Never weaken a rule or add a suppression comment to make a check pass; if a rule doesn't suit the project, ask the user first.
