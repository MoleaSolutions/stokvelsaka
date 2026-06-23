// ════════════════════════════════════════════════════════════════════════
// Stokvelsaka — invite_member (SELF-CONTAINED build for the Supabase
// Dashboard editor). Paste this whole file as the function's index.ts.
// The shared helpers are inlined here so there are no ../_shared imports.
// (If you use the Supabase CLI instead, deploy supabase/functions/invite_member.)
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

// ── function ─────────────────────────────────────────────────────────────
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  try {
    const url = Deno.env.get('SUPABASE_URL')!;
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const siteUrl = Deno.env.get('SITE_URL') ?? '';
    const redirectTo = siteUrl ? `${siteUrl}/login` : undefined;

    const jwt = (req.headers.get('Authorization') ?? '').replace('Bearer ', '');
    if (!jwt) return json({ error: 'Not authenticated' }, 401);

    const admin = createClient(url, serviceKey, { auth: { persistSession: false } });

    const { data: userData, error: userErr } = await admin.auth.getUser(jwt);
    if (userErr || !userData.user) return json({ error: 'Invalid session' }, 401);
    const callerId = userData.user.id;

    const { email, club_id } = await req.json();
    if (!email || !club_id) return json({ error: 'email and club_id are required' }, 400);

    const { data: adminRow } = await admin
      .from('members').select('id')
      .eq('club_id', club_id).eq('auth_user_id', callerId)
      .eq('role', 'admin').eq('status', 'active').maybeSingle();
    if (!adminRow) return json({ error: 'Only club admins can invite members' }, 403);

    const { data: club } = await admin
      .from('clubs').select('name, notification_settings, default_currency').eq('id', club_id).maybeSingle();
    const settings: NotificationSettings = { ...DEFAULT_SETTINGS, ...(club?.notification_settings ?? {}) };
    const clubName = club?.name ?? 'your stokvel';
    const currency = currencySymbol(club?.default_currency);

    const loopsReady = !!Deno.env.get('LOOPS_API_KEY') && !!Deno.env.get('LOOPS_TID_INVITE');

    if (loopsReady) {
      let actionLink = '';
      let linkErr: string | undefined;

      const invite = await admin.auth.admin.generateLink({
        type: 'invite', email, options: redirectTo ? { redirectTo } : undefined,
      });
      if (!invite.error && invite.data?.properties?.action_link) {
        actionLink = invite.data.properties.action_link;
      } else {
        linkErr = invite.error?.message;
        const magic = await admin.auth.admin.generateLink({
          type: 'magiclink', email, options: redirectTo ? { redirectTo } : undefined,
        });
        if (!magic.error && magic.data?.properties?.action_link) actionLink = magic.data.properties.action_link;
        else linkErr = magic.error?.message ?? linkErr;
      }
      if (!actionLink) return json({ error: linkErr ?? 'Could not generate an invite link' }, 400);

      const result = await routeEmail({
        kind: 'invite', email, settings,
        data: { action_link: actionLink, club_name: clubName, login_url: redirectTo ?? '', currency },
      });

      await admin.from('notification_log').insert({
        club_id, channel: 'email', kind: 'invite', recipient: email,
        status: result.ok ? 'sent' : (result.skipped ? 'skipped' : 'failed'),
        provider_id: result.id ?? null, error: result.ok ? null : (result.error ?? null),
      }).then(() => {}, () => {});

      if (!result.ok && !result.skipped) return json({ error: result.error ?? 'Loops send failed' }, 502);
      return json({ ok: true, via: 'loops' });
    }

    const { error: inviteErr } = await admin.auth.admin.inviteUserByEmail(email, { redirectTo });
    if (inviteErr) {
      const { error: linkErr } = await admin.auth.admin.generateLink({
        type: 'recovery', email, options: redirectTo ? { redirectTo } : undefined,
      });
      if (linkErr) return json({ error: inviteErr.message }, 400);
    }
    return json({ ok: true, via: 'supabase' });
  } catch (e) {
    return json({ error: (e as Error).message }, 500);
  }
});
