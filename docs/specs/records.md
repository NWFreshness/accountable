# Spec: Records

The four records (organization, contact, deal, activity), their fields and the business rules on them: probability, late, stage changes, Won, close dates, deletion and follow-ups. Part of `docs/spec.md`.

## Decisions

4\. **Closed deals have a past close date.** Revenue won is grouped by close date, so a Won deal dated next month would vanish from the charts. A Won or Lost deal's empty or future close date becomes today: when it moves to Won or Lost, when it is created at Won or Lost, and when it is edited while Won or Lost. A past close date is kept.

6\. **Stage-change entries.** They are timeline entries of type `stage_change`, created by the server only, shown but not editable or deletable, and deleted with their deal.

8\. **Probability on a stage change.** The server sets the new stage's usual probability on every stage change, unless the same request also sends a probability different from the deal's current one. In that case the sent value is kept.

## Requirements

### Records

| Record | Fields | Required |
|---|---|---|
| Organization | name, website, industry, notes | name |
| Contact | name, email, phone, job title, organization, status (`lead`, `qualified`, `customer`) | name, status (default `lead`) |
| Deal | name, organization, main contact, stage (New, Qualified, Proposal, Negotiation, Won, Lost), value (USD, whole dollars, ≥ 0), probability (0–100), expected or actual close date, position in column | name, stage (default New), value |
| Activity | type (`note`, `call`, `email`), contact or deal (exactly one), description, happened at (date and time, default now), follow-up date, done | type, contact or deal, description, happened at |

Each record also stores who added it and who last changed it (decision 24). The backend sets both; a request never sends them.

An organization has many contacts and many deals. Every field not marked required can be left empty and saved, including a contact's organization and a deal's organization, main contact and close date.

- R9. Usual probability per stage: New 10, Qualified 25, Proposal 50, Negotiation 75, Won 100, Lost 0. A new deal takes its stage's probability unless one is given. On a stage change the deal takes the new stage's probability (decision 8). A probability set by hand stays until the next stage change.
- R10. A deal is **late** when its stage is not Won or Lost and its close date is before today.
- R11. When a deal's stage changes, by drag or by the edit form, the server adds a `stage_change` timeline entry such as "Moved from Proposal to Negotiation", timed now and added by the person who changed the stage. It shows in the deal's timeline and in the dashboard's recent activity.
- R12. A deal's main contact becomes a `customer` when the deal moves to Won, is created at Won, or is given a new main contact while Won. Editing a Won deal without changing its contact leaves the status alone. Statuses never go down by themselves; moving the deal out of Won changes nothing.
- R13. A Won or Lost deal's empty or future close date becomes today (decision 4).
- R14. Deletion asks first, in a dialog that names the record and says what happens to linked records, with counts:
  - Organization: "Its 3 contacts and 2 deals will be kept, with no organization."
  - Contact: "Their 5 activities will be deleted. 2 deals will be kept, with no main contact."
  - Deal: "Its 4 activities will be deleted."
- R15. A follow-up is an activity with a follow-up date and done = false. It shows on the dashboard as a task until it's marked done. It is **overdue** when the date is before today.
