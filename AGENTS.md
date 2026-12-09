# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/spec.md`: read this first. What the product is and does today, and the authority on it
- `docs/changes/<branch name>/`: one folder per change, named after its git branch, holding its `intent.md` (what the change is for) and `plan.md` (how it gets built). Read only the folder for the current branch; the others are history
- `docs/TECH_STACK.md`: the stack
- `docs/BRAND.md`: the look, for UI work
- `docs/STATUS.md`: what's done so far

Update `docs/STATUS.md` when you finish a piece of work. When a change is done, update `docs/spec.md` so it describes the product as it stands after the change

## Testing

Run `npm test` before you call work done. It runs the backend unit tests (pytest), the frontend type check and unit tests (Vitest), then the end-to-end tests (Playwright in Chrome), and exits non-zero if any test fails. It starts its own servers and database, so nothing else needs to be running.
