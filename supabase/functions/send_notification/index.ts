// ════════════════════════════════════════════════════════════════
// Stokvelsaka — send_notification Edge Function
// Admin-gated, event-driven notifications (penalty notices, meeting
// notices, ad-hoc reminders). Routes each recipient through the club's
// notification_settings + Loops, and records every attempt in
// notification_log.
//
// Body: { club_id, kind, member_ids[], ref_id?, data? }
//
// Deploy:  supabase functions deploy send_notification
// Secrets: LOOPS_API_KEY + the LOOPS_TID_* template ids (see _shared/notify.ts)
// ════════════════════════════════════════════════════════════════
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { cors, json } from '../_shared/http.ts';
import { isSuperAdmin } from '../_shared/super_admin.ts';
import { routeEmail, currencySymbol, templateIdFor, isAllowed, type NotificationKind, type NotificationSettings } from '../_shared/notify.ts';

const DEFAULT_SETTINGS: NotificationSettings = {
  email: true, sms: false, reminders_days_before: 3, penalty_notices: true,
};
const ALLOWED_KINDS: NotificationKind[] = ['penalty', 'meeting', 'meeting_reminder', 'reminder', 'overdue'];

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
    const superAdmin = isSuperAdmin(userData.user.email);

    const { club_id, kind, member_ids, ref_id, data: extra, dry_run } = await req.json();
    if (!club_id || !kind || !Array.isArray(member_ids) || member_ids.length === 0) {
      return json({ error: 'club_id, kind and a non-empty member_ids[] are required' }, 400);
    }
    if (!ALLOWED_KINDS.includes(kind)) return json({ error: `Unsupported kind "${kind}"` }, 400);

    // Authorise: active admin of this club — or a platform super admin (operator).
    if (!superAdmin) {
      const { data: adminRow } = await admin
        .from('members').select('id')
        .eq('club_id', club_id).eq('auth_user_id', callerId)
        .eq('role', 'admin').eq('status', 'active').maybeSingle();
      if (!adminRow) return json({ error: 'Only club admins can send notifications' }, 403);
    }

    // Club context.
    const { data: club } = await admin
      .from('clubs').select('name, notification_settings, default_currency').eq('id', club_id).maybeSingle();
    const settings: NotificationSettings = { ...DEFAULT_SETTINGS, ...(club?.notification_settings ?? {}) };
    const clubName = club?.name ?? 'your stokvel';
    const currency = currencySymbol(club?.default_currency);

    // Recipients (scoped to the club, so member_ids can't reach across tenants).
    const { data: members } = await admin
      .from('members').select('id, first_name, email, status')
      .eq('club_id', club_id).in('id', member_ids);

    // Dry-run: report the routing decision per recipient, send nothing.
    if (dry_run) {
      const tid = templateIdFor(kind);
      const allowed = isAllowed(kind, 'email', settings);
      const preview = (members ?? []).map((m: any) => ({
        member_id: m.id,
        recipient: m.email ?? null,
        would_send: allowed && !!tid && !!Deno.env.get('LOOPS_API_KEY') && !!m.email,
        reason: !m.email ? 'no email on record'
          : !allowed ? 'blocked by club settings'
          : !tid ? `no template (${kind})`
          : !Deno.env.get('LOOPS_API_KEY') ? 'LOOPS_API_KEY not set'
          : 'OK — would deliver',
      }));
      return json({
        ok: true, dry_run: true, kind, club_name: clubName,
        template_id: tid || null, template_configured: !!tid,
        loops_api_key: !!Deno.env.get('LOOPS_API_KEY'), allowed, settings, preview,
      });
    }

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
