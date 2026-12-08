# Spec: the Accountable MVP

Requirements and design for the MVP described in `docs/intent.md`. Stack from `docs/TECH_STACK.md`, look from `docs/BRAND.md`.

## Concerns

Points where the intent is unclear, clashes with another doc, or hides a decision. Each has the decision this spec takes; change it here before building if it is wrong.

1. **Fonts vs offline.** The brand loads fonts from Google Fonts, but the app must work with no internet connection. Decision: bundle the three fonts with the `@fontsource` npm packages, so nothing is fetched at runtime.
2. **"One command" needs a first install.** `npm run dev` only works after `npm install` and `uv sync`, and needs Node 24+ and uv on the machine. Decision: a root `postinstall` script runs `uv sync`, and `docs/STATUS.md` documents `npm install` once, then `npm run dev`. A non-technical user still has to install Node and uv first. Say so plainly in the run instructions.
3. **Sample data goes stale.** Fixed dates would leave the 12-month charts and follow-ups empty within months. Decision: the seed computes every date relative to the day it runs (for example "won 4 months ago", "follow-up due in 2 days").
4. **Won deals with no close date or a future one.** Revenue won is grouped by close date, so a Won deal dated next month would vanish from the charts. Decision: when a deal moves to Won or Lost and its close date is empty or in the future, the close date becomes today. A past close date is kept.
5. **Funnel meaning.** "How much value reaches each stage" needs to know where each deal has been. Decision: a deal counts towards its current stage and every stage before it, so a Negotiation deal counts in New, Qualified, Proposal and Negotiation. Won deals count in every stage. Lost deals are left out, because the funnel would otherwise need their stage history. This is a cumulative funnel, so each bar is no larger than the one before.
6. **Stage-change entries are not activities a user writes.** Their type is not note, call or email. Decision: they are timeline entries of type `stage_change`, created by the server only, shown but not editable or deletable. They are deleted with their deal.
7. **A deal's activities on its contact's timeline.** Decision: worked out when the timeline is read, not copied. If a deal's main contact changes, the deal's whole history moves to the new contact's timeline. Deleting a contact does not delete activities logged on a deal.
8. **Probability when the stage and probability change in the same edit.** Decision: the server sets the new stage's usual probability on every stage change, unless the same request also sends a probability different from the deal's current one. In that case the sent value is kept.
9. **"Coming up" has no window.** Decision: the dashboard lists every overdue follow-up, plus those due today or in the next 7 days.
10. **Six stages, five brand colors.** Decision: New Sea Green, Qualified Marigold, Proposal Coral, Negotiation Cerulean (the brand's order), Won Midnight, Lost a neutral grey. Raspberry is kept for "late" and "overdue", so it always means a problem.
11. **Brand colors that fail contrast.** White text on Cerulean (3.96:1) and on Raspberry (3.62:1) fails WCAG AA for normal-size text. Sea Green, Marigold and Coral fail as text on white. Decision: use the brand colors as fills with Midnight text, and use the darker text variants in the Design section for small text on white.
12. **Won and Lost columns grow forever.** The board shows every deal ever closed. Fine for the MVP's data size; a later intent may limit them to recent months.
13. **Money format.** Values are whole US dollars, shown as `$48,000`. Cents are not needed for deal values. Large figures on the dashboard may be shortened (`$1.2M`), with the full figure in a tooltip.
14. **"Today" and time zones.** Everything uses the computer's local date and time. Late deals and overdue follow-ups are judged against the local date, computed by the backend.

## Requirements

### General

- R1. `npm run dev` starts the backend and frontend together. The browser opens at the dashboard. It needs no internet connection.
- R2. Data lives in one SQLite file (`data/accountable.db`, git-ignored). When the file does not exist, the backend creates it and fills it with sample data.
- R3. Every change is saved straight away through the API. It survives a browser refresh and an app restart.
- R4. `npm run seed` asks "This deletes all data and restores the sample data. Continue? (y/N)" and does nothing unless the answer is `y`. `npm run seed -- --yes` skips the question.
- R5. Tests use their own database file, set by the `ACCOUNTABLE_DB` environment variable. Running `npm test` never touches `data/accountable.db`.
- R6. Light mode only, laid out for screens 1280 px wide and up. No sign-in.
- R7. No errors or warnings in the browser console during normal use.

### Records

| Record | Fields | Required |
|---|---|---|
| Organization | name, website, industry, notes | name |
| Contact | name, email, phone, job title, organization, status (`lead`, `qualified`, `customer`) | name, status (default `lead`) |
| Deal | name, organization, main contact, stage, value (USD, whole dollars, ≥ 0), probability (0–100), close date, position in column | name, stage (default New), value |
| Activity | type (`note`, `call`, `email`), contact or deal (exactly one), description, happened at (date and time, default now), follow-up date, done | type, contact or deal, description, happened at |

- R8. Optional fields can be left empty and saved.
- R9. Usual probability per stage: New 10, Qualified 25, Proposal 50, Negotiation 75, Won 100, Lost 0. A new deal takes its stage's probability unless one is given. On a stage change the deal takes the new stage's probability (see concern 8). A probability set by hand stays until the next stage change.
- R10. A deal is **late** when its stage is not Won or Lost and its close date is before today.
- R11. When a deal's stage changes, by drag or by the edit form, the server adds a `stage_change` timeline entry: "Moved from Proposal to Negotiation", timed now.
- R12. When a deal moves to Won, its main contact's status becomes `customer`. Statuses never go down by themselves; moving the deal out of Won changes nothing.
- R13. When a deal moves to Won or Lost, an empty or future close date becomes today (concern 4).
- R14. Deletion asks first, in a dialog that names the record and says what happens to linked records, with counts:
  - Organization: "Its 3 contacts and 2 deals will be kept, with no organization."
  - Contact: "Their 5 activities will be deleted. 2 deals will be kept, with no main contact."
  - Deal: "Its 4 activities will be deleted."
- R15. A follow-up is an activity with a follow-up date and done = false. It is **overdue** when the date is before today.

### Tables (Organizations, Contacts, Deals)

- R16. Each table has a search box that filters rows by any visible text, as you type.
- R17. Clicking a column heading sorts by it; clicking again reverses. The current sort shows an arrow.
- R18. Each table has an "Add" button that opens a form in a dialog. Each row has Edit and Delete actions. Clicking a row opens the record's page.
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
- R27. Dragging a card to another column changes the deal's stage (with R9, R11, R12, R13). Dragging within a column changes its place. The card stays exactly where it was dropped, after a refresh too.
- R28. The board header shows total value and expected revenue of open deals (not Won or Lost). Each column header shows its deal count, total value and expected revenue. All figures update the moment a card is dropped, before the server replies; if the server rejects the move, the card goes back and an error message shows.
- R29. Each column has an "Add deal" button that opens the deal form with that stage set. The new deal goes to the bottom of the column.
- R30. Clicking a card opens the deal's page. The board works with the keyboard as well as the mouse (dnd-kit keyboard sensor).

### Dashboard

- R31. Figures (all computed by the backend from current data):
  - Open pipeline: total value and count of open deals.
  - Expected revenue: sum of value × probability of open deals.
  - Revenue won and deals won over the last 12 months (current month and the 11 before, by close date).
  - Revenue won by month, 12 points: line chart.
  - Deals won by month, 12 bars: bar chart.
  - Funnel: cumulative value per stage New to Won (concern 5).
  - Pipeline by stage: open value per open stage as a horizontal stacked bar, in stage colors.
  - Recent activity: the 10 latest timeline entries of any kind, with a link to their contact or deal.
  - Follow-ups: overdue ones first (oldest first, in Raspberry), then those due in the next 7 days. Each has a done checkbox; ticking it removes it from the list.
- R32. The dashboard reloads its data each time it is opened, so it reflects a deal just won or a follow-up just added.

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
  - `dev`: `concurrently` runs `uv run uvicorn backend.app.main:app --port 8000` and `npm -w frontend run dev`.
  - `test`: backend pytest, then frontend Vitest, then Playwright.
  - `seed`: `uv run python -m backend.app.seed`.
  - `postinstall`: `uv sync`.
- The backend owns every business rule (R9–R15, late, totals, funnel). The frontend displays what it gets and does optimistic updates only on the pipeline.

### Backend (`backend/app/`)

| File | Job |
|---|---|
| `db.py` | engine from `ACCOUNTABLE_DB` (default `data/accountable.db`), `MetaData` with the tables, `foreign_keys=ON`, create and seed when new |
| `models.py` | Pydantic request and response models |
| `rules.py` | stage probabilities, stage change side effects, late, date helpers |
| `routes/*.py` | one router per resource, plus `dashboard.py` |
| `seed.py` | sample data generator and the `seed` CLI with the confirm prompt and `--yes` |
| `main.py` | FastAPI app, routers under `/api` |

Tables (SQLAlchemy Core):

```
organizations  id, name, website, industry, notes, created_at
contacts       id, name, email, phone, job_title, status,
               organization_id → organizations ON DELETE SET NULL, created_at
deals          id, name, value INTEGER, probability INTEGER, stage, close_date DATE,
               position INTEGER, organization_id → organizations ON DELETE SET NULL,
               contact_id → contacts ON DELETE SET NULL, created_at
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

Routes: `/` dashboard, `/organizations`, `/organizations/:id`, `/contacts`, `/contacts/:id`, `/deals`, `/deals/:id`, `/pipeline`.

Shared components: `DataTable` (search, sort, row actions, empty state), `RecordDialog` (form in a dialog), `ConfirmDelete` (fetches delete impact), `Timeline`, `ActivityForm`, `StageBadge`, `StatusBadge`, `LateTag`, `Money`.

Plain CSS with custom properties in one `theme.css` (tokens below) and CSS modules per component. No UI kit, so the brand is not fighting a default theme.

### Visual design

**Layout.** Mockup D (`docs/mockups/d-combined-*`) is the visual target. A white top bar, 64 px high, with the wordmark "Accountable" on the left, the five sections as tabs in a `#F0F4F5` segmented control (lucide icons LayoutDashboard, Building2, Users, DollarSign, Columns3; the active tab is a Midnight fill with white text and a Sea Green icon), and on the right the search box and the Add deal button. Main area on the `#F0F4F5` page background, 28–32 px padding, full width. Each page starts with its title (26 px, semibold).

**Tokens.**

| Token | Value | Use |
|---|---|---|
| `--bg` | `#F0F4F5` | page |
| `--panel` | `#FFFFFF` | panels, cards, tables |
| `--ink` | `#073B4C` | all text |
| `--ink-muted` | `#073B4C` at 65% | secondary text |
| `--line` | `#073B4C` at 8% | table row dividers only |
| `--green` / `--green-text` | `#06D6A0` / `#037A5B` | primary fill / text on white |
| `--marigold` / `--marigold-text` | `#FFC145` / `#8A5A00` | |
| `--coral` / `--coral-text` | `#F78C6B` / `#A84A2C` | |
| `--cerulean` / `--cerulean-text` | `#118AB2` / `#0E7699` | info, links |
| `--raspberry` / `--raspberry-text` | `#EF476F` / `#C8264D` | late, overdue, delete |
| `--grey` | `#CDD8DB` (Sea Mist) | Lost stage, disabled |
| `--radius` | 14 px panels, 10 px cards, 8 px inputs and buttons | |
| `--shadow` | `0 1px 2px rgb(7 59 76 / 6%), 0 4px 16px rgb(7 59 76 / 6%)` | panels and cards, no outlines |

All darker `-text` variants measure at least 5:1 on white.

**Type.** Instrument Sans for all UI text: 14 px body, 13 px table cells, 12 px uppercase labels with 0.04 em tracking. JetBrains Mono for every number: money, percentages, dates in tables, counts, with tabular figures. Instrument Serif only for one accent: the dashboard greeting line ("Tuesday 8 December. Here is where sales stand.") in italic, 22 px.

**Buttons.** Primary: Sea Green fill, Midnight text, semibold. Secondary: white with a Midnight 8% fill on hover. Destructive: `--raspberry-text` `#C8264D` fill with white text (5.47:1), because white on brand Raspberry is too faint for button labels.

**Badges.** Rounded pills, 12 px semibold, tinted fill (color at 18%) with the darker text variant. Stages per concern 10. Contact status: lead Cerulean, qualified Marigold, customer Sea Green. "Late" and "Overdue": Raspberry fill, white text, bold.

**Tables.** One white panel per table, no outer border, row dividers in `--line`, 44 px rows, hover tint `#F0F4F5`. Row actions (Edit, Delete) appear as icon buttons on row hover and on keyboard focus. Money and numbers right-aligned in mono.

**Dialogs.** Centred white panel, 520 px wide, 16 px radius, Midnight overlay at 40%. Labels above fields; required fields marked "Required". Save is primary; Cancel secondary. Esc and the overlay close it.

**Pipeline.** As mockup B's pipeline (`docs/mockups/d-combined-pipeline.html`). A summary strip: Open pipeline, Expected revenue (Sea Green text variant), and a bar showing each open stage's share of open value. Six columns at least 200 px wide, scrolling sideways if the window is narrow. Each column header is a filled block in its stage color (Negotiation uses `#0E7699` with white text, Won Midnight with white text, Lost `#E4ECEE`), with stage name, deal count, total value and expected revenue. Cards: white, 14 px radius, shadow; name semibold, organization muted, value in mono, probability as a figure and a thin meter in the stage color, close date. Late cards have a pale Raspberry background (`#FDF1F4`), the Raspberry "Late" pill and the close date in Raspberry text. While dragging, the card lifts and a placeholder shows where it will land. Each column ends with a dashed "Add deal" button.

**Dashboard.** As mockup C's dashboard (`docs/mockups/d-combined-dashboard.html`). Two columns, the right one 400 px, 24 px gaps:

1. Left, the main panel: Revenue won over the last 12 months as a large mono figure, beside Deals won and Expected revenue, and an Instrument Serif line naming the best month. Below, the revenue won line chart (Sea Green line with a soft fill fading to transparent, the one gradient on the page, each point labelled), and under it the deals won bar chart in Marigold sharing the same month axis.
2. Right, "Open pipeline": one track per open stage, its value in the stage color with the expected revenue part shaded darker, and the open total.
3. Right, "Sales funnel": vertical steps from New to Won in stage colors, each labelled with its value.
4. Below, two panels side by side: "Follow-ups" (overdue first with how many days late in Raspberry, then upcoming; each row has a done checkbox and links to its contact or deal) and "Recent activity" (type icon, description, record link, relative time).

Charts use Recharts with the theme tokens, no chart borders, light gridlines in `--line`, and Instrument Sans for axis labels.

**Copy.** Plain labels: "Add organization", "Log activity", "Delete deal", "Save", "Cancel". Empty states say what is missing and what to do ("No contacts match 'acme'. Clear search"). No exclamation marks. Money always with `$`.

### Testing

- **Backend (pytest)**: each rule in R9–R15 and R31 against a temporary database: probability on stage change, hand-set probability kept, stage-change entry created, Won makes contact customer and never demotes, close date on Won, deletion cascades and set-nulls, move renumbers positions, funnel and monthly totals, seed confirm prompt and `--yes`.
- **Frontend (Vitest)**: money and date formatting, late and overdue display, table search and sort, optimistic pipeline totals.
- **End to end (Playwright with installed Chrome)**: starts both servers on a test database seeded fresh. One test per success criterion in `docs/intent.md`: create, search, sort, edit and delete each record type and see it after reload; contact status filter; drag a card across and within columns and check stage, probability, totals and persistence after reload; add a deal in a column; move to Won and check the contact; log an activity with a follow-up and see it on the deal, the contact and the dashboard; mark it done; check the dashboard figures against the API. Each test fails on any console error.
- Before calling the MVP done, a person walks every section and action in a real browser and checks each screen by eye (success criterion 8).

## Out of scope

As listed in `docs/intent.md`: sign-in and multiple users, dark mode, phone layout, AI, integrations, other currencies, reports beyond the dashboard, tags and custom fields, editable stages, import and export.
