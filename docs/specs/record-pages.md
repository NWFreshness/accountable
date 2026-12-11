# Spec: Record pages

The organization, contact and deal pages, their timelines and the "Log activity" form. Part of `docs/spec.md`.

## Decisions

7\. **A deal's activities on its contact's timeline** are worked out when the timeline is read, not copied. If a deal's main contact changes, the deal's whole history moves to the new contact's timeline. Deleting a contact does not delete activities logged on a deal.

## Requirements

### Record pages

- R21. Organization page: its fields, who added and last changed it (R44), its contacts table, its deals table. Edit and delete from the page header.
- R22. Contact page: its fields, who added and last changed them (R44), its organization (linked), the deals where they are the main contact, and their timeline.
- R23. Deal page: its fields (stage, value, probability, expected revenue, close date, late tag), who added and last changed it (R44), its organization and main contact (linked), and its timeline.
- R24. A timeline lists entries newest first: the record's activities, and on a contact page also the activities and stage changes of deals where they are the main contact, each marked with the deal's name. Each entry shows type icon, description, when it happened, who added it ("Sample data" for sample entries), and any follow-up date with a done checkbox.
- R25. Contact and deal pages have a "Log activity" form: type, description, happened at (default now), optional follow-up date. Activities on the timeline can be edited and deleted (with confirmation). Stage-change entries cannot.
