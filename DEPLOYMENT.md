# Stokvelsaka — Deployment

Setup: Supabase project `stokvelsaka` ↔ GitHub `MoleaSolutions/stokvelsaka` ↔ Vercel.
The app lives at the **repo root** (so `supabase/` and `package.json` are at the top),
which keeps both the Vercel build and the Supabase migration runner happy.

## 1. Database (Supabase)

Run the migrations **in order** — `0001` → `0010`. They are **idempotent** (safe to
re-run), so manual SQL-editor runs and the GitHub integration won't collide.

```
supabase/migrations/0001_schema.sql          tables, indexes, updated_at triggers
supabase/migrations/0002_functions.sql       RBAC helpers, create_club, contribution/penalty engines
supabase/migrations/0003_rls.sql             row-level security (the RBAC)
supabase/migrations/0004_views.sql           status + financials views (+ legacy, unused `club_billing`)
supabase/migrations/0005_seed.sql            roles + default event types
supabase/migrations/0006_storage.sql         POP bucket + policies + retention
supabase/migrations/0007_enhancements.sql    goal increment modes; meeting time/duration/apologies;
                                             club_documents + club-docs bucket; member-apology RPC;
                                             increment-aware generate_contributions()
supabase/migrations/0008_extensions.sql      payment-extension requests + RLS; penalty engine honours them
supabase/migrations/0009_event_apologies.sql event apologies + toggle RPC
supabase/migrations/0010_apology_times.sql   apology timestamps for meetings & events
```

After the first manual run, **let the GitHub integration own the schema** — every new
change goes in a **new** file (`0011_…`), never by editing an applied file (Supabase
tracks files by name and won't re-run an edited one).

### Optional Edge Function (not required)

`supabase/functions/invite_member/` is an admin-authorised, service-role invite. The app does
**not** depend on it — member invites are sent client-side via Supabase magic links. If you want
the server-side variant: `supabase functions deploy invite_member` and
`supabase secrets set SITE_URL=https://your-app-url`.

## 2. Environment variables (Vercel → Settings → Environment Variables)

The Supabase↔Vercel integration injects `SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_*` —
**Vite ignores those**. Add the `VITE_`-prefixed ones manually:

| Variable | Value |
|----------|-------|
| `VITE_SUPABASE_URL` | your project URL |
| `VITE_SUPABASE_ANON_KEY` | the anon/public key |
| `VITE_AI_PROVIDER` | `deepseek` (optional) |
| `VITE_DEEPSEEK_API_KEY` | DeepSeek key (optional) |

> ⚠️ Any `VITE_` var is bundled into the browser. The anon key is meant to be public
> (RLS protects the data), but the **DeepSeek key would be exposed** — move AI calls to
> a Supabase Edge Function before a public launch.

## 3. Auth (Supabase → Authentication → URL Configuration)

- Set **Site URL** and **Redirect URLs** to your Vercel domain (covers `/login` redirect used by invites).
- Email confirmation is on by default (needs SMTP). Turn it off for early testing.
- **Member invites** send a Supabase **magic/verification link** client-side (`signInWithOtp`,
  auto-create). Delivery depends on Auth email settings — Supabase's built-in email has tight
  rate limits, so **configure custom SMTP** (or wire Loops, below) for anything beyond testing.
- First person to sign up runs the setup wizard and becomes the club **admin**.

## 4. Build (Vercel)

- Framework preset: **Vite**. Build command `npm run build`, output `dist`.
- Build script is `tsc --noEmit && vite build` — type-checks then bundles, emits no
  stray artifacts.

## 5. Git workflow (from `~/Documents/stokvelsaka`)

```bash
git add -A
git commit -m "…"        # commits are authored as MoleaSolutions <moleasolutions@gmail.com>
git push origin main     # Vercel auto-deploys; Supabase runs migration checks
```

`.env` and `node_modules` are gitignored — never committed.

## 5b. Notifications (Loops)

Transactional email runs through [Loops](https://loops.so) via three Edge Functions:
`invite_member` (member invites), `send_notification` (penalty/meeting notices), and the scheduled
`send_reminder` (due/overdue contribution reminders). All three route through each club's
`notification_settings` and record every attempt in `notification_log`. SMS is intentionally not
wired yet (the Settings toggle stays "Coming soon"); the routing layer is email-only.

Setup:

1. In Loops, create one **transactional template** per kind and copy each template id. Templates can
   reference these merge variables (`dataVariables`):
   - `invite` → `action_link`, `club_name`, `login_url`
   - `reminder` / `overdue` → `first_name`, `club_name`, `period`, `due_date`, `amount_due`, `days_overdue`
   - `penalty` → `first_name`, `club_name`, `reason`, `amount`
   - `meeting` (minutes) → `first_name`, `club_name`, `meeting_title`, `meeting_date`, `minutes`, `location`, `next_meeting_date`
   - `meeting_reminder` → `first_name`, `club_name`, `meeting_title`, `meeting_date`, `meeting_time`, `location`, `meeting_link`, `agenda`
   - All sends also include an optional `currency` variable (the club's symbol, e.g. `R`)
2. Set the secrets (server-side only — never `VITE_`):

   ```bash
   supabase secrets set LOOPS_API_KEY=...
   supabase secrets set LOOPS_TID_INVITE=...  LOOPS_TID_REMINDER=... LOOPS_TID_OVERDUE=...
   supabase secrets set LOOPS_TID_PENALTY=... LOOPS_TID_MEETING=... LOOPS_TID_MEETING_REMINDER=...
   supabase secrets set SITE_URL=https://your-app.vercel.app
   supabase secrets set CRON_SECRET=$(openssl rand -hex 24)
   # Optional — extend the super-admin allowlist (defaults to u12238245@tuks.co.za):
   supabase secrets set SUPER_ADMIN_EMAILS="u12238245@tuks.co.za"
   ```
3. Deploy the functions:

   ```bash
   supabase functions deploy invite_member
   supabase functions deploy send_notification
   supabase functions deploy send_reminder --no-verify-jwt
   ```
4. Schedule the daily reminder sweep using the `cron.schedule(...)` snippet in migration
   `0012_notifications.sql` (requires the `pg_cron` + `pg_net` extensions), or a Supabase Scheduled
   Function. Fill in `<PROJECT_REF>` and `<CRON_SECRET>`.

Until `LOOPS_API_KEY` + `LOOPS_TID_INVITE` are set, `invite_member` automatically falls back to
Supabase's built-in invite email, so the app keeps working before Loops is configured.

### Email test console (super admin)

Signed in as an allowlisted super admin, an **Email test** entry appears in the sidebar
(`/app/email-test`). It drives the existing `invite_member`, `send_notification` and
`send_reminder` functions directly — there is **no separate test function to deploy**. Each
section has a **Dry-run** mode (resolves the template + routing decision without calling Loops)
and a **Live** mode (real delivery); the provider-config panel infers status from an invite
dry-run, and the delivery log reads `notification_log` directly.

Dry-run safety for notifications and the sweep depends on the updated `send_notification` and
`send_reminder` code being deployed — if a dry-run response is missing `"dry_run": true`, that
function is still the pre-patch version and may send real email.

The allowlist lives in two mirrored places — the server secret `SUPER_ADMIN_EMAILS`
(authoritative for the `*_member` / notification functions; defaults to `u12238245@tuks.co.za`)
and the client constant `SUPER_ADMINS` in `src/lib/superAdmin.ts` (controls sidebar visibility
only). Keep them in sync.

## 6. Still to wire (post-MVP)

- **AI** — currently disabled in the UI (Coming soon). Before re-enabling, move AI calls to a
  Supabase Edge Function so the key is **not** shipped to the browser (any `VITE_` var is public).
- **Ozow EFT** — server-side Edge Function that signs the Ozow request + a webhook that marks the
  matching contribution paid. No card data stored; uses the club's bank details on `clubs`.
  Withdrawals stay outside the app (recorded in `club_deductions`).
- **POP retention** — enable `pg_cron` and schedule `delete_expired_pops()` daily.
- **Performance** — route-level code-splitting (the bundle is one ~950 kB chunk, recharts-heavy).

See `docs/ROADMAP.md` for the prioritised backlog, `docs/PRD.md` for requirements, `TESTING.md`
for the full manual test pass, and `ARCHITECTURE.md` for the data model.
