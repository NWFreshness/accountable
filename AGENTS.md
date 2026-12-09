# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/intent.md`: what we're building
- `docs/TECH_STACK.md`: the stack
- `docs/BRAND.md`: the look, for UI work
- `docs/STATUS.md`: what's done so far

Update `docs/STATUS.md` when you finish a piece of work

## Testing

Run `npm test` before you call work done. It runs the backend unit tests (pytest), the frontend type check and unit tests (Vitest), then the end-to-end tests (Playwright in Chrome), and exits non-zero if any test fails. It starts its own servers and database, so nothing else needs to be running.
