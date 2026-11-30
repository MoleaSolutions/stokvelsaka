# Stokvelsaka

**Free, open-source stokvel management for South African savings clubs.**
Repository: <https://github.com/MoleaSolutions/stokvelsaka>

> **Status:** early and actively developed. It works today (see *Current limitations*), but it is not
> finished software. Please read the limitations before trusting it with real club money.

## What it does

Stokvelsaka lets a stokvel (savings club) keep its records in one place: members and beneficiaries,
savings goals, contributions, penalties, deductions, events, meetings and documents. It has
role-based access (admin and member), club analytics, proof-of-payment uploads and a light/dark
interface that works on mobile and desktop. One installation can host many clubs.

## Why it exists

Stokvelsaka began with a group of friends who wanted to start a savings club to support one another
financially through weddings and other important life ceremonies. Keeping honest records by hand is
hard, and trust suffers when nobody can easily see who paid, who owes, and where the money went.
We built Stokvelsaka to make that visible, and we are sharing it openly so any stokvel can use it
and any developer can improve it.

It was previously planned as a paid subscription product. It is now a free, community-owned
open-source project, and the website and app no longer sell subscriptions.

## Who it is for

- **Stokvel members and treasurers** who want transparent, accountable records.
- **Developers and community helpers** who want to deploy it for a stokvel, or improve it.

## Access and deployment

| Option | Status | Notes |
|--------|--------|-------|
| **Self-hosted** | Available | Free. Clone the repo, deploy your own instance, own your data. See `DEPLOYMENT.md`. |
| **Managed hosting** | Future idea, **not available** | Nothing is implemented. If ever offered, pricing should reflect real hosting and operating costs. |
| **Professional support** | By arrangement | Installation, maintenance, customisation. No standard packages or prices. |

The software is free. You may still pay *other companies* for hosting, database/storage, email/SMS and
(in future) payment processing. Those costs depend on the providers you choose.
There is no Stokvelsaka subscription and no feature is locked behind a plan.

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

The Supabase + Vercel setup is what works and is tested today. Alternatives are only *explored* in
`docs/INFRASTRUCTURE_DIRECTION.md`; none are implemented.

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
  0011–0013                 club logo, notifications, meeting reminders
```

There is also an optional Edge Function at `supabase/functions/invite_member/` (an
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
| Settings | Club profile, SA bank list, notifications (SMS = Coming soon) | — |

## Theme

Light is the default. A **Light / Dark / System** toggle sits in the sidebar (and a quick
icon toggle on the public pages). Dark mode is class-based and applies across the whole app.

## Member invites

When an admin adds a member with an email, the app sends a **Supabase magic/verification link**
client-side (`signInWithOtp` with auto-create). It does not disturb the admin's session; when
the member clicks the link and signs in, `link_pending_memberships()` attaches their membership
by email. When Loops is configured (`LOOPS_API_KEY` + template ids), invites are delivered via the
`invite_member` Edge Function through Loops; otherwise it falls back to Supabase's built-in email.
Due/overdue reminders and penalty notices are sent through Loops too — see `DEPLOYMENT.md` § 5b.

## Billing code (legacy)

Earlier versions derived a subscription tier from active member count. That is **retired**: the UI no
longer shows plans or prices and nothing in the app depends on a paid Stokvelsaka subscription.
For safety, the `club_billing` database view (migration `0004`) and the unused `getClubBilling()`
helper are intentionally left in place until all dependencies are confirmed gone. They can be
removed later with a new migration. In-app payments (Ozow EFT) are **not** wired; members upload
proof of payment, and withdrawals are recorded under Deductions.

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
  lib/            supabaseClient, auth, clubs, api, types, forecast, analytics, currency, project (links), format, constants
  services/       aiService (DeepSeek / OpenAI — currently gated off in the UI)
  hooks/          useAsync
  components/     AppLayout, ProtectedRoute, ui primitives, ThemeToggle, DataTable, Form,
                  MonthCalendar, AttendanceCalendar
  pages/
    Landing, OpenSource, Login, Signup, SetupWizard, ChooseClub, Documents
    admin/        Dashboard, Members, Goals, Contributions, Penalties, Deductions,
                  Analytics, Events, Operations (Meetings), Settings
    member/       MemberHome, MyContributions, Profile
supabase/
  migrations/     0001–0010 (schema, RLS, functions, views, seed, storage, enhancements)
  functions/      invite_member (optional Edge Function)
```

## Contributing

Contributions of every size are welcome: code, bug reports, wording, testing, translations, and
feedback from real stokvels.

- Read `CONTRIBUTING.md` for setup, branch and pull-request guidance.
- Report bugs and request features: <https://github.com/MoleaSolutions/stokvelsaka/issues>
- Install and deploy: `DEPLOYMENT.md`.

## Current limitations

- No online payment processing; payments are recorded manually with proof of payment.
- SMS reminders and AI forecasting/summaries are disabled ("Coming soon").
- Depends on Supabase and Vercel; no offline mode yet.
- Self-hosting needs some technical skill; there is no one-click installer.
- No automated test suite yet (see `TESTING.md` for the manual checklist).

## Licence

Released under the [MIT License](LICENSE). The maintainers may revisit the choice of licence.

## Disclaimer

Stokvelsaka is provided "as is", without warranty of any kind. The authors and contributors accept
no liability for any loss, error, dispute or damage arising from its use, including any financial
loss or incorrect records. It is a record-keeping tool and does not hold, move or safeguard money.
Stokvels remain responsible for their own funds, rules and legal obligations, and should keep
backups of their records. See the [LICENSE](LICENSE) for the full legal terms.

## Roadmap and future direction

Goals to explore, **not features that exist today**: Cloudflare as a hosting/edge option, less
dependence on Supabase and Vercel, offline-first use, an optional Electron desktop app, and lower
running costs. Details and guardrails: `docs/INFRASTRUCTURE_DIRECTION.md`. Other gaps: `docs/ROADMAP.md`.

## More docs

- `CONTRIBUTING.md` — how to take part.
- `docs/INFRASTRUCTURE_DIRECTION.md` — future infrastructure ideas (not implemented).
- `ARCHITECTURE.md` — data model, RBAC, and design decisions.
- `docs/PRD.md` — product requirements (vision, users, scope, requirements, status).
- `docs/ROADMAP.md` — known gaps, technical debt, and prioritised improvements.
- `DEPLOYMENT.md` — Supabase + Vercel go-live steps and gotchas.
- `TESTING.md` — full manual test script / checklist.
