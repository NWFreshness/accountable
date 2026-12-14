# Improve the harness

Run this at Deploy, after the review fixes and before the merge. If the review's findings are still open, say so before you start.

1. Look at what went wrong on this change: the review's findings, what the person corrected and what the checks caught, including tests that failed once and then passed. Count also what the person ran into after the review, such as a command in `docs/STATUS.md` "How to run it" that failed for them, and anything the agent nearly broke, such as a command that reached the wrong database or service. The review's findings are under "Review findings" in `docs/STATUS.md`; if this change's are missing, add them there first, each with what was done about it.
2. To tell whether a mistake has happened twice, search the earlier "Review findings" and History in `docs/STATUS.md`. For a mistake that has happened twice, add the correction to AGENTS.md or docs/REVIEW.md, or suggest a change to docs/STANDARDS.md for the person to make. If a tool can catch it, add it to the checks instead.
3. Remove anything out of date, such as a "Still to do" item that is done. If a review fix added a setting or a step, check that "How to run it" still works from a fresh `.env`, and tell the person what to add to their own.
4. Improve this file, so that the next round makes a better change. Keep this as the last step.
