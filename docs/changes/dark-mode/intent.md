# Intent: dark mode

## Problem

Accountable only has a light mode, and some people prefer a dark screen.

## Proposed outcome

A dark mode with a toggle on every page, across every section.

## Constraints

- Light mode stays the default, and the app remembers the choice in the browser's localStorage, not in the database. The saved mode applies before the page first draws, so dark mode never flashes light on a reload.
- Light mode looks exactly as it does today, apart from the toggle.
- Colors stay in one place, as tokens, with no scattered overrides.
- Text in dark mode meets the same contrast rules as spec.md.
- Dark surfaces are deep shades of brand Midnight (`#073B4C`), not neutral black. Text is a light tint. In dark mode only, lighter `-text` variants replace the darker ones, so small colored text passes 4.5:1 on dark panels.
- The toggle is a sun or moon icon button on the right of the top bar, beside Add deal. Its accessible label names the action ("Switch to dark mode", "Switch to light mode"), and it works from the keyboard.
- Charts, dialogs and messages follow the mode too.
- No new dependencies unless the plan makes the case for one.

## Not in this change

- Following the device's own dark mode setting.
- A layout for phones.

## Success criteria

1. npm run check passes.
2. A new end-to-end test proves that the toggle works and is remembered after a reload.
3. Screenshots of the dashboard and the pipeline in both modes are saved in docs/changes/dark-mode/.
