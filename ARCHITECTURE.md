# Stokvelsaka — Architecture

Goal: **minimum tables, elegant multi-tenant architecture.** The whole system hangs off one
idea — every domain row carries a `club_id`, and Postgres Row-Level Security uses it to keep
clubs fully isolated from one another.

## Multi-tenancy & RBAC

```
auth.users ──< members >── clubs            (members = the join: user ↔ club ↔ access role)
                  │
                  └─ role ∈ {member, admin}  (member_roles lookup)
```

- A **club** is the tenant. A **member** row links an `auth.users` id to a club with an
  access `role`. The same person can belong to several clubs (each is its own member row).
- Access is decided by three `SECURITY DEFINER` helpers (so policies don't recurse on
  `members`): `is_club_member(club_id)`, `is_club_admin(club_id)`, `current_member_id(club_id)`.
- Every table enables RLS. The pattern is: **members read, admins write.** Two deliberate
  exceptions let members self-serve: they can edit their **own** profile/beneficiaries and
  update their **own** contribution row (to attach proof of payment).
- Club creation is atomic via the `create_club()` RPC: it inserts the club **and** the
  caller's admin membership in one transaction, side-stepping the RLS chicken-and-egg.

## The core tables

| Table | Purpose |
|-------|---------|
| `clubs` | Tenant. Vision, mission, constitution, bank account (for Ozow), active date, notification settings, setup flag. |
| `member_roles` | RBAC lookup: `member`, `admin`. |
| `members` | Membership + profile. `role` (access) and `society_role` (Chairperson/Treasurer/…). |
| `member_beneficiaries` | Each member's beneficiaries (denormalised `club_id` for clean RLS). |
| `club_goals` | Rules engine input: frequency, amount, increment (`increment_mode` fixed/percent, `interest_method` simple/compound), due date, penalty config, proof mode. |
| `club_contributions` | Per member / goal / period. Tracks due vs paid, advances, late status, payment method, POP. |
| `club_penalties` | Penalties recorded separately (one auto-penalty per overdue contribution); waivable with a reason in `notes`. |
| `club_extension_requests` | Member requests for more time on a contribution; admins approve/decline. Approved + active requests suppress penalties. |
| `club_deductions` | Record-keeping for money that moves **outside** the app (charges, payouts); capped to available balance in the UI. |
| `club_event_types` | Global defaults (`club_id` null) + per-club custom types. |
| `club_events` | Weddings, funerals, payouts… with status, beneficiary, lessons; member `apologies` + `apology_times`. |
| `club_operations` | Meetings: time/duration, location, agenda, attendance, `apologies` + `apology_times` (jsonb), minutes, AI summary. |
| `club_documents` | Constitution + additional club documents (link or file in the `club-docs` bucket); members read, admins write. |

Subscription billing is **retired** (the project is free and open-source). The legacy `club_billing` view is kept for now but unused by the UI.

## How goals drive everything

`club_goals` is the single source of truth for money owed. Two Postgres functions turn a goal
into ledger rows and enforce the rules:

- **`generate_contributions(goal_id)`** — walks the goal's schedule (weekly/monthly/yearly)
  from `start_date` to one period beyond today, applies the increment ramp (fixed Rand or
  percentage, simple or compound), and inserts a `club_contributions` row for every active
  member (idempotent via a unique constraint).
- **`apply_penalties(club_id)`** — finds contributions past `due_date + grace` that aren't fully
  paid and have no penalty yet **and have no approved, still-active extension**, then writes a
  `club_penalties` row using the goal's `penalty_type`/`penalty_amount` and flags the
  contribution `late`.

Advance payments fall out naturally: paying a row whose `due_date` is in the future sets
`is_advance = true`. Partial payments set `partial`; full payments set `paid`.

## Views (all `security_invoker = on`, so RLS still applies)

- `club_billing` — **legacy**, unused by the UI: active members → old tier and price. Safe to drop in a future migration once confirmed unneeded.
- `v_contribution_status` — adds `balance`, `computed_status`, `is_overdue`, `days_overdue`.
- `v_club_financials` — expected vs collected vs outstanding, plus penalties and deductions.

## Proof of payment & retention

Private Storage bucket `pops`, path `pops/<club_id>/<contribution_id>/<file>`. RLS reuses the
same club helpers. `delete_expired_pops()` purges files older than **18 months** (1.5 years);
schedule it daily with `pg_cron`.

## Payments (Ozow EFT)

Pricing excludes processing. In-app payment is an **Ozow EFT redirect** — no card data is ever
stored; the club's bank account on `clubs` is what Ozow needs. The recommended integration is a
Supabase **Edge Function** that signs the Ozow request server-side (keys in `.env`, never the
client) and a webhook that marks the matching contribution paid. Withdrawals are handled
outside the app and only **recorded** in `club_deductions`.

## Frontend data flow

`AuthContext` holds the session, the user's memberships, the active club + role, and the
"view as member" preview flag. `ThemeContext` manages light/dark/system (light default).
Pages call typed functions in `src/lib/api.ts` through the `useAsync` hook (with `reload()`),
and mutate through the same module. Analytics is computed in-app by `src/lib/analytics.ts`
(deterministic statistical models). The DeepSeek layer (`src/services/aiService.ts`) and the
forecast in `src/lib/forecast.ts` remain wired but the AI surfaces are currently disabled in the
UI (Coming soon) until the key moves server-side.

## Why this shape

- **One `club_id` everywhere** makes RLS trivial and tenant isolation airtight.
- **Goals as the engine** keeps contributions/penalties derived, not hand-maintained.
- **Views instead of tables** for billing/status keeps the table count minimal while still
  giving rich, RLS-safe reads.
- **SECURITY DEFINER helpers** avoid the classic RLS recursion trap on the membership table.
