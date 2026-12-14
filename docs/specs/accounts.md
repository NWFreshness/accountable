# Spec: Accounts

Signing in and out, the people on the team, the user menu, and who added and last changed each record. Part of `docs/spec.md`.

## Decisions

20\. **Test sign-in.** The end-to-end tests and ui-check sign in without anyone's real password and without Supabase. When the backend starts with `ACCOUNTABLE_TEST_SIGN_IN=1`, `GET /api/config` tells the browser to sign in through the backend's own `POST /api/test-sign-in` instead of Supabase. It accepts two test people with the password `test-password`: Ana Ruiz (`ana@example.test`, with a display name) and `ben@example.test` (without one, so the email fallback is tested). It issues tokens that the backend checks with a key it makes when it starts. The backend refuses to start with test sign-in on unless `DATABASE_URL` is a SQLite file, so test sign-in can never stand in front of the team's data. `render.yaml` never sets it, and without it `POST /api/test-sign-in` answers 404.

21\. **Sign-in through Supabase Auth.** Email and password only. People are added, renamed and removed in Supabase's dashboard. Accountable has no sign-up page, password reset, Google sign-in or magic links. The browser holds only the publishable key. The backend checks the access token on every request: its signature against Supabase Auth's published keys, its expiry, and that it comes from this Supabase project. It takes the person from the token, never from anything else in the request. Supabase lets anyone sign up unless the project turns that off, so a valid token is not enough: the token's email must also be on the `ALLOWED_EMAILS` list (any case), or the request gets 401. Adding a person means adding them in Supabase's dashboard and their email to `ALLOWED_EMAILS`. Test sign-in tokens skip that list, since they name only the two test people.

22\. **How a person is shown.** By the display name set in Supabase's dashboard, or by their email when there is none. Initials come from the same: the first letters of the name's first and last words ("Ana Ruiz" gives AR), or the one letter of a one-word name. For an email, the part before the `@` is split at `.`, `_`, `-` and `+` the same way (`ben.ode@…` gives BO, `ben@…` gives B). Records from the sample data show "Sample data" as who added and last changed them. The backend keeps a `users` row for each person it has seen, with the name and email from their latest token, so everyone's names show to everyone.

23\. **Everyone can do everything.** There are no roles or permissions. Every signed-in person sees, adds, changes and deletes every record.

24\. **Who added and who last changed.** Each organization, contact, deal and activity records the person who added it and the person who last changed it, set by the backend from the token. A change is any save that alters the record: an edit, a deal's move (only the deal moved; the deals renumbered around it keep theirs) or ticking a follow-up done. A change the server makes as a side effect counts as made by the person whose request caused it: they add the stage-change entry (R11), and they last changed a contact made a customer (R12).

## Requirements

### Signing in

- R40. Signed out, every path shows the sign-in screen, at the address asked for. Signing in opens the page that was asked for. The screen has Email and Password fields and a "Sign in" button, and checks both fields are filled before sending. While it waits the button reads "Signing in…" and is disabled. A wrong email or password shows "Email or password is incorrect." When Supabase can't be reached it shows "Can't reach the sign-in service. Check your connection and try again."
- R41. Every API route except `GET /api/health` and `GET /api/config` answers 401 with "Sign in required" when the token is missing, malformed, expired, wrongly signed or from another Supabase project. When the API answers 401 to a signed-in browser, because the session has ended, the app shows the sign-in screen, and signing in again returns to the same page.
- R42. A session lasts across reloads and new tabs until the person signs out. The browser renews the token before it expires.

### The user menu

- R43. On the right of the top bar, a round button with the signed-in person's initials opens the user menu. Its accessible label is "Account menu". The menu shows the person's name and, under it, their email (only once when they have no name). Below come "Theme" with three choices, Light, Dark and System, the current one ticked (R34), and then "Sign out". The menu works from the keyboard: Tab to the button, Enter or Space to open, arrows to move, Enter to choose, Esc to close. Signing out ends the session, clears every piece of data the app has kept in memory so the next person sees nothing of the last one's, and shows the sign-in screen.

### Who added and who changed

- R44. Each record page shows who added the record and who last changed it, under its title: "Added by Ana Ruiz · Last changed by Ben Ode". Each timeline entry shows who added it (R24), and so does each line of the dashboard's recent activity (R31). Tables and pipeline cards do not.
- R45. With test sign-in on (decision 20), the sign-in screen looks and behaves as it does with Supabase, and the rest of the app cannot tell the difference.

## Design

**Sign-in screen.** No top bar. The `--bg` page with one `--panel` panel centred on it, 400 px wide, 32 px padding, 16 px radius, `--shadow`. Inside, top to bottom: the wordmark "Accountable" as in the top bar, the title "Sign in" (26 px, semibold), the Email and Password fields with their labels above, as in the dialogs, and a full-width primary "Sign in" button. A sign-in error shows under the button as a form error.

**User menu button.** A 36 px circle in `--tint` with the initials in `--ink`, 13 px semibold Instrument Sans. On hover the fill is `--field-line`; on keyboard focus a 2 px Cerulean ring.

**User menu.** A Radix dropdown menu, 240 px wide, opening below the button and aligned to its right edge: `--panel`, 14 px radius, `--shadow-lift`. The name in 14 px semibold `--ink`, the email under it in 13 px `--muted`. A 12 px uppercase "Theme" label, then the three choices as radio items with lucide icons Sun, Moon and Monitor, the current one with a Check in `--green-text`. A `--line` separator, then "Sign out" with the LogOut icon. Items are 36 px high, with a `--tint` fill on hover and keyboard focus.

**Added by.** 13 px `--muted` text. On record pages it sits under the title; in timelines and recent activity the name follows the time, after a "·".
