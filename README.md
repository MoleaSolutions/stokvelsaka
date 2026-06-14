# Stokvelsaka

**SaaS that gives power to stokvels to manage their stokvels.** One platform hosts many
clubs; each club manages its members, goals, contributions, penalties, events and meetings,
with role-based access and an AI that forecasts the club's growth against actuals.

Built by reusing the **getkitso** scaffold (Vite + React + Supabase + DeepSeek + Vercel)
and porting the **zama** login journey (sign in → club check → setup wizard → dashboard).

---

## Tech stack

| Layer    | Choice |
|----------|--------|
| Frontend | React 18 + TypeScript + Vite |
| Styling  | Tailwind CSS (teal/emerald design system) |
| Backend  | Supabase (Postgres, Auth, Storage, RLS) |
| AI       | DeepSeek (`deepseek-chat`), OpenAI fallback |
| Charts   | Recharts |
| Hosting  | Vercel (SPA rewrite in `vercel.json`) |

## Quick start

```bash
npm install
cp .env.example .env      # fill in Supabase + DeepSeek keys
npm run dev               # http://localhost:5173
```

### Environment variables (`.env`)

```
VITE_SUPABASE_URL=...
VITE_SUPABASE_ANON_KEY=...
VITE_AI_PROVIDER=deepseek
VITE_DEEPSEEK_API_KEY=...     # optional — without it, the deterministic forecast still works
```

## Database setup

Run the migrations in order in the Supabase SQL editor (or `supabase db push`):

```
supabase/migrations/
  0001_schema.sql      tables + indexes + updated_at triggers
  0002_functions.sql   RBAC helpers + create_club + contribution & penalty engines
  0003_rls.sql         row-level security (the actual RBAC)
  0004_views.sql       billing + contribution-status + financials views
  0005_seed.sql        access roles + default event types
  0006_storage.sql     proof-of-payment bucket + 1.5-year retention
```

## The login journey (ported from zama)

1. **Sign in / sign up** (`/login`, `/signup`).
2. On load, `getMyMemberships()` links any pending email invites, then fetches active memberships.
3. **No club** → `/setup` wizard (create your stokvel; you become its admin).
4. **Has club** → `/app`, which renders the **admin Dashboard** or the **member Overview** by role.
5. Multiple clubs → switch between them in the sidebar.

## Roles (RBAC)

Two access roles, enforced in Postgres via RLS (`is_club_member` / `is_club_admin`):

- **member** — read club data, manage own profile, beneficiaries and proof of payment.
- **admin** (administration) — full management of the club.

`society_role` (Chairperson, Treasurer, Secretary, …) is descriptive and separate from access.

## Pricing

Derived automatically from active member count (no extra table — see `club_billing` view):

| Members | Tier | Price (per club / month) |
|---------|------|--------------------------|
| ≤ 19    | Free | R0 |
| 20–40   | Standard | R299 |
| 41+     | Pro | R599 |

Payment **processing** is not part of pricing. In-app payments are via **Ozow EFT** (no card
data stored) or by uploading **proof of payment**; withdrawals happen outside the app.

## AI forecast

The dashboard builds a compact JSON payload of contributions, withdrawals (deductions) and
penalties and sends it to DeepSeek to **predict the club's financial future** — tolerant of
missing or zero values. A deterministic projection (`src/lib/forecast.ts`) always powers the
chart, so the page is useful even without an API key.

## Project layout

```
src/
  context/        AuthContext (session, role, active club), ToastContext
  lib/            supabaseClient, auth, clubs, api, types, forecast, pricing, format
  services/       aiService (DeepSeek / OpenAI)
  hooks/          useAsync
  components/     AppLayout, ProtectedRoute, ui primitives
  pages/
    admin/        Dashboard, Members, Goals, Contributions, Penalties,
                  Deductions, Events, Operations, Settings
    member/       MemberHome, MyContributions, Profile
supabase/migrations/   SQL schema, RLS, functions, views, seed, storage
```

## More docs

- `ARCHITECTURE.md` — data model, RBAC, and design decisions.
- `DEPLOYMENT.md` — Supabase + Vercel + GitHub go-live steps and gotchas.
- `TESTING.md` — full manual test checklist.
