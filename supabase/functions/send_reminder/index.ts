// ════════════════════════════════════════════════════════════════
// Stokvelsaka — send_reminder Edge Function (scheduled)
// Sweeps every club for unsettled contributions that are due within the
// club's `reminders_days_before` window or already overdue, and emails
// the member via Loops — respecting notification_settings.email.
// Idempotent: notification_log.dedupe_key guarantees one send per
// contribution per kind.
//
// Not user-facing. Protected by a shared secret header (x-cron-secret).
// Schedule it from migration 0012 (pg_cron + pg_net) or a Supabase
// Scheduled Function.
//
// Deploy:  supabase functions deploy send_reminder --no-verify-jwt
// Secrets: CRON_SECRET, LOOPS_API_KEY, LOOPS_TID_REMINDER, LOOPS_TID_OVERDUE
// ════════════════════════════════════════════════════════════════
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { cors, json } from '../_shared/http.ts';
import { routeEmail, currencySymbol, type NotificationSettings } from '../_shared/notify.ts';
import { isSuperAdmin } from '../_shared/super_admin.ts';

const DEFAULT_SETTINGS: NotificationSettings = {
  email: true, sms: false, reminders_days_before: 3, penalty_notices: true,
};

const DAY_MS = 86_400_000;
const toISO = (d: Date) => d.toISOString().slice(0, 10);

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  try {
    const url = Deno.env.get('SUPABASE_URL')!;
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const admin = createClient(url, serviceKey, { auth: { persistSession: false } });

    // Parse body early (may be empty for the scheduled cron call).
    const body = await req.json().catch(() => ({} as Record<string, unknown>));
    const dryRun = body?.dry_run === true;

    // Authorise: the scheduled job presents the shared secret; an operator
    // running the test console presents a super-admin JWT instead.
    const secret = Deno.env.get('CRON_SECRET');
    let authorized = secret ? req.headers.get('x-cron-secret') === secret : true;
    if (!authorized) {
      const jwt = (req.headers.get('Authorization') ?? '').replace('Bearer ', '');
      if (jwt) {
        const { data: u } = await admin.auth.getUser(jwt);
        if (isSuperAdmin(u?.user?.email)) authorized = true;
      }
    }
    if (!authorized) return json({ error: 'Forbidden' }, 403);

    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    const todayISO = toISO(today);

    const { data: clubs, error: clubsErr } = await admin
      .from('clubs').select('id, name, notification_settings, default_currency');
    if (clubsErr) return json({ error: clubsErr.message }, 500);

    let scanned = 0, sent = 0, skipped = 0, failed = 0;

    for (const club of clubs ?? []) {
      const settings: NotificationSettings = { ...DEFAULT_SETTINGS, ...((club as any).notification_settings ?? {}) };
      if (!settings.email) continue;
      const currency = currencySymbol((club as any).default_currency);

      const daysBefore = Number(settings.reminders_days_before ?? 3);
      const horizon = new Date(today);
      horizon.setUTCDate(horizon.getUTCDate() + (Number.isFinite(daysBefore) ? daysBefore : 3));
      const horizonISO = toISO(horizon);

      // Unsettled contributions due on/before the horizon (covers upcoming-in-window AND overdue).
      const { data: rows } = await admin
        .from('club_contributions')
        .select('id, due_date, amount_due, amount_paid, status, period_label, member:members(id, first_name, email, status)')
        .eq('club_id', (club as any).id)
        .lte('due_date', horizonISO)
        .not('status', 'in', '("paid","waived")');

      for (const r of rows ?? []) {
        scanned++;
        const m = (r as any).member;
        const balance = Number((r as any).amount_due) - Number((r as any).amount_paid);
        if (balance <= 0) continue;
        if (!m || m.status !== 'active' || !m.email) continue;

        const overdue = (r as any).due_date < todayISO;
        const kind = overdue ? 'overdue' : 'reminder';
        const dedupeKey = `${kind}:${(r as any).id}`;

        // Idempotency: one successful send per contribution per kind.
        const { data: existing } = await admin
          .from('notification_log').select('id').eq('dedupe_key', dedupeKey).maybeSingle();
        if (existing) continue;

        const daysOverdue = overdue
          ? Math.max(0, Math.round((+today - +new Date((r as any).due_date)) / DAY_MS))
          : 0;

        // Dry-run: count what would be sent without calling Loops or logging.
        if (dryRun) { sent++; continue; }

        const result = await routeEmail({
          kind, email: m.email, settings,
          data: {
            first_name: m.first_name ?? 'there',
            club_name: (club as any).name ?? 'your stokvel',
            currency,
            period: (r as any).period_label,
            due_date: (r as any).due_date,
            amount_due: balance.toFixed(2),
            days_overdue: daysOverdue,
          },
        });

        const status = result.ok ? 'sent' : (result.skipped ? 'skipped' : 'failed');
        if (status === 'sent') sent++; else if (status === 'skipped') skipped++; else failed++;

        await admin.from('notification_log').insert({
          club_id: (club as any).id, member_id: m.id, channel: 'email', kind, ref_id: (r as any).id,
          // Only lock the dedupe key on success, so transient failures retry next run.
          dedupe_key: status === 'sent' ? dedupeKey : null,
          recipient: m.email, status, provider_id: result.id ?? null,
          error: result.ok ? null : (result.error ?? null),
        }).then(() => {}, () => {});
      }
    }

    return json({ ok: true, dry_run: dryRun, scanned, sent, skipped, failed });
  } catch (e) {
    return json({ error: (e as Error).message }, 500);
  }
});
