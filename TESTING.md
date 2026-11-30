# Stokvelsaka — Test Script & Checklist

A manual QA pass covering the whole app: onboarding, RBAC, the contribution/penalty engine,
extensions, events & meetings, documents, analytics, theming and the public pages. Tick each box
as you go. Most items run in the deployed app; a few need the Supabase dashboard.

> Tip: test access control through the **UI with real member/admin logins**. The Supabase SQL
> editor runs as a privileged role and **bypasses RLS** — useful for spot-checks, not for proving
> access rules.

---

## 0. Prerequisites

- [ ] Migrations **0001–0010** have run (Database → tables include `clubs`, `members`, `club_goals`,
      `club_contributions`, `club_penalties`, `club_deductions`, `club_events`, `club_operations`,
      `club_documents`, `club_extension_requests`).
- [ ] `member_roles` has 2 rows (`member`, `admin`); `club_event_types` has its default rows.
- [ ] New columns exist: `club_goals.increment_mode/interest_method`;
      `club_operations.meeting_time/duration_minutes/apologies/apology_times`;
      `club_events.apologies/apology_times`.
- [ ] Storage buckets `pops` and `club-docs` exist (Storage).
- [ ] `.env` / Vercel has `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY`.
- [ ] Supabase → Auth → URL config has your app URL in Site URL + Redirect URLs.
- [ ] Email confirmation: off for fast testing, or custom SMTP configured for invite links.

## 1. Smoke test (build & boot)

- [ ] `npm install` then `npm run dev` starts with no console errors.
- [ ] `npm run build` completes (this is what Vercel runs).
- [ ] Landing `/` loads with Our Story, GitHub link and calls to action; `/open-source` loads; `/pricing` redirects to `/open-source`.

## 2. Public pages & theme

- [ ] Landing hero shows "Run your stokvel like it runs itself" and the **rotating tagline**
      ("Keep it organised / accountable / …") cycles with a redrawn underline.
- [ ] Landing nav shows **GitHub** and **Sign in** (plus **Open source** on wide screens); hero CTAs are **View on GitHub** and **Deploy your own**.
- [ ] `/open-source` shows Self-hosted (available), Managed hosting (future, not available), Professional support; no R299/R599 or plan tiers anywhere.
- [ ] **Theme:** default is **Light**. The icon toggle on public pages flips light/dark.
- [ ] In the app, the sidebar **Light / Dark / System** control switches the whole UI and persists across refresh.

## 3. Auth & the login journey

- [ ] `/signup` — create an account. With confirmation on you get a "check your email" screen; off, you land on `/setup`.
- [ ] **Setup wizard** — name + currency, then optional vision/mission; "Create stokvel" → `/app`.
- [ ] You are the **admin** of the new club (sidebar "Admin" badge + full nav).
- [ ] Sign out → `/login` → sign back in → lands on the dashboard with **no setup-screen flash**.
- [ ] Visiting `/` or `/login` while signed in redirects to `/app`.

## 4. Multi-club chooser

- [ ] Belong to a second club (accept another invite, or create one with a different user then add yourself).
- [ ] After login, a **Choose a stokvel** screen appears (only for >1 club); pick one → `/app`.
- [ ] Single-club users **never** see the chooser.
- [ ] Switch clubs from the sidebar dropdown → all data (members, contributions, events) switches.

## 5. RBAC & view-as-member

- [ ] As admin, add a member with an **email** (Members → Add member).
- [ ] In incognito, sign up / sign in with **that same email** → you join as a **member** (not admin).
- [ ] As that member, the nav is limited (Overview, My contributions, Analytics, Events, Meetings, Documents) with a "Member" badge.
- [ ] As that member, manually visit `/app/members`, `/app/goals`, `/app/settings` → redirected back to `/app`.
- [ ] As admin, use the **Admin ⇄ Member** sidebar switch → nav and access drop to member view; switch back restores admin.
- [ ] **Tenant isolation:** a second club's data is invisible to the first.

## 6. Members, invites & beneficiaries

- [ ] Members table **paginates** (add enough members to exceed one page) and search filters it.
- [ ] Add / edit / delete a member; change society role and access role.
- [ ] On **Add member** with the "Email a verification link" box ticked, saving sends a Supabase
      magic/verification link to that address (check inbox / Supabase Auth logs). The admin stays signed in.
- [ ] Open a member's **Beneficiaries** → add one (relationship suggestions appear) → persists → delete.
- [ ] As a member, **My profile** → edit own name/phone (saves) and add own beneficiary.
- [ ] **Profile completeness badge:** with missing personal details or no beneficiaries, the sidebar
      "My profile" item shows an **Incomplete** badge; it clears once details + a beneficiary exist.

## 7. Goals & the increment engine

- [ ] Create a **monthly** goal: amount R200, due day 1, penalty flat R50, grace 5 days, start a few months back.
- [ ] Form is ordered: Contribution (incl. start & end date on one row) → Increment → Penalties → Proof & status.
- [ ] **Increment = Fixed:** set R50 every 1 year → Generate dues → older periods are R200, later periods step up by R50/yr.
- [ ] **Increment = Percent + Simple:** e.g. 10% every 1 year → later periods grow linearly (200 → 220 → 240).
- [ ] **Increment = Percent + Compound:** 10% every 1 year → later periods compound (200 → 220 → 242).
- [ ] Create a **weekly** and a **yearly** goal — due-day / due-month fields switch correctly.
- [ ] "Generate dues" reports how many rows were created; re-running creates no duplicates.

## 8. Contributions (admin)

- [ ] `/app/contributions` lists one row per member per period; table paginates; filter by goal and status.
- [ ] **Record full payment** on a past-due row → **paid**; **partial** → partial with balance; future-dated → **advance**.
- [ ] **Waive** a contribution → **waived**, not counted outstanding.
- [ ] **Upload POP** on an unpaid row → file icon → opens via signed URL.
- [ ] **Apply penalties** creates penalties for overdue, unpaid rows (one each) and flags them **late**.

## 9. Member payments, proof & extensions

- [ ] As a member in **My contributions** (paginated): **Record payment** (amount, date, method, reference) → updates the row, noted as member-declared.
- [ ] **Upload POP**, then **replace** it (pencil action) when the goal's proof mode is not API.
- [ ] **Request extension:** choose a new date + reason → an `ext: pending` badge appears.
- [ ] As admin on **Contributions**, the **Extension requests** panel lists it → **Approve** → badge turns approved.
- [ ] Run **Apply penalties** before the extended date → the extended row is **not** penalised; after the date passes → it is.

## 10. Penalties

- [ ] `/app/penalties` lists auto + manual penalties; add a **manual** penalty.
- [ ] **Mark paid** updates the outstanding total.
- [ ] **Waive** opens a modal that **requires a reason**; the reason is stored and shown under the penalty.

## 11. Deductions

- [ ] Summary cards show **Collected / Total deductions / Available in club**.
- [ ] Add a deduction within the available balance → appears in the (paginated) table; total updates.
- [ ] Try to add/edit a deduction **exceeding** available funds → blocked with a clear message; Save disabled.
- [ ] **Edit** an existing deduction (editing frees up its own amount in the cap calc); delete one.

## 12. Events (calendar, table, apologies)

- [ ] **Calendar view:** events appear on their dates; clicking a day (admin) opens a pre-filled new event; clicking an event opens it.
- [ ] **Upcoming panel:** lists future events; **Send apologies** toggles your apology and the count updates.
- [ ] **List view** toggle shows a **table** (not big cards) with type, date, location, beneficiary, status; admin edit/delete.
- [ ] Create an event (type, beneficiary, what-went-well/lessons); no pledged/disbursed fields exist.

## 13. Meetings (operations)

- [ ] Create a meeting: title, date, **start time**, **duration defaults to 1 hour**, **location dropdown defaults to Virtual**.
- [ ] Capture **attendance** and **apologies** (two distinct pickers); save.
- [ ] **Attendance heatmap** renders **one row per year**; the legend sits in the card header.
- [ ] Meeting **date badges** appear; clicking one loads that meeting's detail in the card below (no long list).
- [ ] In the detail, **apologies show a name + timestamp** (for member-sent apologies).
- [ ] As a member, **Send apologies** on a meeting works (and shows your timestamp); withdraw works.
- [ ] The AI **Structure & summarize** control is **greyed out / Coming soon** (disabled).

## 14. Documents

- [ ] As admin, **Add document** (type Constitution): attach a **link** or **upload a file**; it appears in the table.
- [ ] If migration `0007` migrated an existing club constitution, a "Constitution" document row already exists.
- [ ] Open a document (link opens; uploaded file opens via signed URL); edit and delete work.
- [ ] As a **member**, Documents is **read-only** but the constitution and other docs are visible and openable.

## 15. Analytics (Alpha)

- [ ] Sidebar shows an **Alpha** badge next to Analytics; the page header also shows **Alpha**.
- [ ] With ≥2 months of data, switching model tabs renders charts + KPIs without errors:
  - [ ] **Trend** (SMA/WMA/exp. smoothing) — accuracy & growth KPIs.
  - [ ] **Time-series** (Holt) — forecast line + projected reserve.
  - [ ] **Behaviour** — default probability / late / on-time / Markov transition.
  - [ ] **Risk** — Monte Carlo fan (P10/P50/P90), probability of shortfall.
  - [ ] **Process control** — control chart with UCL/CL/LCL and anomalies.
  - [ ] **Regression** — R², RMSE, slope, next-month estimate.
  - [ ] **Volatility** — z-score bars, outliers, volatility index.
  - [ ] **Decomposition** — trend / seasonal / residual.
  - [ ] **Baseline** — naive vs model with model lift.
- [ ] With <2 months of data, the page shows a friendly "not enough data" empty state (no crash).

## 16. Settings & about

- [ ] Edit club profile (vision/mission/constitution); Save persists after refresh.
- [ ] **Bank** field is an editable dropdown covering major SA banks (type-ahead works).
- [ ] **SMS reminders** toggle is **disabled with a "Coming soon"** tag; Email/Penalty toggles work.
- [ ] Settings shows an "About this software" card (no plan or price); Dashboard shows no plan label or monthly price.

## 17. Dashboard

- [ ] KPIs (Collected, Outstanding, Collection rate, Active members) render.
- [ ] **Club growth forecast** chart renders (expected vs collected bars; actual vs projected balance lines).
- [ ] **AI forecast** panel is **greyed out / Coming soon** (button disabled); deterministic chart still works.

## 18. Regression / edge cases

- [ ] Hard-refresh on a deep link (`/app/contributions`, `/app/analytics`, `/open-source`) loads correctly (SPA rewrite).
- [ ] Mobile width: sidebar collapses to a hamburger; calendars and tables scroll; forms are usable.
- [ ] Dark mode looks correct on every page (no unreadable text, charts legible).
- [ ] No unintended secrets in the bundle (the anon key is expected; the AI key must not ship once AI is re-enabled server-side).

---

## Quick SQL spot-checks (Supabase SQL editor)

```sql
-- legacy view, unused by the UI (should still exist until dropped by a future migration)
select * from public.club_billing;

-- per-contribution computed status (overdue/paid/partial)
select member_id, period_label, amount_due, amount_paid, computed_status, days_overdue
from public.v_contribution_status order by due_date desc limit 20;

-- money snapshot per club
select * from public.v_club_financials;

-- approved extensions that should suppress penalties
select contribution_id, requested_due_date, status from public.club_extension_requests where status='approved';

-- apology timestamps captured on a meeting
select title, apologies, apology_times from public.club_operations order by created_at desc limit 5;
```

> Reminder: the SQL editor bypasses RLS. Prove access control through the UI with real logins.
