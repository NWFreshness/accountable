# Spec: Search

The search box in the top bar, which finds any organization, contact or deal by name. Part of `docs/spec.md`.

## Decisions

25\. **Search by name, the same on both databases.** The top-bar search matches part of a record's name anywhere in it, ignoring case for every letter, accented ones included (`é` finds `É`). It runs on the server and gives the same results on SQLite and Postgres. `%` and `_` in what is typed match themselves, not any text.

## Requirements

- R46. A search box in the top bar, on every page. As you type, after a 200 ms pause, a dropdown under it lists the organizations, contacts and deals whose name contains the text, ignoring spaces at either end (decision 25). They are grouped under "Organizations", "Contacts" and "Deals", in that order, with up to 5 records each, sorted by name; a group with no match is left out. A contact shows its organization beside its name; a deal shows its organization and its stage badge. With nothing typed there is no dropdown. With no match it says "No organizations, contacts or deals match 'acme'." If the search fails it says "Search isn't working right now. Try again." While a new search is on its way the last results stay.
- R47. Clicking a result opens its page, clears the box and closes the dropdown. Down and Up move through the results across the groups, Enter opens the highlighted result, or the first when none is, and Esc or a click outside closes the dropdown. The box and dropdown follow the combobox pattern, so a screen reader announces the results.

## Design

**Search box.** In the top bar between the section tabs and Add deal: 240 px wide, 36 px high, `--panel` with a `--field-line` outline and 8 px radius like other inputs, Cerulean on focus. A lucide Search icon in `--muted` inside on the left, and the placeholder "Search".

**Dropdown.** Under the box, aligned to its left edge, 400 px wide: `--panel`, 14 px radius, `--shadow-lift`, 6 px padding. Each group starts with a 12 px uppercase `--muted` label with 0.04 em tracking. Each result is a 40 px row: the section's lucide icon (Building2, Users, DollarSign) in `--muted`, the name in 14 px `--ink`, and the organization in 13 px `--muted`, with a deal's stage badge on the right. The highlighted row has a `--tint` fill. The no-match and error messages are 13 px `--muted`, in a 40 px row.

**API.** `GET /api/search?q=acme` answers `{organizations: [{id, name}], contacts: [{id, name, organization}], deals: [{id, name, organization, stage}]}`, each list at most 5 long and sorted by name. An empty `q` gives three empty lists.
