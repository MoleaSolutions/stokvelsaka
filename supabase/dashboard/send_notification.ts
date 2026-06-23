// ════════════════════════════════════════════════════════════════════════
// Stokvelsaka — send_notification (SELF-CONTAINED build for the Supabase
// Dashboard editor). Paste this whole file as the function's index.ts.
// Shared helpers are inlined — no ../_shared imports.
// ════════════════════════════════════════════════════════════════════════
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

// ── shared: http ────────────────────────────────────────────────────────
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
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
const ALLOWED_KINDS: NotificationKind[] = ['penalty', 'meeting', 'meeting_reminder', 'reminder', 'overdue'];

// ── function ─────────────────────────────────────────────────────────────
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  try {
    const url = Deno.env.get('SUPABASE_URL')!;
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

    const jwt = (req.headers.get('Authorization') ?? '').replace('Bearer ', '');
    if (!jwt) return json({ error: 'Not authenticated' }, 401);

    const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
    const { data: userData, error: userErr } = await admin.auth.getUser(jwt);
    if (userErr || !userData.user) return json({ error: 'Invalid session' }, 401);
    const callerId = userData.user.id;

    const { club_id, kind, member_ids, ref_id, data: extra } = await req.json();
    if (!club_id || !kind || !Array.isArray(member_ids) || member_ids.length === 0) {
      return json({ error: 'club_id, kind and a non-empty member_ids[] are required' }, 400);
    }
    if (!ALLOWED_KINDS.includes(kind)) return json({ error: `Unsupported kind "${kind}"` }, 400);

    const { data: adminRow } = await admin
      .from('members').select('id')
      .eq('club_id', club_id).eq('auth_user_id', callerId)
      .eq('role', 'admin').eq('status', 'active').maybeSingle();
    if (!adminRow) return json({ error: 'Only club admins can send notifications' }, 403);

    const { data: club } = await admin
      .from('clubs').select('name, notification_settings, default_currency').eq('id', club_id).maybeSingle();
    const settings: NotificationSettings = { ...DEFAULT_SETTINGS, ...(club?.notification_settings ?? {}) };
    const clubName = club?.name ?? 'your stokvel';
    const currency = currencySymbol(club?.default_currency);

    const { data: members } = await admin
      .from('members').select('id, first_name, email, status')
      .eq('club_id', club_id).in('id', member_ids);

    let sent = 0, skipped = 0, failed = 0;
    const results: Array<{ member_id: string; status: string; error?: string }> = [];

    for (const m of members ?? []) {
      const result = await routeEmail({
        kind, email: (m as any).email ?? '', settings,
        data: { ...(extra ?? {}), first_name: (m as any).first_name ?? 'there', club_name: clubName, currency },
      });
      const status = result.ok ? 'sent' : (result.skipped ? 'skipped' : 'failed');
      if (status === 'sent') sent++; else if (status === 'skipped') skipped++; else failed++;

      await admin.from('notification_log').insert({
        club_id, member_id: (m as any).id, channel: 'email', kind, ref_id: ref_id ?? null,
        recipient: (m as any).email ?? null, status,
        provider_id: result.id ?? null, error: result.ok ? null : (result.error ?? null),
      }).then(() => {}, () => {});

      results.push({ member_id: (m as any).id, status, error: result.error });
    }

    return json({ ok: true, sent, skipped, failed, results });
  } catch (e) {
    return json({ error: (e as Error).message }, 500);
  }
});
