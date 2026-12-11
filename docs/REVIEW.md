# Review policy

Every change is reviewed against this policy before it merges. The reviewer reports its findings and doesn't change any code.

## Passes

Make a separate pass over every change for each of these:

- **Bugs:** the code does what it's meant to, including when something goes wrong.
- **Security:** no secrets or personal data are exposed, and nobody can do what they shouldn't.
- **Matches the spec and plan.md:** the change does what `docs/spec.md`, the area files in `docs/specs/` it touches and the current change's `docs/changes/<branch name>/plan.md` say, with nothing missing and nothing extra.
- **Follows STANDARDS.md:** the change follows `docs/STANDARDS.md`. Breaking a rule marked **must** is Important; breaking any other rule is a nit.
- **Described by the spec:** flag any code that `docs/spec.md` and its area files in `docs/specs/` don't describe, whether the change added it or the spec was not updated to cover it. Flag an area file the change affects but didn't update, including `docs/specs/testing.md` for new tests, and an index in `docs/spec.md` that no longer matches the area files.

## Important

An Important finding must be fixed before the change merges. A finding is Important if the change breaks behavior that should work, leaks data or breaks a rule in AGENTS.md.

## Nits

A nit is a small point, such as style or naming, that doesn't block the merge. Report at most five per review.