# Spec: Tables

The Organizations, Contacts and Deals lists: search, sort, add, edit, delete, columns and empty states. Part of `docs/spec.md`.

## Decisions

15\. **Two kinds of search.** The top-bar search finds organizations, contacts and deals by name, on the server, across the whole app (R46). Each table also has its own search box, which filters the rows already shown by any cell (R16).

## Requirements

### Tables (Organizations, Contacts, Deals)

- R16. Each table has a search box that filters rows as you type, matching both the text each cell shows (such as `$48,000`, `75%` or `Late`) and the stored value.
- R17. Clicking a column heading sorts by it; clicking again reverses. The current sort shows an arrow.
- R18. Each table has an "Add" button that opens a form in a dialog. Each row has Edit and Delete actions. Clicking a row opens the record's page; the first cell of each row is also a button that opens it from the keyboard.
- R19. Columns:
  - Organizations: Name, Industry, Website, Contacts (count), Open deals (count), Open value.
  - Contacts: Name, Status, Organization, Job title, Email, Phone. Status filter: All, Lead, Qualified, Customer, with counts.
  - Deals: Name, Organization, Main contact, Stage, Value, Probability, Close date. Late deals show a Raspberry "Late" tag and their close date in Raspberry.
- R20. An empty table, or a search with no matches, says so and offers to add a record or clear the search.

## Design

**Tables.** One `--panel` per table, no outer border, row dividers in `--line`, 44 px rows, hover tint `--tint`. Row actions (Edit, Delete) appear as icon buttons on row hover and on keyboard focus. Money and numbers right-aligned in mono.
