# Plan: dark mode

How to build what `docs/changes/dark-mode/intent.md` asks for and `docs/spec.md` (R34–R36, decisions 10, 11, 16 and 17, the Tokens table) designs. No new dependencies: the toggle is a few lines of React, the icons come from `lucide-react` (already installed), and every color switches through CSS custom properties.

## Files that change

### Frontend

| File | Change |
|---|---|
| `frontend/index.html` | Inline script in `<head>`, before the app loads: read `localStorage` key `accountable-mode`; if it is exactly `dark`, set `data-mode="dark"` on `<html>`. Wrapped in `try`, so a blocked `localStorage` leaves light mode (R35) |
| `frontend/src/theme.css` | Add every token in the spec's Tokens table that is missing (`--field-line`, `--dash`, `--dash-hover`, `--shade`, `--active`, `--on-active`, `--green-hover`, `--cerulean-deep`, `--danger`, `--danger-hover`, `--won`, `--on-won`, `--won-text`, `--lost`, `--lost-text`, `--overlay`). Replace each raw color in the shared classes (`#fff`, `#05c493`, `#ad1f41`, `rgb(7 59 76 / …)`) with its token. Add one `:root[data-mode='dark']` block holding the dark value of every token. Add `color-scheme: light` / `dark` so native scrollbars, date pickers and selects follow. No other selector in the file mentions dark mode |
| `frontend/src/mode.ts` (new) | `readMode()`, `saveMode(mode)` and `applyMode(mode)`: the one place that knows the storage key and the `data-mode` attribute |
| `frontend/src/components/TopBar.tsx` | Toggle button beside Add deal: `btn` secondary icon button, `Moon` in light mode, `Sun` in dark mode, `aria-label` "Switch to dark mode" / "Switch to light mode". State starts from `readMode()`; a click calls `saveMode` and `applyMode`. A native `<button>`, so Tab, Enter and Space work with no extra code |
| `frontend/src/components/Badges.tsx` | `STAGE_COLOR` holds `var(--…)` token names instead of hex values (Won uses `--won` / `--won-text`, Lost `--lost` / `--lost-text`). The 18% badge tint moves from a hex-alpha suffix to `color-mix(in srgb, <fill> 18%, transparent)`, which works with `var()` |
| `frontend/src/pages/Dashboard.tsx` | Replace every hex and `rgb()` literal with `var(--…)`: axis ticks `--muted`, gridlines `--line`, line and gradient `--green`, point stroke `--green-text`, point centre `--panel`, data labels `--ink`, bars `--marigold`, legend swatches `--green` and `--shade` |
| `frontend/src/pages/Pipeline.tsx` | Column header colors from tokens: fills from `STAGE_COLOR`, text `--ink` on brand fills (Midnight in both modes per decision 11, so add `--on-brand: #073B4C` in both modes), Negotiation `--cerulean-deep` with `--on-active`, Won `--won` / `--on-won`, Lost `--tint` / `--ink` |
| `frontend/src/components/TopBar.test.tsx` | New toggle tests, see Proof |
| `frontend/src/mode.test.ts` (new) | See Proof |
| `frontend/src/components/Badges.test.tsx` | Update any assertion on hex colors to the token names |

### End to end

| File | Change |
|---|---|
| `e2e/mode.spec.ts` (new) | Toggle, reload, no-flash and keyboard tests, see Proof |
| `e2e/screenshots.spec.ts` (new) | Saves `dashboard-light.png`, `dashboard-dark.png`, `pipeline-light.png`, `pipeline-dark.png` to `docs/changes/dark-mode/`. Runs only when `SCREENSHOTS=1`, so `npm test` does not rewrite them on every run |

### Docs

| File | Change |
|---|---|
| `docs/changes/dark-mode/*.png` | The four screenshots (success criterion 3) |
| `docs/spec.md` | Already describes dark mode. Correct anything the build changes (for example the `--on-brand` token) |
| `docs/STATUS.md` | Record dark mode as done |

## Order of work

### Phase 1: tokens, with light mode unchanged

1. Before touching anything, take the four light screenshots (dashboard, pipeline, a record page, an open dialog) as a "before" reference, in the scratchpad, not the repo.
2. Add the missing light tokens to `:root` in `theme.css`, with today's exact values.
3. Swap every raw color in `theme.css`, `Badges.tsx`, `Dashboard.tsx` and `Pipeline.tsx` for its token.
4. `grep -nE "#[0-9a-fA-F]{3,8}\b|rgba?\(" frontend/src` outside `theme.css`'s token blocks finds nothing.
5. Take the same four screenshots and compare them with the "before" set pixel by pixel. They must match. `npm run check:quick` passes.

### Phase 2: dark values

1. Add the `:root[data-mode='dark']` block with every dark value from the spec's Tokens table, and `color-scheme`.
2. Set `data-mode="dark"` by hand in devtools and walk every section, dialog, menu, toast, empty state and error message. Fix any part that still reads a light value, in the token, not in a component.
3. Check contrast of each `-text` variant, `--muted` and the Late card text against the ratios in the spec, with the browser's contrast tool.

### Phase 3: the mode store and the toggle

1. Write `mode.test.ts` and the TopBar toggle tests first; watch them fail.
2. Write `mode.ts`, then the toggle in `TopBar.tsx`. Tests pass.
3. Add the inline script to `index.html`.

### Phase 4: end to end and screenshots

1. Write `e2e/mode.spec.ts`; run it.
2. Write `e2e/screenshots.spec.ts`; run it with `SCREENSHOTS=1` and commit the four images.

### Phase 5: finish

1. `npm run check` passes with no rule weakened and no suppression comment.
2. A person walks every section in both modes in Chrome, by eye, with the console open.
3. Update `docs/spec.md` where the build differs, and `docs/STATUS.md`.

## Risks

- **Light mode drifts.** Moving literals into tokens can change a value by a shade (for example `rgb(7 59 76 / 45%)` in the dashboard legend versus `--shade` at 30%). Phase 1 is a separate step with a pixel comparison so any drift is caught before dark values exist. Where a literal has no matching token, keep its exact value as a new token rather than round it to a close one.
- **Flash of light on reload.** If the script runs after the CSS paints or after React mounts, dark mode flickers. It is a blocking inline script in `<head>`, before the module script, and the end-to-end test checks the attribute is set before the app renders.
- **Recharts and `var()`.** Recharts passes colors through to SVG attributes, where `var(--x)` works in Chrome for `fill` and `stroke`, but `stopColor` on a gradient `<stop>` needs care. If an attribute does not resolve, set it through `style` instead, still reading the token. No `getComputedStyle` lookups, which would not update on toggle.
- **`color-mix()` support.** Needed for badge tints from `var()`. Supported in current Chrome, Firefox and Safari; the app targets current desktop browsers only.
- **Strict Content-Security-Policy.** If one is ever added, the inline script needs a hash. None today.
- **Bad stored value.** `localStorage` may hold anything, or throw. Only the exact string `dark` turns dark mode on; anything else, or an exception, is light (R35).
- **Console errors fail every e2e test.** A missing icon import or a React warning from the toggle breaks the whole suite, so run the e2e tests after Phase 3, not only at the end.
- **Screenshots go stale or make tests flaky.** Keeping them behind `SCREENSHOTS=1` avoids rewriting binary files on each run and keeps `npm test` free of visual comparisons.

## Proof

### Unit tests (Vitest)

`frontend/src/mode.test.ts`

- `readMode()` returns `light` when nothing is saved.
- `readMode()` returns `dark` when `dark` is saved.
- `readMode()` returns `light` for an unknown value such as `blue`.
- `readMode()` returns `light` when `localStorage.getItem` throws.
- `saveMode('dark')` stores `dark` under `accountable-mode`.
- `applyMode('dark')` sets `data-mode="dark"` on `<html>`; `applyMode('light')` removes it.

`frontend/src/components/TopBar.test.tsx`

- In light mode the toggle is labelled "Switch to dark mode" and shows the moon.
- Clicking it switches `<html>` to dark, saves `dark`, and the label becomes "Switch to light mode" with the sun.
- Clicking again returns to light and saves `light`.
- It starts in dark mode when `dark` is already saved.
- It sits in the top bar's right group, after Add deal.

`frontend/src/components/Badges.test.tsx`

- Each stage badge takes its colors from its tokens (`var(--won-text)` for Won, `var(--lost-text)` for Lost), with no hex value.

### End-to-end tests (Playwright, Chrome), `e2e/mode.spec.ts`

- A fresh browser opens in light mode: no `data-mode` on `<html>`, toggle labelled "Switch to dark mode".
- Clicking the toggle sets dark mode, the page background changes to `#04232E`, and the label becomes "Switch to light mode".
- After a reload, dark mode is still on and the label still reads "Switch to light mode".
- No flash: with `dark` saved, `data-mode="dark"` is already on `<html>` at `DOMContentLoaded`, before React mounts.
- Switching back to light and reloading stays light.
- Keyboard: Tab reaches the toggle, Enter switches the mode, Space switches it back.
- The toggle is present on a record page and on "This page does not exist."
- A bad saved value (`blue`) opens in light mode.
- Every test passes the existing console-error check in `e2e/fixtures.ts`.

### Screenshots, `e2e/screenshots.spec.ts` (run with `SCREENSHOTS=1`)

- Dashboard and pipeline, each in light and dark mode, saved to `docs/changes/dark-mode/`.

### Checks

- `npm run check` passes: formatting, lint, complexity, types, gitleaks, all tests, coverage at least 80%.
- No hex or `rgb()` color outside the token blocks of `theme.css`, checked by grep.
