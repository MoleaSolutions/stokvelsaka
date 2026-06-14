# Stokvelsaka — Testing Checklist

A manual test pass covering the login journey, RBAC, the contribution/penalty
engine, and the AI forecast. Tick each box as you go. Most items can be done in
the deployed app; a few need the Supabase dashboard.

## 0. Prerequisites

- [ ] All 6 SQL migrations have run (Supabase → Database → tables show `clubs`, `members`, … `club_operations`).
- [ ] `member_roles` has 2 rows (`member`, `admin`); `club_event_types` has 9 default rows.
- [ ] `.env` (local) or Vercel env has `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY`.
- [ ] (Optional, for AI) `VITE_AI_PROVIDER=deepseek` + `VITE_DEEPSEEK_API_KEY`.
- [ ] Supabase → Auth → URL config has your app URL in Site URL + Redirect URLs.
- [ ] Decide email confirmation: off for fast testing, or SMTP configured.

## 1. Smoke test (build & boot)

- [ ] `npm install` then `npm run dev` starts with no console errors.
- [ ] `npm run build` completes (this is what Vercel runs).
- [ ] Landing page loads at `/` with pricing (Free / R299 / R599).

## 2. Auth & the login journey

- [ ] `/signup` — create account. If confirmation is on, you get the "check your email" screen; if off, you land on `/setup`.
- [ ] **Setup wizard** — step 1 club name + currency, step 2 vision/mission (optional), "Create stokvel" lands on `/app`.
- [ ] After setup you are the **admin** of the new club (sidebar shows "Admin" badge + full nav).
- [ ] Sign out → `/login` → sign back in → lands on the dashboard (no setup re-prompt).
- [ ] Visiting `/` or `/login` while signed in redirects to `/app`.
- [ ] A brand-new user with no club is sent to `/setup` (not the dashboard).

## 3. RBAC (the important one)

- [ ] As admin, add a member with an **email** and status **"invited"** (Members → Add member).
- [ ] In a different browser/incognito, sign up with **that same email** → after login you join the club automatically as a **member** (not admin).
- [ ] As that member: sidebar shows the limited nav (Overview, My contributions, Events, Meetings) and a "Member" badge.
- [ ] As that member, manually visit `/app/members`, `/app/goals`, `/app/settings` → you're redirected back to `/app` (admin-only).
- [ ] **Tenant isolation:** create a *second* club with a *third* user. Confirm neither club's data (members, contributions, events) is visible to the other.

## 4. Members & beneficiaries

- [ ] Add, edit, and delete a member; change a member's society role (Chairperson/Treasurer/…) and access role (member/admin).
- [ ] Search filters the member list.
- [ ] Open a member's **Beneficiaries** → add one with relationship/phone → it persists → delete it.
- [ ] As a member, go to **My profile** → edit your own name/phone (saves) and add your own beneficiary.

## 5. Goals (the engine input)

- [ ] Create a **monthly** goal: amount e.g. R200, due day 1, penalty type "flat" R50, grace 5 days, start date a few months in the past.
- [ ] Edit the goal; create a **weekly** and a **yearly** goal to confirm the due-day / due-month fields switch correctly.
- [ ] On a goal card, click **Generate dues** → toast reports how many were created.

## 6. Contributions (record, advance, partial, POP)

- [ ] After Generate dues, `/app/contributions` lists one row per member per period.
- [ ] **Record a full payment** on a past-due row → status flips to **paid**, paid amount updates.
- [ ] **Partial payment** (less than due) → status shows **partial**, balance remains.
- [ ] **Advance:** record payment on a row whose due date is in the **future** → it's flagged **advance**.
- [ ] Filter by goal and by status (pending / partial / paid / overdue / waived).
- [ ] **Waive** a contribution → status **waived**, no longer counted as outstanding.
- [ ] **Upload POP**: on an unpaid row, upload a PDF/image → a file icon appears → click it → the proof opens (signed URL).
- [ ] As a **member**, in **My contributions**, upload your own POP on one of your rows (should succeed via the self-update policy).

## 7. Penalties

- [ ] With at least one contribution past `due_date + grace` and unpaid, click **Apply penalties** (Dashboard or Contributions) → a penalty is created and that contribution shows **late**.
- [ ] Re-run Apply penalties → no duplicates created (one penalty per contribution).
- [ ] `/app/penalties` lists it; **mark paid** and **waive** both work and update the outstanding total.
- [ ] Add a **manual** penalty for a member.

## 8. Deductions

- [ ] Add a deduction (e.g. Bank charges R30, or a Payout) → appears in the list, total updates.
- [ ] Delete a deduction.

## 9. Events

- [ ] Create an event of type Funeral/Wedding/etc., set a beneficiary member, pledged/disbursed amounts.
- [ ] Fill **What went well** and **Lessons learned** → they render on the card.
- [ ] As a **member**, Events is **read-only** (no add/edit/delete buttons).

## 10. Meetings (operations) + AI summary

- [ ] Create a meeting: agenda, tick attendance for several members, paste minutes.
- [ ] (If AI key set) Click **Summarize with AI** → an AI summary populates; save and confirm it shows on the card.
- [ ] As a **member**, Meetings is read-only.

## 11. Settings, pricing & billing

- [ ] Edit club profile (vision/mission/constitution), bank account fields, and notification toggles → Save → values persist after refresh.
- [ ] **Pricing auto-tier:** with ≤19 active members the plan shows **Free (R0)**. Add members to exceed 19 → tier becomes **Standard (R299)**; exceed 40 → **Pro (R599)**. (The Settings billing card and Dashboard KPI reflect this.)

## 12. AI forecast (Dashboard)

- [ ] The **Club growth forecast** chart renders: bars for expected vs collected, solid line = actual balance, dashed line = projected.
- [ ] "Current balance", "Projected (6 mo)", "Projected growth %" tiles show numbers.
- [ ] Click **Predict the future**:
  - [ ] With an AI key → returns outlook, risks, recommendations, confidence badge.
  - [ ] Without a key → shows the "set VITE_DEEPSEEK_API_KEY" hint, and the deterministic chart still works.
- [ ] Forecast behaves sensibly with **sparse/zero data** (new club, no payments) — no crash, just a low-confidence/empty outlook.

## 13. Regression / edge cases

- [ ] Hard-refresh on a deep link like `/app/contributions` loads correctly (Vercel SPA rewrite working).
- [ ] Switching clubs (if you belong to more than one) via the sidebar switches all data.
- [ ] No secrets in the browser bundle you didn't intend (remember: any `VITE_` var ships to the client — the DeepSeek key is visible; move it server-side before public launch).
- [ ] Mobile width: sidebar collapses to a hamburger menu and nav works.

---

### Quick SQL spot-checks (Supabase SQL editor)

```sql
-- billing tier is computed from active members
select * from public.club_billing;

-- per-contribution computed status (overdue/paid/partial)
select member_id, period_label, amount_due, amount_paid, computed_status, days_overdue
from public.v_contribution_status order by due_date desc limit 20;

-- money snapshot per club
select * from public.v_club_financials;
```

> Note: querying in the SQL editor runs as a privileged role and **bypasses RLS** — that's expected. RLS only governs the app (anon/authenticated keys), so test access control through the UI with real member/admin logins, not the SQL editor.
