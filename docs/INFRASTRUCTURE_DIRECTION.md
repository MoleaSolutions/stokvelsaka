# Infrastructure direction (future, not implemented)

**Status: ideas only.** Nothing here is built or promised. The working, tested setup today is
**React + Vite on Vercel, with Supabase (Postgres, Auth, Storage, Edge Functions)**. It stays as it is
until an alternative has been built, tested and proven in real use.

## Why think about this

Stokvels often have tiny budgets. Recurring cloud costs, reliance on a few vendors, and unreliable
connectivity are real obstacles to self-hosting. We want Stokvelsaka to be cheaper and easier to run.

## Directions to explore

### 1. Cloudflare as a hosting / edge option
Evaluate Cloudflare Pages/Workers for the frontend and edge functions, and D1/R2 or a hosted
Postgres for data and files. Open questions: Postgres-specific features we rely on (RLS policies,
RPC functions, `pg_cron`), auth replacement, and migration effort. A first step would be hosting only
the static frontend on Cloudflare while keeping Supabase.

### 2. Less dependence on Supabase and Vercel
Reduce lock-in by isolating data access behind `src/lib/api.ts` and `src/lib/clubs.ts`, documenting what
the app needs from the backend, and keeping plain Postgres-compatible SQL. Any replacement must keep
role-based access (RBAC) guarantees currently enforced by RLS.

### 3. Offline-first
Allow recording contributions and attendance without a connection and syncing later. Needs a local
store, conflict handling (two people editing the same record) and care so money records stay trustworthy.

### 4. Electron desktop app (optional)
A desktop build for stokvels that want a local or offline deployment, perhaps with a local database and
manual backup/export. Depends on offline-first work, so it comes later.

### 5. Lower recurring cost
Measure real running costs of the current setup, document the cheapest viable deployment, and prefer
options with a usable free tier for small stokvels.

## Guardrails

- Do not replace working infrastructure before a tested alternative exists.
- Keep every change reversible; provide migration and backup guidance.
- Never advertise these as available in the UI or docs until they ship.
- Discuss large changes in an issue first: <https://github.com/MoleaSolutions/stokvelsaka/issues>
