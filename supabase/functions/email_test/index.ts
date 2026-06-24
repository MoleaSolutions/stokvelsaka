// ════════════════════════════════════════════════════════════════
// Stokvelsaka — email_test Edge Function (super-admin only)
// A safe console for exercising every transactional email feature.
//
// Authority: the caller's JWT email MUST be in the super-admin allowlist
// (see _shared/super_admin.ts). No club membership is required.
//
// Actions (POST body):
//   { action: 'config' }
//       → reports which Loops secrets / template ids are configured
//         (booleans only — never leaks secret values).
//   { action: 'logs', limit? }
//       → returns recent notification_log rows (service-role read; the
//         RLS read policy only covers a super admin's own clubs).
//   { action: 'send' | omitted, kind, email, data?, dry_run?, club_id? }
//       → dry_run: resolves the template id + routing decision + merge
//         variables WITHOUT calling Loops (no email, no provider cost).
//       → real:    sends the transactional email via Loops and (when a
//         club_id is supplied) records the attempt in notification_log.
//
// Deploy:  supabase functions deploy email_test
// Secrets: LOOPS_API_KEY + the LOOPS_TID_* ids (see _shared/notify.ts)
// ════════════════════════════════════════════════════════════════
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { cors, json } from '../_shared/http.ts';
import { isSuperAdmin } from '../_shared/super_admin.ts';
import { sendTransactional } from '../_shared/loops.ts';
import {
  templateIdFor, isAllowed, currencySymbol,
  type NotificationKind, type NotificationSettings,
} from '../_shared/notify.ts';

const DEFAULT_SETTINGS: NotificationSettings = {
  email: true, sms: false, reminders_days_before: 3, penalty_notices: true,
};

const KINDS: NotificationKind[] = ['invite', 'reminder', 'overdue', 'penalty', 'meeting', 'meeting_reminder'];

// Mirror of notify.ts' private TEMPLATE_ENV — used by the config probe so the
// console can show, per kind, whether a template id has been wired up.
const TEMPLATE_ENV: Record<NotificationKind, string> = {
  invite: 'LOOPS_TID_INVITE',
  reminder: 'LOOPS_TID_REMINDER',
  overdue: 'LOOPS_TID_OVERDUE',
  penalty: 'LOOPS_TID_PENALTY',
  meeting: 'LOOPS_TID_MEETING',
  meeting_reminder: 'LOOPS_TID_MEETING_REMINDER',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  try {
    const url = Deno.env.get('SUPABASE_URL')!;
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

    // ── Authenticate + authorise (super admin only) ────────────────
    const jwt = (req.headers.get('Authorization') ?? '').replace('Bearer ', '');
    if (!jwt) return json({ error: 'Not authenticated' }, 401);

    const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
    const { data: userData, error: userErr } = await admin.auth.getUser(jwt);
    if (userErr || !userData.user) return json({ error: 'Invalid session' }, 401);

    const callerEmail = userData.user.email ?? '';
    if (!isSuperAdmin(callerEmail)) {
      return json({ error: 'Forbidden — super admin only' }, 403);
    }

    const body = await req.json().catch(() => ({} as Record<string, unknown>));
    const action = (body.action as string) ?? 'send';

    // ── Action: config (health check) ──────────────────────────────
    if (action === 'config') {
      const templates = KINDS.map((k) => ({
        kind: k,
        env: TEMPLATE_ENV[k],
        configured: !!Deno.env.get(TEMPLATE_ENV[k]),
      }));
      return json({
        ok: true,
        loops_api_key: !!Deno.env.get('LOOPS_API_KEY'),
        site_url: !!Deno.env.get('SITE_URL'),
        cron_secret: !!Deno.env.get('CRON_SECRET'),
        templates,
        caller: callerEmail,
      });
    }

    // ── Action: logs (recent delivery audit) ───────────────────────
    if (action === 'logs') {
      const limit = Math.min(Math.max(Number(body.limit ?? 25), 1), 100);
      const { data: rows, error } = await admin
        .from('notification_log')
        .select('id, club_id, member_id, channel, kind, recipient, status, provider_id, error, sent_at')
        .order('sent_at', { ascending: false })
        .limit(limit);
      if (error) return json({ error: error.message }, 500);
      return json({ ok: true, rows: rows ?? [] });
    }

    // ── Action: send (dry-run or real) ─────────────────────────────
    const kind = body.kind as NotificationKind;
    const email = (body.email as string) ?? '';
    const dryRun = body.dry_run !== false; // default to SAFE (dry-run) unless explicitly false
    const clubId = (body.club_id as string) ?? null;
    const extra = (body.data as Record<string, unknown>) ?? {};

    if (!kind || !KINDS.includes(kind)) {
      return json({ error: `kind must be one of: ${KINDS.join(', ')}` }, 400);
    }
    if (!email) return json({ error: 'email is required' }, 400);

    // Resolve club context (settings + currency) when a club is supplied.
    let settings: NotificationSettings = { ...DEFAULT_SETTINGS };
    let clubName = (extra.club_name as string) ?? 'Test Stokvel';
    let currency = currencySymbol((extra.currency as string) ?? 'ZAR');
    if (clubId) {
      const { data: club } = await admin
        .from('clubs').select('name, notification_settings, default_currency').eq('id', clubId).maybeSingle();
      if (club) {
        settings = { ...DEFAULT_SETTINGS, ...((club as any).notification_settings ?? {}) };
        clubName = (club as any).name ?? clubName;
        currency = currencySymbol((club as any).default_currency);
      }
    }

    const tid = templateIdFor(kind);
    const allowed = isAllowed(kind, 'email', settings);
    const data = { club_name: clubName, currency, ...extra };

    // Dry-run: report exactly what WOULD happen, send nothing.
    if (dryRun) {
      return json({
        ok: true,
        dry_run: true,
        kind,
        recipient: email,
        template_env: TEMPLATE_ENV[kind],
        template_id: tid || null,
        template_configured: !!tid,
        loops_api_key: !!Deno.env.get('LOOPS_API_KEY'),
        allowed,
        would_send: allowed && !!tid && !!Deno.env.get('LOOPS_API_KEY'),
        reason: !allowed
          ? 'Blocked by club notification settings'
          : !tid
            ? `No template id configured (${TEMPLATE_ENV[kind]})`
            : !Deno.env.get('LOOPS_API_KEY')
              ? 'LOOPS_API_KEY is not set'
              : 'OK — would deliver',
        settings,
        data,
      });
    }

    // Real send.
    if (!allowed) return json({ ok: false, skipped: true, reason: 'Blocked by club notification settings' });
    if (!tid) return json({ error: `No template id configured for "${kind}" (set ${TEMPLATE_ENV[kind]})` }, 400);

    const result = await sendTransactional(tid, email, data);

    // Best-effort audit when a club context is provided.
    if (clubId) {
      await admin.from('notification_log').insert({
        club_id: clubId, channel: 'email', kind, recipient: email,
        status: result.ok ? 'sent' : 'failed',
        provider_id: result.id ?? null, error: result.ok ? null : (result.error ?? null),
      }).then(() => {}, () => {});
    }

    if (!result.ok) return json({ ok: false, error: result.error ?? 'Loops send failed' }, 502);
    return json({ ok: true, dry_run: false, kind, recipient: email, provider_id: result.id ?? null });
  } catch (e) {
    return json({ error: (e as Error).message }, 500);
  }
});
