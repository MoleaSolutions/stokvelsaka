# Stokvelsaka

**SaaS that gives power to stokvels to manage themselves.** One platform hosts many clubs;
each club manages its members, goals, contributions, penalties, deductions, events, meetings
and documents, with role-based access, club analytics, and a light/dark interface that works
on mobile and web.

Built on Vite + React + Supabase, with a teal/emerald design system.

---

## Tech stack

| Layer    | Choice |
|----------|--------|
| Frontend | React 18 + TypeScript + Vite |
| Styling  | Tailwind CSS (class-based dark mode) |
| Backend  | Supabase (Postgres, Auth, Storage, Row-Level Security) |
| Charts   | Recharts |
| Analytics | In-app statistical models (`src/lib/analytics.ts`) — no external service |
| AI       | DeepSeek / OpenAI (currently disabled in the UI — "Coming soon") |
| Email    | Loops transactional email — invites, reminders & penalty notices (Edge Functions) |
| Hosting  | Vercel (SPA rewrite in `vercel.json`) |

## Quick start

```bash
npm install
cp .env.example .env      # fill in Supabase keys
npm run dev               # http://localhost:5173
npm run build             # tsc --noEmit && vite build (what Vercel runs)
```

### Environment variables (`.env`)

```
VITE_SUPABASE_URL=...
VITE_SUPABASE_ANON_KEY=...
# AI is currently disabled in the UI. These remain wired for when it's re-enabled:
VITE_AI_PROVIDER=deepseek
VITE_DEEPSEEK_API_KEY=...     # optional
```

## Database setup

Run the migrations **in order** in the Supabase SQL editor (or `supabase db push`). They are
idempotent (safe to re-run).

```
supabase/migrations/
  0001_schema.sql        core tables + indexes + updated_at triggers
  0002_functions.sql     RBAC helpers + create_club + contribution & penalty engines
  0003_rls.sql           row-level security (the actual RBAC)
  0004_views.sql         billing + contribution-status + financials views
  0005_seed.sql          access roles + default event types
  0006_storage.sql       proof-of-payment bucket + 1.5-year retention
  0007_enhancements.sql  goal increment modes; meeting time/duration/apologies;
                         club_documents table + storage bucket; member-apology RPC;
                         increment-aware generate_contributions()
  0008_extensions.sql    payment-extension requests + RLS; penalty engine honours them
  0009_event_apologies.sql  event apologies + toggle RPC
  0010_apology_times.sql    apology timestamps for meetings & events
```

There is also an optional Edge Function at `supabase/functions/invite-member/` (an
admin-authorised, service-role invite). The app does **not** require it — member invites are
sent client-side via Supabase magic links (see *Member invites* below).

## The login journey

1. **Sign in / sign up** (`/login`, `/signup`).
2. On load, `getMyMemberships()` links any pending email invites, then fetches active memberships.
3. **No club** → `/setup` wizard (create your stokvel; you become its admin).
4. **One club** → `/app` (admin Dashboard or member Overview, by role).
5. **More than one club** → `/choose-club` chooser, then `/app`. Switch clubs any time from the sidebar.

A loading screen is held until memberships resolve, so signed-in users never flash the setup screen.

## Roles (RBAC)

Two access roles, enforced in Postgres via RLS (`is_club_member` / `is_club_admin`):

- **member** — read club data; manage own profile, beneficiaries, payments, proof of payment, apologies and extension requests.
- **admin** — full management of the club.

Admins can preview the member experience with the **Admin ⇄ Member** switch in the sidebar
without losing access. `society_role` (Chairperson, Treasurer, Secretary, …) is descriptive and
separate from the access role.

## Feature map

| Area | Admin | Member |
|------|-------|--------|
| Dashboard | KPIs + growth chart (AI forecast = Coming soon) | Overview with dues, goals, upcoming events |
| Members | CRUD, beneficiaries, invite by email | — |
| Goals | Contribution, frequency, increment (fixed/percent, simple/compound), penalties, proof mode | view active goals |
| Contributions | Record payment, waive, POP, apply penalties, approve extension requests | record/declare payment, request extension, upload/replace POP |
| Penalties | Auto from goals, manual, mark paid, **waive with reason** | view own |
| Deductions | CRUD with edit, **capped at available club balance** | — |
| Analytics (Alpha) | 9 model families (trend, time-series, behaviour, Monte Carlo, SPC, regression, volatility, decomposition, baseline) | same, club-wide |
| Events | Calendar + table views, types, beneficiary, lessons | calendar/table; **send apologies** |
| Meetings | Agenda, attendance, apologies (timestamped), minutes, AI summary (Coming soon) | per-year attendance heatmap; send apologies |
| Documents | Add/edit constitution + more (link or upload) | read & open |
| Settings | Club profile, SA bank list, notifications (SMS = Coming soon), billing | — |

## Theme

Light is the default. A **Light / Dark / System** toggle sits in the sidebar (and a quick
icon toggle on the public pages). Dark mode is class-based and applies across the whole app.

## Member invites

When an admin adds a member with an email, the app sends a **Supabase magic/verification link**
client-side (`signInWithOtp` with auto-create). It does not disturb the admin's session; when
the member clicks the link and signs in, `link_pending_memberships()` attaches their membership
by email. When Loops is configured (`LOOPS_API_KEY` + template ids), invites are delivered via the
`invite-member` Edge Function through Loops; otherwise it falls back to Supabase's built-in email.
Due/overdue reminders and penalty notices are sent through Loops too — see `DEPLOYMENT.md` § 5b.

## Pricing

Derived automatically from active member count (no extra table — see the `club_billing` view).
Shown on the public **`/pricing`** page.

| Members | Tier | Price (per club / month) |
|---------|------|--------------------------|
| ≤ 19    | Free | R0 |
| 20–40   | Standard | R299 |
| 41+     | Pro | R599 |

Payment **processing** is not part of pricing. In-app payments are intended via **Ozow EFT**
(not yet wired) or by uploading **proof of payment**; withdrawals happen outside the app and are
recorded under Deductions.

## Analytics (Alpha)

`src/lib/analytics.ts` implements deterministic statistical models on the club's own ledger:
moving averages, exponential smoothing & Holt's linear trend, a naive baseline, linear
regression, z-score/volatility, classical decomposition, an SPC control chart, a behaviour
(Markov/default-probability) model, and a Monte Carlo cash-flow simulation. The Analytics page
presents them as selectable model families with KPIs. Marked **Alpha**.

## Project layout

```
src/
  context/        AuthContext (session, role, active club, view-as-member), ThemeContext, ToastContext
  lib/            supabaseClient, auth, clubs, api, types, forecast, analytics, pricing, format, constants
  services/       aiService (DeepSeek / OpenAI — currently gated off in the UI)
  hooks/          useAsync
  components/     AppLayout, ProtectedRoute, ui primitives, ThemeToggle, DataTable, Form,
                  MonthCalendar, AttendanceCalendar
  pages/
    Landing, Pricing, Login, Signup, SetupWizard, ChooseClub, Documents
    admin/        Dashboard, Members, Goals, Contributions, Penalties, Deductions,
                  Analytics, Events, Operations (Meetings), Settings
    member/       MemberHome, MyContributions, Profile
supabase/
  migrations/     0001–0010 (schema, RLS, functions, views, seed, storage, enhancements)
  functions/      invite-member (optional Edge Function)
```

## More docs

- `ARCHITECTURE.md` — data model, RBAC, and design decisions.
- `docs/PRD.md` — product requirements (vision, users, scope, requirements, status).
- `docs/ROADMAP.md` — known gaps, technical debt, and prioritised improvements.
- `DEPLOYMENT.md` — Supabase + Vercel go-live steps and gotchas.
- `TESTING.md` — full manual test script / checklist.
