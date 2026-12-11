# Spec: Accountable

What Accountable is and does today. This is the authority on the product: when the code and this spec disagree, one of them is wrong. This file is the summary and the index; the detail lives in one file per product area in `docs/specs/`. Each change updates this file and the area files it touches to describe the product as it stands after the change. Stack in `docs/TECH_STACK.md`, look in `docs/BRAND.md`.

## Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## Product

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it is a complete sales CRM for a small team, shared on the web. Everyone signs in and works on the same organizations, contacts and deals, and each record shows who added it. Accountable runs as one web service on Render, with its data and sign-in on Supabase. It does the everyday CRM essentials well and should feel sharp, modern and professional.

It has five sections:

- **Dashboard**, the landing page: how sales are going at a glance.
- **Organizations**: the companies we do business with.
- **Contacts**: the people we deal with. A lead is a contact with the lead status, so there's no separate list of leads.
- **Deals**: the potential sales.
- **Pipeline**: the deals as cards on a board, one column per stage.

A search box in the top bar finds any organization, contact or deal by name. A menu under your initials holds the theme, Light, Dark or System (the default, which follows the device), and signing out.

## Areas

Decisions are choices the product makes where the obvious reading leaves a gap. The requirements follow them. Decisions and requirements keep one numbering across all the area files, so "decision 8" or "R16" means the same thing everywhere.

| File | Covers | Decisions | Requirements |
|---|---|---|---|
| `docs/specs/platform.md` | Running the app, the settings, the database and migrations, the API, the backend and frontend structure, hosting on Render, sample data | 2, 3, 14, 18, 19 | R1–R8, R33, R37–R39 |
| `docs/specs/accounts.md` | Signing in and out, test sign-in, how people are shown, the user menu, who added and last changed each record | 20–24 | R40–R45 |
| `docs/specs/search.md` | The top-bar search | 25 | R46–R47 |
| `docs/specs/records.md` | The four records and their fields, and the business rules on them: probability, late, stage changes, Won, close dates, deletion, follow-ups | 4, 6, 8 | R9–R15 |
| `docs/specs/tables.md` | The Organizations, Contacts and Deals lists | 15 | R16–R20 |
| `docs/specs/record-pages.md` | The organization, contact and deal pages, timelines, logging activities | 7 | R21–R25 |
| `docs/specs/pipeline.md` | The board of deals | 12 | R26–R30 |
| `docs/specs/dashboard.md` | The dashboard's figures, charts and lists | 5, 9 | R31–R32 |
| `docs/specs/appearance.md` | Layout, top bar, the theme (Light, Dark, System), tokens, type, buttons, badges, dialogs, copy | 1, 10, 11, 13, 16, 17 | R34–R36 |
| `docs/specs/testing.md` | The backend, frontend and end-to-end tests, and the check by hand | | |

## Out of scope

Not in Accountable today: roles and permissions (everyone can do everything); a sign-up page, password reset, signing in with Google or magic links; a full history of who did what, beyond who added and last changed each record; live updates while a page is open; moving the data in an old local SQLite file to Supabase; a phone layout; AI features; email, calendar or phone integrations; currencies other than US dollars; reports beyond the dashboard; tags or custom fields; changing the pipeline stages; importing or exporting data.
