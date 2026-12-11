# Spec: Appearance

The look shared by every page: layout, top bar, the theme (light, dark or system), tokens, type, buttons, badges, dialogs and copy. Part of `docs/spec.md`.

## Decisions

1\. **Fonts offline.** The three brand fonts are bundled with the `@fontsource` npm packages, so nothing is fetched at runtime.

10\. **Stage colors.** New Sea Green, Qualified Marigold, Proposal Coral, Negotiation Cerulean, Won Midnight, Lost a neutral grey. Raspberry is kept for "late" and "overdue", so it always means a problem. Midnight would vanish on dark panels, so in dark mode Won is Sea Mist with Midnight text and Lost a dark slate (`--won` and `--lost` under Tokens).

11\. **Contrast.** White on Cerulean and on Raspberry fails WCAG AA for normal text, and Sea Green, Marigold and Coral fail as text on white. Brand colors are fills with Midnight text, and the darker `-text` variants in Visual design are used for small text on white. In dark mode, lighter `-text` variants take their place, so small colored text passes 4.5:1 on dark panels too.

13\. **Money format.** Whole US dollars, shown as `$48,000`. Large dashboard figures may be shortened (`$1.2M`), with the full figure in a tooltip.

16\. **The theme is a choice kept in the browser.** Light, Dark or System, saved in the browser's `localStorage`, not in the database, so it belongs to the browser, not to the data or the person: someone else signing in on the same browser keeps it. System follows the device's own light or dark setting, and switches the moment the device does. System is the default until the user picks Light or Dark.

17\. **Dark surfaces are Midnight, not black.** Dark mode uses deep shades of Midnight for the page and panels and Sea Mist for text, rather than the neutral black panels `docs/BRAND.md` mentions, so the app keeps its brand color in both modes.

## Requirements

### Appearance

- R34. The theme is chosen in the user menu (R43): Light, Dark or System, the current one ticked. A choice applies at once. The menu is on every page, including record pages and "This page does not exist." Light and Dark set the mode; System sets the mode the device is in and follows it when it changes.
- R35. The choice is saved in `localStorage` (`light`, `dark` or `system`) and applies before the page first draws, System included, so a reload or a new tab never flashes the other mode. With nothing saved, or a value it does not recognise, the theme is System. A Light or Dark choice saved before System existed is kept.
- R36. Every part of the app follows the mode: pages, tables, forms, dialogs, menus, badges, the pipeline board, charts, the sign-in screen, the search dropdown, the user menu, and error and empty messages. Text in both modes meets decision 11.

## Design

### Visual design

**Layout.** Mockup D (`docs/mockups/d-combined-*`) is the visual target. A `--panel` top bar, 64 px high, with the wordmark "Accountable" on the left, the five sections as tabs in a `--tint` segmented control (lucide icons LayoutDashboard, Building2, Users, DollarSign, Columns3; the active tab is an `--active` fill with `--on-active` text and a Sea Green icon), then the search box (R46), and on the right an Add deal button that opens the deal form and then the new deal's page, with the user menu button (R43) beside it. Signed out, there is no top bar (R40). Main area on the `--bg` page background, 28–32 px padding, full width. Each page starts with its title (26 px, semibold).

**Tokens.** Every color, radius and shadow lives in `theme.css` as a token, with one value per mode. Components, badges and charts use these tokens and hold no color values of their own. Dark values apply when dark mode is on, whether chosen or followed from the device in System (R34); light values apply otherwise. Contrast ratios are WCAG, on `--panel` unless stated.

| Token | Light | Dark | Use |
|---|---|---|---|
| `--bg` | `#F0F4F5` | `#04232E` | page |
| `--panel` | `#FFFFFF` | `#0A3442` | panels, cards, tables, top bar, dialogs, inputs |
| `--tint` | `#E4ECEE` | `#0F4152` | segmented control, row and secondary button hover, Lost column header |
| `--ink` | `#073B4C` (Midnight) | `#CDD8DB` (Sea Mist), 9.1:1 | all text |
| `--muted` | Midnight at 68% | Sea Mist at 72%, 5.5:1 | secondary text |
| `--line` | Midnight at 8% | Sea Mist at 10% | table row dividers only |
| `--field-line` | Midnight at 18% | Sea Mist at 22% | input outlines |
| `--dash` / `--dash-hover` | Midnight at 14% / 30% | Sea Mist at 18% / 35% | dashed "Add deal" button |
| `--shade` | Midnight at 30% | Sea Mist at 30% | expected-revenue part of a pipeline track |
| `--shade-key` | Midnight at 45% | Sea Mist at 35% | expected-revenue swatch in the Open pipeline key |
| `--axis` | Midnight at 60% | Sea Mist at 72%, 5.5:1 | chart axis labels |
| `--active` / `--on-active` | `#073B4C` / `#FFFFFF` | `#155468` / `#FFFFFF`, 8.4:1 | active tab and segmented button |
| `--on-brand` | `#073B4C` | `#073B4C` | Midnight text and icons on brand fills: primary buttons, stage column headers, stage-change icons, bar labels |
| `--on-deep` | `#FFFFFF` | `#FFFFFF` | white text on `--danger` and `--cerulean-deep` |
| `--green` / `--green-text` | `#06D6A0` / `#037A5B` | `#06D6A0` / `#3FE3B8`, 8.1:1 | primary fill / small text |
| `--green-hover` | `#05C493` | `#05C493` | primary button hover |
| `--marigold` / `--marigold-text` | `#FFC145` / `#8A5A00` | `#FFC145` / `#FFD27A`, 9.3:1 | |
| `--coral` / `--coral-text` | `#F78C6B` / `#A84A2C` | `#F78C6B` / `#FFAD94`, 7.4:1 | |
| `--cerulean` / `--cerulean-text` | `#118AB2` / `#0E7699` | `#118AB2` / `#7FCDEB`, 7.5:1 | info, links |
| `--cerulean-deep` | `#0E7699` | `#0E7699` | Negotiation column header, white text 5.2:1 |
| `--raspberry` / `--raspberry-text` | `#EF476F` / `#C8264D` | `#EF476F` / `#FF9DB4`, 6.8:1 | late, overdue |
| `--danger` / `--danger-hover` | `#C8264D` / `#AD1F41` | `#C8264D` / `#AD1F41` | destructive button and Late pill fill, white text 5.5:1 |
| `--won` / `--on-won` | `#073B4C` / `#FFFFFF` | `#CDD8DB` / `#073B4C`, 8.3:1 | Won stage fill, and text on it |
| `--won-text` | `#073B4C` | `#CDD8DB` | Won badge text |
| `--lost` / `--lost-text` | `#CDD8DB` / `#4F6B74` | `#2B4A55` / `#9FB3B9`, 6.1:1 | Lost stage fill and disabled / Lost badge text |
| `--late-bg` | `#FDF1F4` | `#253647`, Late text 6.3:1 | late pipeline card |
| `--overlay` | Midnight at 40% | `#02141A` at 60% | behind dialogs |
| `--shadow` | `0 1px 2px rgb(7 59 76 / 5%), 0 3px 12px rgb(7 59 76 / 5%)` | `0 1px 2px rgb(2 20 26 / 40%), 0 3px 12px rgb(2 20 26 / 40%)` | panels and cards, no outlines |
| `--shadow-lift` | `0 16px 36px rgb(7 59 76 / 22%)` | `0 16px 36px rgb(2 20 26 / 60%)` | dialogs, a card being dragged |
| `--radius` | 16 px | 16 px | panels. Cards 14 px, buttons 10 px, inputs 8 px, dialogs 18 px |

Light `-text` variants measure at least 5:1 on white. Dark `-text` variants measure at least 6.8:1 on `--panel` and at least 5.5:1 on their own badge tint. Brand fills keep Midnight text in both modes. The toast is `--ink` with `--panel` text, so it inverts with the mode.

**Type.** Instrument Sans for all UI text: 14 px body, 13 px table cells, 12 px uppercase labels with 0.04 em tracking. JetBrains Mono for every number: money, percentages, dates in tables, counts, with tabular figures. Instrument Serif only for one accent: the dashboard greeting line ("Tuesday 8 December. Here is where sales stand.") in italic, 22 px.

**Buttons.** Primary: Sea Green fill, Midnight text, semibold. Secondary: `--panel` with a `--tint` fill on hover. Destructive: `--danger` fill with white text (5.47:1), because white on brand Raspberry is too faint for button labels.

**Badges.** Rounded pills, 12 px semibold, tinted fill (color at 18%) with its `-text` variant (Won uses `--won-text`, Lost `--lost-text`). Stages per decision 10. Contact status: lead Cerulean, qualified Marigold, customer Sea Green. "Late" and "Overdue": `--danger` fill, white text, bold.

**Dialogs.** Centred `--panel`, 520 px wide, 18 px radius, on `--overlay`. Labels above fields; required fields marked "Required". Save is primary; Cancel secondary. Esc and the overlay close it. A failed delete's error clears when the dialog closes.

**Copy.** Plain labels: "Add organization", "Log activity", "Delete deal", "Save", "Cancel". Empty states say what is missing and what to do ("No contacts match 'acme'. Clear search"). No exclamation marks. Money always with `$`.
