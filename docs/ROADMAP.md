# Stokvelsaka — Gaps & Key Areas of Improvement

A candid view of what is missing, what is fragile, and where to invest next. Grouped by theme,
then summarised as a prioritised backlog. Reflects the build through migration `0010`.

---

## 0. Open-source transition (current focus)

- A generic MIT `LICENSE` has been added. Maintainers should confirm it (and the copyright holder name) is the licence they want.
- Enable GitHub Issues/Discussions on the repo and add issue templates.
- Retire the legacy `club_billing` view and `getClubBilling()` via a new migration once confirmed unused.
- Write a friendlier, step-by-step self-hosting guide for non-developers.
- Explore Cloudflare, reduced Supabase/Vercel dependence, offline-first and an Electron app. These are
  future objectives only; see `docs/INFRASTRUCTURE_DIRECTION.md`.
- Decide whether the community instance on this site continues to accept public sign-ups.

## 1. Known gaps (functionality not yet built)

### Payments (Ozow EFT)
- **Gap:** there is no live payment processing. The UI references EFT/Ozow and stores the club's
  bank details, but no payment is initiated and nothing is auto-reconciled.
- **Needed:** a server-side Edge Function that signs the Ozow request, a redirect flow, and a
  webhook that marks the matching contribution paid. No card data is stored; withdrawals stay
  outside the app and are recorded under Deductions.

### Email & SMS (Loops)
- **Gap:** reminders and notifications are not sent. Member invites currently rely on Supabase's
  built-in magic-link email (tight rate limits, basic templates). SMS reminders are shown as
  **Coming soon** (toggle disabled).
- **Needed:** integrate **Loops** for transactional email (invites, payment reminders, penalty
  notices, meeting reminders) and a scheduled job to send due/overdue reminders based on
  `notification_settings`. The wiring point is `sendMemberInvite()` in `src/lib/api.ts` (swap the
  `signInWithOtp` call for a generated link delivered via Loops), plus a scheduled Edge Function.

### AI features (temporarily disabled)
- **Gap:** Dashboard "AI forecast" and Meetings "Structure & summarize" are intentionally greyed
  out (Coming soon). The code and deterministic fallbacks remain.
- **Blocker to re-enable:** the AI key is a `VITE_` variable and would be exposed in the browser.
  Move AI calls to a Supabase Edge Function (key server-side) before switching the UI back on.

### Member-declared payments
- **Gap:** when a member records/declares a payment it updates their row directly (trusted), with
  a "Declared by member" note for the treasurer to reconcile. There is no server-side validation
  or matching against bank/Ozow data.
- **Needed:** a "declared vs confirmed" state and (eventually) auto-matching once Ozow is live.

### Proof-of-payment retention
- **Gap:** `delete_expired_pops()` exists but isn't scheduled.
- **Needed:** enable `pg_cron` and schedule it daily.

### Analytics scope
- **Gap:** the Analytics page is club-wide for both admin and member; there's no per-member view.
  Marked **Alpha**. Models are deterministic approximations (e.g. Holt linear stands in for
  Holt-Winters; a simplified Markov transition), suitable for guidance, not audited forecasting.
- **Needed:** per-member analytics, seasonality once enough history exists, and clearer
  confidence/empty-state handling for sparse data.

### Smaller functional gaps
- Event apologies are stored with timestamps but only displayed as a count on events (full
  timestamped list is shown for meetings).
- Admin-captured meeting apologies (via the form) are not individually timestamped — only
  member self-service apologies are.
- No bulk member import (CSV) or data export (CSV/PDF) yet.
- **Currency labels on form inputs:** displayed money now follows the club's chosen currency
  (Southern African / SADC set, via `formatMoney` + active currency in `AuthContext`), but a few
  form **input labels/placeholders still read "(R)"** (e.g. Goals "Contribution / member (R)",
  Deductions/Penalties amount fields). Cosmetic only — the values format correctly. *Later:* swap
  these hardcoded "(R)" labels for the active currency symbol (thread `getActiveCurrency()` /
  currency symbol into the affected form fields). SaaS subscription/billing intentionally stays
  ZAR (`formatRand`).

## 2. Technical debt & fragility

- **Bundle size:** one ~950 kB JS chunk (recharts + app). No route-level code-splitting yet —
  the biggest, cheapest performance win.
- **Secrets in the client:** any `VITE_` variable is bundled. The anon key is fine (RLS protects
  data); the AI key is not — hence AI is disabled.
- **No automated tests:** verification is manual (`TESTING.md`) plus `tsc`/`vite build`. There are
  no unit, e2e, or RLS-policy tests, so regressions are easy to introduce.
- **Migration discipline:** schema is owned by ordered, idempotent files (`0001`–`0010`). Never
  edit an applied file — always add a new one (Supabase tracks by filename).
- **Error handling:** failures surface as toasts; there's no global error boundary or remote
  error reporting (e.g. Sentry).
- **`useAsync` refetch:** simple tick-based reload; no caching/dedupe (acceptable at current scale).

## 3. Key areas of improvement (recommended investments)

### A. Make it transactable (highest business value)
Ship Ozow EFT end-to-end and Loops reminders. This turns the app from a ledger into a system that
actually moves and chases money — the core promise.

### B. Re-enable intelligence safely
Move AI to an Edge Function, then switch the Dashboard forecast and meeting summaries back on.
Pair the deterministic analytics with an opt-in AI narrative.

### C. Trust & reconciliation
Introduce a declared-vs-confirmed payment state, treasurer reconciliation queue, and (post-Ozow)
auto-matching. Add CSV import/export for migration and reporting.

### D. Quality & confidence
Add Playwright e2e for the login journey and RBAC, plus SQL tests for RLS policies and the
contribution/penalty engines. Wire a global error boundary and error reporting.

### E. Performance & polish
Route-level code-splitting (lazy-load Analytics/Dashboard charts), PWA/offline basics for the
member view, accessibility audit, and finishing multi-currency.

## 4. Prioritised backlog (suggested order)

| # | Item | Type | Effort | Impact |
|---|------|------|--------|--------|
| 1 | Move AI key to Edge Function; re-enable AI | Security/feature | M | High |
| 2 | Loops email: invites + due/overdue reminders | Feature | M | High |
| 3 | Ozow EFT redirect + webhook reconciliation | Feature | L | High |
| 4 | Route-level code-splitting | Perf | S | Medium |
| 5 | Declared-vs-confirmed payment state + reconcile queue | Feature | M | Medium |
| 6 | Playwright e2e + RLS policy tests | Quality | M | High |
| 7 | Schedule `delete_expired_pops()` via `pg_cron` | Ops | S | Medium |
| 8 | CSV member import / data export | Feature | M | Medium |
| 9 | Per-member analytics; promote out of Alpha | Feature | M | Medium |
| 10 | Global error boundary + error reporting | Quality | S | Medium |
| 11 | Finish multi-currency | Feature | M | Low |

Effort: S ≈ <1 day, M ≈ a few days, L ≈ a week+.

## 5. Definition of "out of Alpha / preview"

- AI runs server-side (no exposed keys) or stays off.
- At least invites + reminders delivered reliably via Loops (custom SMTP/transactional).
- e2e + RLS tests green in CI; build code-split.
- Payment path (Ozow) live or a clearly-communicated manual alternative.
- Accessibility and mobile passes documented in `TESTING.md`.
