# Spec: Pipeline

The board of deals, one column per stage, with drag and drop and totals. Part of `docs/spec.md`.

## Decisions

12\. **Won and Lost columns grow forever.** The board shows every deal ever closed. Fine at a small team's data size.

## Requirements

### Pipeline

- R26. One column per stage, in order New, Qualified, Proposal, Negotiation, Won, Lost. Each card shows the deal's name, organization, value, probability and close date. Late cards carry a Raspberry "Late" tag.
- R27. Dragging a card to another column changes the deal's stage (with R9, R11, R12, R13). Dragging within a column changes its place. A card can be dropped anywhere in a column, including the empty space at its bottom, and stays exactly where it was dropped, after a refresh too.
- R28. The board header shows total value and expected revenue (value × probability) of open deals (not Won or Lost). Each column header shows its deal count, total value and expected revenue. All figures update the moment a card is dropped, before the server replies. If the server refuses a move, the card goes back at once, even during another drag, and an error message shows. A second drag made while the first move is saving is kept; the board returns to the server's layout only when no drag or move is in progress.
- R29. Each column has an "Add deal" button that opens the deal form with that stage set. The new deal goes to the bottom of the column.
- R30. Clicking a card opens the deal's page. The board works with the keyboard as well as the mouse: while a card is held, left and right arrows move it to the next column, up and down move it within the column.

## Design

**Pipeline.** As `docs/mockups/d-combined-pipeline.html`. A summary strip: Open pipeline, Expected revenue (Sea Green text variant), and a bar showing each open stage's share of open value. Six columns at least 200 px wide, scrolling sideways if the window is narrow. Each column header is a filled block in its stage color (Negotiation `--cerulean-deep` with white text, Won `--won` with `--on-won` text, Lost `--tint`), with stage name, deal count, total value and expected revenue. Cards: `--panel`, 14 px radius, shadow; name semibold, organization muted, value in mono, probability as a figure and a thin meter in the stage color, close date. Late cards have a pale Raspberry background (`--late-bg`), the Raspberry "Late" pill and the close date in Raspberry text. While dragging, the card lifts and a placeholder shows where it will land. Each column ends with a dashed "Add deal" button.
