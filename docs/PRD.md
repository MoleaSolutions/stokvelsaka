# Stokvelsaka — Product Requirements Document

**Status:** MVP complete, in active iteration (research-preview quality).
**Last updated:** June 2026.
**Owner:** Molea Solutions.

This document describes what Stokvelsaka is, who it serves, and the requirements behind each
feature area. It reflects the product as currently built; items not yet implemented are called
out explicitly and tracked in `docs/ROADMAP.md`.

---

## 1. Vision

A stokvel is a South African community savings club: members contribute on a schedule, money is
pooled, and it is paid out for goals, events (weddings, funerals), or rotated between members.
Most clubs run on WhatsApp groups and paper ledgers, which makes contributions, penalties and
record-keeping hard to track and easy to dispute.

Stokvelsaka gives a club one calm, organised, multi-tenant platform to run itself: members,
goals, contributions, penalties, deductions, events, meetings, documents and analytics — with
clear roles, an auditable trail, and a mobile-friendly, professional interface.

**Product principles**

- *Minimum tables, elegant multi-tenancy.* Every domain row carries a `club_id`; Postgres RLS
  enforces tenant isolation and the member/admin split.
- *Goals are the engine.* Contributions and penalties are derived from goal rules, not
  hand-maintained.
- *Trust but reconcile.* Members can self-serve (declare payments, upload proof, send apologies,
  request extensions); the treasurer confirms.
- *Uniformity.* Shared table, form, calendar and theme components so every screen feels the same.

## 2. Target users

| Persona | Needs |
|---------|-------|
| **Club admin / treasurer** | Set the rules, track who has paid, apply/waive penalties, record outflows, run meetings, share documents, see the financial picture. |
| **Club member** | See what they owe, pay or declare a payment, attach proof, request more time, send meeting/event apologies, maintain their profile and beneficiaries. |
| **Chairperson / secretary** | Run meetings, capture minutes and attendance, keep the constitution and records accessible. |
| **Multi-club person** | Belong to several clubs and switch cleanly between them. |

## 3. Scope

### In scope (built)
Multi-tenant clubs; auth + onboarding; RBAC; members & beneficiaries; goals with increment and
penalty rules; contribution ledger with proof of payment; penalties (auto + manual, waivable
with reason); deductions (capped to balance); payment-extension requests; events (calendar +
list, apologies); meetings (attendance, apologies, minutes, attendance heatmap); club documents;
settings; analytics; light/dark theme; open-source landing and access/deployment page.

### Out of scope / deferred
Live payment processing (Ozow), automated email/SMS reminders, AI features (temporarily
disabled), automated test suite, native mobile apps, multi-language. See §8 and `ROADMAP.md`.

## 4. Architecture summary

- **Frontend:** React 18 + TypeScript + Vite + Tailwind (class-based dark mode). State via React
  context (`AuthContext`, `ThemeContext`, `ToastContext`) and a `useAsync` hook over a typed API
  module (`src/lib/api.ts`).
- **Backend:** Supabase Postgres with RLS. Eleven core tables plus `club_documents` and
  `club_extension_requests`. Access decided by `SECURITY DEFINER` helpers
  (`is_club_member`, `is_club_admin`, `current_member_id`). Views (`club_billing`,
  `v_contribution_status`, `v_club_financials`) are `security_invoker`.
- **Engines:** `generate_contributions(goal_id)` builds the ledger from a goal's schedule and
  increment ramp; `apply_penalties(club_id)` writes one penalty per overdue row and skips rows
  with an approved, still-active extension.
- **Storage:** private `pops` bucket (proof of payment, 18-month retention) and `club-docs`
  bucket (documents), both RLS-scoped by `club_id`.

See `ARCHITECTURE.md` for the full data model and rationale.

## 5. Functional requirements

Each requirement notes status: ✅ built · 🟡 partial · ⛔ not yet.

### 5.1 Authentication & onboarding
- ✅ Email/password sign up & sign in.
- ✅ New user with no club → setup wizard; creator becomes admin (atomic `create_club` RPC).
- ✅ Loading screen held until memberships resolve (no setup-screen flash on login).
- ✅ Multi-club users get a club chooser once per browser session; single-club users skip it.
- 🟡 Email confirmation depends on the Supabase project's Auth settings (custom SMTP for prod).

### 5.2 Roles & access
- ✅ Two access roles (member, admin) enforced by RLS; admin-only routes redirect members.
- ✅ Admin "view as member" preview toggle.
- ✅ Tenant isolation by `club_id` across every table.

### 5.3 Members & beneficiaries
- ✅ Member CRUD; society role and access role; status (invited/active/suspended/exited).
- ✅ Beneficiaries per member (admin-managed or self-managed), with relationship suggestions.
- ✅ Invite by email via client-side Supabase magic link; membership auto-links on first sign-in.
- ✅ Paginated, searchable members table.

### 5.4 Goals
- ✅ Name, description, frequency (weekly/monthly/yearly), contribution amount, due day/month.
- ✅ Start & end dates; status (draft/active/closed).
- ✅ Increment: **fixed Rand** or **percentage**, applied every N years, **simple or compound**.
- ✅ Penalty config (flat/percent/none, amount, grace days) and proof mode (attachment/api/none).
- ✅ "Generate dues" builds the contribution ledger honouring the increment ramp.

### 5.5 Contributions
- ✅ One row per member/goal/period; due vs paid, advance & partial detection, status.
- ✅ Admin: record payment (amount, method, reference, date), waive, upload/view POP.
- ✅ Member: record/declare own payment, upload/replace POP (when no API integration), request extension.
- ✅ "Apply penalties" runs the engine; advances are auto-flagged.
- 🟡 Member-declared payments are trusted and reconciled by the treasurer (no server validation/match yet).

### 5.6 Penalties
- ✅ Auto-generated from goals (one per overdue contribution past grace).
- ✅ Manual penalties; mark paid; **waive with a required reason** (kept for the audit trail).
- ✅ Approved extensions suppress penalties until the new date passes.

### 5.7 Deductions
- ✅ CRUD incl. edit; category, member or club-wide, date, amount.
- ✅ Capped so total deductions cannot exceed money available in the club; balance summary cards.

### 5.8 Events
- ✅ Calendar (month grid) and table views; types with colour; beneficiary; what-went-well/lessons.
- ✅ Members can send/withdraw **apologies** from the upcoming panel (timestamped).
- ✅ Pledged/disbursed removed (payouts tracked under Deductions).

### 5.9 Meetings
- ✅ Title, date, time, duration (default 1 hour), location dropdown (default Virtual).
- ✅ Attendance and **apologies** (member self-service + admin capture), apologies timestamped.
- ✅ Minutes; per-year **attendance heatmap**; date-badge master/detail (select to view).
- 🟡 AI "structure & summarize" present but **disabled (Coming soon)**.

### 5.10 Documents
- ✅ Constitution + additional documents; link or file upload to a private bucket; member-readable.

### 5.11 Analytics (Alpha)
- ✅ Nine model families with KPIs computed from the club's ledger (see README §Analytics).
- 🟡 Club-wide only (no per-member scoping yet); marked **Alpha** in UI and sidebar.

### 5.12 Settings
- ✅ Club profile; SA bank combobox; notification toggles.
- ✅ Subscription pricing retired: Stokvelsaka is free and open-source. The legacy `club_billing` view remains in the database but is unused by the UI.
- ✅ Public `/open-source` page explains self-hosting (available), managed hosting (future, not available) and professional support (by arrangement). `/pricing` redirects there.
- 🟡 SMS reminders shown as **Coming soon** (toggle disabled).

### 5.13 Cross-cutting
- ✅ Light/Dark/System theme (light default), persisted.
- ✅ Shared DataTable (pagination), Form kit, calendars, toasts.
- ✅ Responsive: sidebar collapses to a hamburger on mobile.

## 6. Non-functional requirements

- **Security:** RLS on every table; secrets server-side where possible. *Known issue:* any
  `VITE_` var ships to the browser — the AI key must move server-side before AI is re-enabled.
- **Performance:** initial bundle is a single ~950 kB chunk (recharts-heavy); route-level
  code-splitting is a planned improvement.
- **Reliability:** idempotent migrations; engines guarded against runaway loops.
- **Usability:** mobile-first layouts, consistent components, clear empty states.
- **Auditability:** waive reasons, apology timestamps, extension decisions, POP retention.

## 7. Success metrics (proposed)

- Activation: % of new clubs that create ≥1 goal and generate dues within 7 days.
- Engagement: monthly active members; % of dues with a recorded payment or POP.
- Collection health: collection rate, on-time rate, default probability (already surfaced in Analytics).
- Retention: clubs active month-over-month.

## 8. Release status & known gaps

Implemented through migration `0010`. Major gaps: Ozow payment processing, Loops-based email/SMS
reminders, re-enabling AI (after moving keys server-side), automated tests, bundle code-splitting,
and POP-retention scheduling. These are detailed and prioritised in `docs/ROADMAP.md`.
