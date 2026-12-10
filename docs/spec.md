# Spec: Accountable

What Accountable is and does today. This is the authority on the product: when the code and this spec disagree, one of them is wrong. Each change updates this spec to describe the product as it stands after the change. Stack in `docs/TECH_STACK.md`, look in `docs/BRAND.md`.

## Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## Product

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it is a complete sales CRM for one salesperson, running on their own computer, with no other systems involved. It does the everyday CRM essentials well and should feel sharp, modern and professional.

It has five sections:

- **Dashboard**, the landing page: how sales are going at a glance.
- **Organizations**: the companies we do business with.
- **Contacts**: the people we deal with. A lead is a contact with the lead status, so there's no separate list of leads.
- **Deals**: the potential sales.
- **Pipeline**: the deals as cards on a board, one column per stage.

Every section comes in a light mode (the default) and a dark mode, switched from the top bar.

## Decisions

Choices the product makes where the obvious reading leaves a gap. The requirements below follow them.

1. **Fonts offline.** The three brand fonts are bundled with the `@fontsource` npm packages, so nothing is fetched at runtime.
2. **First install.** `npm run dev` needs `npm install` first, and Node 24+ and uv on the machine. A root `postinstall` script runs `uv sync`. `docs/STATUS.md` says so in its run instructions.
3. **Sample data stays fresh.** The seed computes every date relative to the day it runs ("won 4 months ago", "follow-up due in 2 days").
4. **Closed deals have a past close date.** Revenue won is grouped by close date, so a Won deal dated next month would vanish from the charts. A Won or Lost deal's empty or future close date becomes today: when it moves to Won or Lost, when it is created at Won or Lost, and when it is edited while Won or Lost. A past close date is kept.
5. **Cumulative funnel.** A deal counts towards its current stage and every stage before it, so a Negotiation deal counts in New, Qualified, Proposal and Negotiation. Every Won deal ever counts in every stage, not only the last 12 months. Lost deals are left out. Each bar is no larger than the one before.
6. **Stage-change entries.** They are timeline entries of type `stage_change`, created by the server only, shown but not editable or deletable, and deleted with their deal.
7. **A deal's activities on its contact's timeline** are worked out when the timeline is read, not copied. If a deal's main contact changes, the deal's whole history moves to the new contact's timeline. Deleting a contact does not delete activities logged on a deal.
8. **Probability on a stage change.** The server sets the new stage's usual probability on every stage change, unless the same request also sends a probability different from the deal's current one. In that case the sent value is kept.
9. **"Coming up" follow-ups.** The dashboard lists every overdue follow-up, plus those due today or in the next 7 days.
10. **Stage colors.** New Sea Green, Qualified Marigold, Proposal Coral, Negotiation Cerulean, Won Midnight, Lost a neutral grey. Raspberry is kept for "late" and "overdue", so it always means a problem. Midnight would vanish on dark panels, so in dark mode Won is Sea Mist with Midnight text and Lost a dark slate (`--won` and `--lost` under Tokens).
11. **Contrast.** White on Cerulean and on Raspberry fails WCAG AA for normal text, and Sea Green, Marigold and Coral fail as text on white. Brand colors are fills with Midnight text, and the darker `-text` variants in Visual design are used for small text on white. In dark mode, lighter `-text` variants take their place, so small colored text passes 4.5:1 on dark panels too.
12. **Won and Lost columns grow forever.** The board shows every deal ever closed. Fine at one person's data size.
13. **Money format.** Whole US dollars, shown as `$48,000`. Large dashboard figures may be shortened (`$1.2M`), with the full figure in a tooltip.
14. **"Today" and time zones.** Everything uses the computer's local date and time. Late deals and overdue follow-ups are judged against the local date, computed by the backend.
15. **No global search.** The top bar has no search box. Each table has its own (R16).
16. **Dark mode is a choice kept in the browser.** The mode is saved in the browser's `localStorage`, not in the database, so it belongs to the browser, not to the data. It does not follow the device's own dark mode setting: light is the default until the user picks dark.
17. **Dark surfaces are Midnight, not black.** Dark mode uses deep shades of Midnight for the page and panels and Sea Mist for text, rather than the neutral black panels `docs/BRAND.md` mentions, so the app keeps its brand color in both modes.

## Requirements

### General

- R1. `npm run dev` starts the backend and frontend together and opens the browser at the dashboard. It needs no internet connection. It works on Mac, Linux and Windows.
- R2. Data lives in one SQLite file (`data/accountable.db`, git-ignored). When the file does not exist, the backend creates it and fills it with sample data.
- R3. Every change is saved straight away through the API. It survives a browser refresh and an app restart.
- R4. `npm run seed` asks "This deletes all data and restores the sample data. Continue? (y/N)" and does nothing unless the answer is `y`. `npm run seed -- --yes` skips the question.
- R5. Tests use their own database file, set by the `ACCOUNTABLE_DB` environment variable. Running `npm test` never touches `data/accountable.db`.
- R6. Light mode by default, with a dark mode (R34–R36). Laid out for laptop and desktop screens 1280 px wide and up. No sign-in.
- R7. No errors or warnings in the browser console during normal use. Forms check required fields before sending, so a missing field never shows as a failed request.
- R8. The API answers only requests addressed to `localhost` or `127.0.0.1`, so a web page cannot reach it through DNS rebinding.

### Records

| Record | Fields | Required |
|---|---|---|
| Organization | name, website, industry, notes | name |
| Contact | name, email, phone, job title, organization, status (`lead`, `qualified`, `customer`) | name, status (default `lead`) |
| Deal | name, organization, main contact, stage (New, Qualified, Proposal, Negotiation, Won, Lost), value (USD, whole dollars, ≥ 0), probability (0–100), expected or actual close date, position in column | name, stage (default New), value |
| Activity | type (`note`, `call`, `email`), contact or deal (exactly one), description, happened at (date and time, default now), follow-up date, done | type, contact or deal, description, happened at |

An organization has many contacts and many deals. Every field not marked required can be left empty and saved, including a contact's organization and a deal's organization, main contact and close date.

- R9. Usual probability per stage: New 10, Qualified 25, Proposal 50, Negotiation 75, Won 100, Lost 0. A new deal takes its stage's probability unless one is given. On a stage change the deal takes the new stage's probability (decision 8). A probability set by hand stays until the next stage change.
- R10. A deal is **late** when its stage is not Won or Lost and its close date is before today.
- R11. When a deal's stage changes, by drag or by the edit form, the server adds a `stage_change` timeline entry such as "Moved from Proposal to Negotiation", timed now. It shows in the deal's timeline and in the dashboard's recent activity.
- R12. A deal's main contact becomes a `customer` when the deal moves to Won, is created at Won, or is given a new main contact while Won. Editing a Won deal without changing its contact leaves the status alone. Statuses never go down by themselves; moving the deal out of Won changes nothing.
- R13. A Won or Lost deal's empty or future close date becomes today (decision 4).
- R14. Deletion asks first, in a dialog that names the record and says what happens to linked records, with counts:
  - Organization: "Its 3 contacts and 2 deals will be kept, with no organization."
  - Contact: "Their 5 activities will be deleted. 2 deals will be kept, with no main contact."
  - Deal: "Its 4 activities will be deleted."
- R15. A follow-up is an activity with a follow-up date and done = false. It shows on the dashboard as a task until it's marked done. It is **overdue** when the date is before today.

### Tables (Organizations, Contacts, Deals)

- R16. Each table has a search box that filters rows as you type, matching both the text each cell shows (such as `$48,000`, `75%` or `Late`) and the stored value.
- R17. Clicking a column heading sorts by it; clicking again reverses. The current sort shows an arrow.
- R18. Each table has an "Add" button that opens a form in a dialog. Each row has Edit and Delete actions. Clicking a row opens the record's page; the first cell of each row is also a button that opens it from the keyboard.
- R19. Columns:
  - Organizations: Name, Industry, Website, Contacts (count), Open deals (count), Open value.
  - Contacts: Name, Status, Organization, Job title, Email, Phone. Status filter: All, Lead, Qualified, Customer, with counts.
  - Deals: Name, Organization, Main contact, Stage, Value, Probability, Close date. Late deals show a Raspberry "Late" tag and their close date in Raspberry.
- R20. An empty table, or a search with no matches, says so and offers to add a record or clear the search.

### Record pages

- R21. Organization page: its fields, its contacts table, its deals table. Edit and delete from the page header.
- R22. Contact page: its fields, its organization (linked), the deals where they are the main contact, and their timeline.
- R23. Deal page: its fields (stage, value, probability, expected revenue, close date, late tag), its organization and main contact (linked), and its timeline.
- R24. A timeline lists entries newest first: the record's activities, and on a contact page also the activities and stage changes of deals where they are the main contact, each marked with the deal's name. Each entry shows type icon, description, when it happened, and any follow-up date with a done checkbox.
- R25. Contact and deal pages have a "Log activity" form: type, description, happened at (default now), optional follow-up date. Activities on the timeline can be edited and deleted (with confirmation). Stage-change entries cannot.

### Pipeline

- R26. One column per stage, in order New, Qualified, Proposal, Negotiation, Won, Lost. Each card shows the deal's name, organization, value, probability and close date. Late cards carry a Raspberry "Late" tag.
- R27. Dragging a card to another column changes the deal's stage (with R9, R11, R12, R13). Dragging within a column changes its place. A card can be dropped anywhere in a column, including the empty space at its bottom, and stays exactly where it was dropped, after a refresh too.
- R28. The board header shows total value and expected revenue (value × probability) of open deals (not Won or Lost). Each column header shows its deal count, total value and expected revenue. All figures update the moment a card is dropped, before the server replies. If the server refuses a move, the card goes back at once, even during another drag, and an error message shows. A second drag made while the first move is saving is kept; the board returns to the server's layout only when no drag or move is in progress.
- R29. Each column has an "Add deal" button that opens the deal form with that stage set. The new deal goes to the bottom of the column.
- R30. Clicking a card opens the deal's page. The board works with the keyboard as well as the mouse: while a card is held, left and right arrows move it to the next column, up and down move it within the column.

### Dashboard

- R31. Figures, all computed by the backend from current data:
  - Open pipeline: total value and count of open deals.
  - Expected revenue: sum of value × probability of open deals.
  - Revenue won and deals won over the last 12 months (current month and the 11 before, by close date), and the best month.
  - Revenue won by month, 12 points: line chart.
  - Deals won by month, 12 bars: bar chart.
  - Funnel: cumulative value per stage New to Won (decision 5). Its caption says Won counts every deal ever won.
  - Open pipeline by stage: open value per open stage, with the expected revenue part shaded.
  - Recent activity: the 10 latest timeline entries of any kind, with a link to their contact or deal.
  - Follow-ups: overdue ones first (oldest first, in Raspberry), then those due in the next 7 days. Each has a done checkbox; ticking it removes it from the list.
- R32. The dashboard reloads its data each time it is opened, so it reflects a deal just won or a follow-up just added.

### Appearance

- R34. A sun or moon icon button on the right of the top bar, beside Add deal, switches between light and dark mode. Light mode shows the moon, dark mode the sun. Its accessible label names the action: "Switch to dark mode" or "Switch to light mode". It works from the keyboard (Tab to it, Enter or Space to press it). It is on every page, including record pages and "This page does not exist."
- R35. The choice is saved in `localStorage` and applies before the page first draws, so a reload or a new tab in dark mode never flashes light. With nothing saved, or a value it does not recognise, the app is in light mode.
- R36. Every part of the app follows the mode: pages, tables, forms, dialogs, menus, badges, the pipeline board, charts, and error and empty messages. Light mode looks exactly as it did before dark mode existed, apart from the toggle. Text in both modes meets decision 11.

### Sample data

- R33. Dates relative to the day the seed runs. At least: 12 organizations across 6+ industries; 40 contacts at all three statuses; 40 deals at every stage, with 15+ Won spread over the last 12 months, 5+ Lost, open deals closing over the next 4 months and 4+ open deals already late; 80+ activities across contacts and deals, with stage-change entries for deals that have moved, 5+ follow-ups due in the next 7 days and 3+ overdue. Names and companies are fictional and realistic.

## Design

### Architecture

```
browser ──► Vite dev server :5173 (React app)
                │  /api/* proxied
                ▼
            FastAPI :8000 ──► SQLAlchemy Core ──► SQLite file
```

- Root `package.json`: workspace `frontend/`. Scripts:
  - `dev`: `concurrently` runs `uv run uvicorn backend.app.main:app --port 8000` and the frontend dev server with `--open`.
  - `test`: backend pytest, then frontend type check and Vitest, then Playwright.
  - `seed`: `uv run python -m backend.app.seed`.
  - `postinstall`: `uv sync`.
- The backend owns every business rule (R9–R15, late, totals, funnel). The frontend displays what it gets and does optimistic updates only on the pipeline.

### Backend (`backend/app/`)

| File | Job |
|---|---|
| `db.py` | engine from `ACCOUNTABLE_DB` (default `data/accountable.db`), `MetaData` with the tables, `foreign_keys=ON`, create and seed when new |
| `models.py` | Pydantic request and response models |
| `queries.py` | shared reads and lookups, such as 404 for an unknown id |
| `rules.py` | stage probabilities, stage change side effects, late, overdue, date helpers |
| `routes/*.py` | one router per resource, plus `dashboard.py` |
| `seed.py` | sample data generator and the `seed` CLI with the confirm prompt and `--yes` |
| `main.py` | FastAPI app, trusted-host check (R8), routers under `/api` |

Tables (SQLAlchemy Core):

```
organizations  id, name, website, industry, notes
contacts       id, name, email, phone, job_title, status,
               organization_id → organizations ON DELETE SET NULL
deals          id, name, value INTEGER, probability INTEGER, stage, close_date DATE,
               position INTEGER, organization_id → organizations ON DELETE SET NULL,
               contact_id → contacts ON DELETE SET NULL
activities     id, type (note|call|email|stage_change), description, happened_at DATETIME,
               follow_up_date DATE NULL, done BOOLEAN,
               contact_id → contacts ON DELETE CASCADE NULL,
               deal_id → deals ON DELETE CASCADE NULL
               CHECK exactly one of contact_id, deal_id
```

The deletion rules come from the foreign keys, so they hold however a row is deleted.

API (JSON, all under `/api`):

| Method and path | Notes |
|---|---|
| `GET /health` | `{ok: true}` |
| `GET/POST /organizations`, `GET/PATCH/DELETE /organizations/{id}` | GET one includes contacts and deals; list includes counts and open value |
| `GET/POST /contacts`, `GET/PATCH/DELETE /contacts/{id}` | GET one includes organization, deals, timeline |
| `GET/POST /deals`, `GET/PATCH/DELETE /deals/{id}` | each deal includes `expected_revenue` and `late`; GET one includes timeline |
| `POST /deals/{id}/move` | body `{stage, index}`; sets stage (with side effects) and renumbers positions in the old and new columns in one transaction |
| `GET /{organizations,contacts,deals}/{id}/delete-impact` | counts for the delete dialog (R14) |
| `POST /activities`, `PATCH/DELETE /activities/{id}` | refuses to change or delete `stage_change` (409) |
| `GET /dashboard` | every R31 figure in one response |

Validation errors return 422 with a field-level message the form shows next to the field. Unknown ids return 404.

Search and sort happen in the browser: one user's data is a few thousand rows at most. `shortcut: client-side search/sort, move to server-side when data reaches ~10k rows or multi-user arrives.`

### Frontend (`frontend/src/`)

Libraries:

| Need | Library |
|---|---|
| Routing | React Router |
| Server data, caching, refetch | TanStack Query |
| Tables | TanStack Table |
| Charts | Recharts |
| Drag and drop | dnd-kit (`core`, `sortable`) |
| Dialogs, menus, checkbox | Radix UI primitives |
| Icons | lucide-react |
| Dates | date-fns |
| Fonts | `@fontsource/instrument-sans`, `@fontsource/instrument-serif`, `@fontsource/jetbrains-mono` |

Routes: `/` dashboard, `/organizations`, `/organizations/:id`, `/contacts`, `/contacts/:id`, `/deals`, `/deals/:id`, `/pipeline`. Any other path says "This page does not exist."

Where things are:

| Path | Job |
|---|---|
| `api.ts` | API calls and types |
| `format.ts` | money, dates, relative times, plurals |
| `index.html` | a small inline script that reads the saved mode and sets it on `<html>` before the app loads (R35) |
| `pipeline.ts` | the board's layout, moves, put-back of a refused move, totals |
| `pages/` | one file per section; `records.tsx` holds the three record pages |
| `forms/` | `OrganizationForm`, `ContactForm`, `DealForm` |
| `components/` | `TopBar`, `DataTable` (search, sort, row actions, empty state), `RecordDialog` (form in a dialog), `ConfirmDelete` (fetches delete impact), `Timeline`, `ActivityForm`, `Badges` (`StageBadge`, `StatusBadge`, `LateTag`, `OverdueTag`) |
| `theme.css` | every style: tokens below for both modes, and the shared classes. No UI kit, so the brand is not fighting a default theme. Components and charts take every color from these tokens, with no color values of their own |

### Visual design

**Layout.** Mockup D (`docs/mockups/d-combined-*`) is the visual target. A `--panel` top bar, 64 px high, with the wordmark "Accountable" on the left, the five sections as tabs in a `--tint` segmented control (lucide icons LayoutDashboard, Building2, Users, DollarSign, Columns3; the active tab is an `--active` fill with `--on-active` text and a Sea Green icon), and on the right an Add deal button that opens the deal form and then the new deal's page, with the light/dark toggle (R34) beside it as a secondary icon button. Main area on the `--bg` page background, 28–32 px padding, full width. Each page starts with its title (26 px, semibold).

**Tokens.** Every color, radius and shadow lives in `theme.css` as a token, with one value per mode. Components, badges and charts use these tokens and hold no color values of their own. Dark values apply when dark mode is on; light mode is the default. Contrast ratios are WCAG, on `--panel` unless stated.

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

**Tables.** One `--panel` per table, no outer border, row dividers in `--line`, 44 px rows, hover tint `--tint`. Row actions (Edit, Delete) appear as icon buttons on row hover and on keyboard focus. Money and numbers right-aligned in mono.

**Dialogs.** Centred `--panel`, 520 px wide, 18 px radius, on `--overlay`. Labels above fields; required fields marked "Required". Save is primary; Cancel secondary. Esc and the overlay close it. A failed delete's error clears when the dialog closes.

**Pipeline.** As `docs/mockups/d-combined-pipeline.html`. A summary strip: Open pipeline, Expected revenue (Sea Green text variant), and a bar showing each open stage's share of open value. Six columns at least 200 px wide, scrolling sideways if the window is narrow. Each column header is a filled block in its stage color (Negotiation `--cerulean-deep` with white text, Won `--won` with `--on-won` text, Lost `--tint`), with stage name, deal count, total value and expected revenue. Cards: `--panel`, 14 px radius, shadow; name semibold, organization muted, value in mono, probability as a figure and a thin meter in the stage color, close date. Late cards have a pale Raspberry background (`--late-bg`), the Raspberry "Late" pill and the close date in Raspberry text. While dragging, the card lifts and a placeholder shows where it will land. Each column ends with a dashed "Add deal" button.

**Dashboard.** As `docs/mockups/d-combined-dashboard.html`. Two columns, the right one 400 px, 24 px gaps:

1. Left, the main panel: Revenue won over the last 12 months as a large mono figure, beside Deals won and Expected revenue, and an Instrument Serif line naming the best month. Below, the revenue won line chart (Sea Green line with a soft fill fading to transparent, the one gradient on the page, each point labelled, the axis starting at $0 with round steps), and under it the deals won bar chart in Marigold sharing the same month axis, with the line's points over the bars.
2. Right, "Open pipeline": one track per open stage, its value in the stage color with the expected revenue part shaded (darker in light mode, lighter in dark mode, matching its key swatch), and the open total.
3. Right, "Sales funnel": vertical steps from New to Won in stage colors, each labelled with its value.
4. Below, two panels side by side: "Follow-ups" (overdue first with how many days late in Raspberry, then upcoming; each row has a done checkbox and links to its contact or deal) and "Recent activity" (grey type icon, description, record link, relative time).

Charts use Recharts with the theme tokens, no chart borders, light gridlines in `--line`, and Instrument Sans for axis labels. Axis labels are `--axis`, line labels `--ink`, bar labels `--on-brand`, point centres `--panel`, and the tooltip a `--panel` box with a `--field-line` border, so charts follow the mode.

**Copy.** Plain labels: "Add organization", "Log activity", "Delete deal", "Save", "Cancel". Empty states say what is missing and what to do ("No contacts match 'acme'. Clear search"). No exclamation marks. Money always with `$`.

### Testing

- **Backend (pytest)**: each rule in R8–R15, R31 and R33 against a temporary database: probability on stage change, hand-set probability kept, stage-change entry created, Won makes contact customer and never demotes, close date on closed deals, deletion cascades and set-nulls, move renumbers positions, funnel and monthly totals, trusted hosts, seed confirm prompt and `--yes`.
- **Frontend (Vitest)**: money and date formatting, badges, late and overdue display, table search and sort, delete wording, the activity form, pipeline totals and put-back, the mode store (saved, unknown and unreadable values) and the light/dark toggle.
- **End to end (Playwright with installed Chrome)**: starts both servers on their own ports and a test database seeded fresh before each test. Covers create, search, sort, edit and delete for each record type, surviving a reload; the contact status filter; dragging cards across and within columns, checking stage, probability, totals and persistence after reload; a refused move going back; adding a deal in a column; moving to Won and checking the contact; logging an activity with a follow-up and seeing it on the deal, the contact and the dashboard; marking it done; the dashboard figures against the API. Clicking the light/dark toggle switches the mode, changes the button's label, and the mode is still on after a reload; a saved dark mode is on before the app appears; the toggle works from the keyboard and is on record pages and the not-found page; an unknown saved value opens in light mode; the dark expected-revenue shade matches its key swatch. `e2e/screenshots.spec.ts` saves the dark-mode screenshots only with `SCREENSHOTS=1`. Each test fails on any console error or warning.
- Passing tests is necessary but not enough: a person also walks every section and action in a real browser, checks each screen by eye, and watches the console.

## Out of scope

Not in Accountable today: sign-in, user accounts or several users sharing data, a record of who did what; making it reachable beyond the computer it runs on; following the device's own dark mode setting; a phone layout; AI features; email, calendar or phone integrations; currencies other than US dollars; reports beyond the dashboard; tags or custom fields; changing the pipeline stages; importing or exporting data.
