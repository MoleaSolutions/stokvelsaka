// ════════════════════════════════════════════════════════════════════════
// Stokvelsaka — send_reminder (SELF-CONTAINED build for the Supabase
// Dashboard editor). Paste this whole file as the function's index.ts.
// Shared helpers are inlined — no ../_shared imports.
// IMPORTANT: this function must be deployed with JWT verification OFF
// (Dashboard → function → Details → "Verify JWT" = off) so the cron job
// can call it with the x-cron-secret header instead of a user token.
// ════════════════════════════════════════════════════════════════════════
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

// ── shared: http ────────────────────────────────────────────────────────
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-secret',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

// ── shared: Loops client ─────────────────────────────────────────────────
const LOOPS_API = 'https://app.loops.so/api/v1';
interface LoopsResult { ok: boolean; id?: string; error?: string }
async function sendTransactional(transactionalId: string, email: string, dataVariables: Record<string, unknown> = {}): Promise<LoopsResult> {
  const apiKey = Deno.env.get('LOOPS_API_KEY');
  if (!apiKey) return { ok: false, error: 'LOOPS_API_KEY is not set' };
  if (!transactionalId) return { ok: false, error: 'Missing Loops transactional template id' };
  try {
    const res = await fetch(`${LOOPS_API}/transactional`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ transactionalId, email, dataVariables }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok || body?.success === false) return { ok: false, error: body?.message ?? `Loops responded ${res.status}` };
    return { ok: true, id: body?.id ?? body?.transactionalId };
  } catch (e) { return { ok: false, error: (e as Error).message }; }
}

// ── shared: notification routing ─────────────────────────────────────────
type NotificationKind = 'invite' | 'reminder' | 'overdue' | 'penalty' | 'meeting' | 'meeting_reminder';
type Channel = 'email' | 'sms';
interface NotificationSettings { email: boolean; sms: boolean; reminders_days_before: number; penalty_notices: boolean }
const TEMPLATE_ENV: Record<NotificationKind, string> = {
  invite: 'LOOPS_TID_INVITE', reminder: 'LOOPS_TID_REMINDER', overdue: 'LOOPS_TID_OVERDUE',
  penalty: 'LOOPS_TID_PENALTY', meeting: 'LOOPS_TID_MEETING', meeting_reminder: 'LOOPS_TID_MEETING_REMINDER',
};
const templateIdFor = (kind: NotificationKind) => Deno.env.get(TEMPLATE_ENV[kind]) ?? '';
function currencySymbol(code: string | null | undefined): string {
  const cc = (code ?? 'ZAR').toUpperCase();
  try {
    const parts = new Intl.NumberFormat('en', { style: 'currency', currency: cc, currencyDisplay: 'narrowSymbol' }).formatToParts(0);
    return parts.find((p) => p.type === 'currency')?.value ?? cc;
  } catch { return cc; }
}
function isAllowed(kind: NotificationKind, channel: Channel, s: NotificationSettings): boolean {
  if (channel === 'sms') return false;
  if (kind === 'invite') return true;
  if (!s.email) return false;
  if (kind === 'penalty') return s.penalty_notices !== false;
  return true;
}
type RouteResult = LoopsResult & { skipped?: boolean };
async function routeEmail({ kind, email, settings, data = {} }: {
  kind: NotificationKind; email: string; settings: NotificationSettings; data?: Record<string, unknown>;
}): Promise<RouteResult> {
  if (!email) return { ok: false, skipped: true, error: 'no email on record' };
  if (!isAllowed(kind, 'email', settings)) return { ok: false, skipped: true, error: 'disabled by club settings' };
  const tid = templateIdFor(kind);
  if (!tid) return { ok: false, error: `No Loops template configured for "${kind}" (set ${TEMPLATE_ENV[kind]})` };
  return await sendTransactional(tid, email, data);
}

const DEFAULT_SETTINGS: NotificationSettings = { email: true, sms: false, reminders_days_before: 3, penalty_notices: true };
const DAY_MS = 86_400_000;
const toISO = (d: Date) => d.toISOString().slice(0, 10);

// ── function ─────────────────────────────────────────────────────────────
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const secret = Deno.env.get('CRON_SECRET');
  if (secret && req.headers.get('x-cron-secret') !== secret) return json({ error: 'Forbidden' }, 403);

  try {
    const url = Deno.env.get('SUPABASE_URL')!;
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const admin = createClient(url, serviceKey, { auth: { persistSession: false } });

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
        const kind: NotificationKind = overdue ? 'overdue' : 'reminder';
        const dedupeKey = `${kind}:${(r as any).id}`;

        const { data: existing } = await admin
          .from('notification_log').select('id').eq('dedupe_key', dedupeKey).maybeSingle();
        if (existing) continue;

        const daysOverdue = overdue
          ? Math.max(0, Math.round((+today - +new Date((r as any).due_date)) / DAY_MS))
          : 0;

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
          dedupe_key: status === 'sent' ? dedupeKey : null,
          recipient: m.email, status, provider_id: result.id ?? null,
          error: result.ok ? null : (result.error ?? null),
        }).then(() => {}, () => {});
      }
    }

    return json({ ok: true, scanned, sent, skipped, failed });
  } catch (e) {
    return json({ error: (e as Error).message }, 500);
  }
});
