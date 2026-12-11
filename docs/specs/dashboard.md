# Spec: Dashboard

The landing page: how sales are going at a glance. Part of `docs/spec.md`.

## Decisions

5\. **Cumulative funnel.** A deal counts towards its current stage and every stage before it, so a Negotiation deal counts in New, Qualified, Proposal and Negotiation. Every Won deal ever counts in every stage, not only the last 12 months. Lost deals are left out. Each bar is no larger than the one before.

9\. **"Coming up" follow-ups.** The dashboard lists every overdue follow-up, plus those due today or in the next 7 days.

## Requirements

### Dashboard

- R31. Figures, all computed by the backend from the whole team's current data, not only the signed-in person's:
  - Open pipeline: total value and count of open deals.
  - Expected revenue: sum of value × probability of open deals.
  - Revenue won and deals won over the last 12 months (current month and the 11 before, by close date), and the best month.
  - Revenue won by month, 12 points: line chart.
  - Deals won by month, 12 bars: bar chart.
  - Funnel: cumulative value per stage New to Won (decision 5). Its caption says Won counts every deal ever won.
  - Open pipeline by stage: open value per open stage, with the expected revenue part shaded.
  - Recent activity: the 10 latest timeline entries of any kind, with who added each (R44) and a link to their contact or deal.
  - Follow-ups: overdue ones first (oldest first, in Raspberry), then those due in the next 7 days. Each has a done checkbox; ticking it removes it from the list.
- R32. The dashboard reloads its data each time it is opened, so it reflects a deal just won or a follow-up just added.

## Design

**Dashboard.** As `docs/mockups/d-combined-dashboard.html`. Two columns, the right one 400 px, 24 px gaps:

1. Left, the main panel: Revenue won over the last 12 months as a large mono figure, beside Deals won and Expected revenue, and an Instrument Serif line naming the best month. Below, the revenue won line chart (Sea Green line with a soft fill fading to transparent, the one gradient on the page, each point labelled, the axis starting at $0 with round steps), and under it the deals won bar chart in Marigold sharing the same month axis, with the line's points over the bars.
2. Right, "Open pipeline": one track per open stage, its value in the stage color with the expected revenue part shaded (darker in light mode, lighter in dark mode, matching its key swatch), and the open total.
3. Right, "Sales funnel": vertical steps from New to Won in stage colors, each labelled with its value.
4. Below, two panels side by side: "Follow-ups" (overdue first with how many days late in Raspberry, then upcoming; each row has a done checkbox and links to its contact or deal) and "Recent activity" (grey type icon, description, record link, relative time, who added it).

Charts use Recharts with the theme tokens, no chart borders, light gridlines in `--line`, and Instrument Sans for axis labels. Axis labels are `--axis`, line labels `--ink`, bar labels `--on-brand`, point centres `--panel`, and the tooltip a `--panel` box with a `--field-line` border, so charts follow the mode.
