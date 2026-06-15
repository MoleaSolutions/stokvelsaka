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
supabase/migrations/0004_views.sql           billing + status + financials views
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

`supabase/functions/invite-member/` is an admin-authorised, service-role invite. The app does
**not** depend on it — member invites are sent client-side via Supabase magic links. If you want
the server-side variant: `supabase functions deploy invite-member` and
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

## 6. Still to wire (post-MVP)

- **Email (Loops)** — invites + due/overdue reminders + penalty/meeting notices. Swap the
  `signInWithOtp` call in `sendMemberInvite()` for a generated link delivered via Loops, and add
  a scheduled Edge Function that reads `notification_settings`.
- **AI** — currently disabled in the UI (Coming soon). Before re-enabling, move AI calls to a
  Supabase Edge Function so the key is **not** shipped to the browser (any `VITE_` var is public).
- **Ozow EFT** — server-side Edge Function that signs the Ozow request + a webhook that marks the
  matching contribution paid. No card data stored; uses the club's bank details on `clubs`.
  Withdrawals stay outside the app (recorded in `club_deductions`).
- **POP retention** — enable `pg_cron` and schedule `delete_expired_pops()` daily.
- **Performance** — route-level code-splitting (the bundle is one ~950 kB chunk, recharts-heavy).

See `docs/ROADMAP.md` for the prioritised backlog, `docs/PRD.md` for requirements, `TESTING.md`
for the full manual test pass, and `ARCHITECTURE.md` for the data model.
