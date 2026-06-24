// ════════════════════════════════════════════════════════════════
// Stokvelsaka — invite_member Edge Function
// Invites a newly added member so they can set a password and join.
//
// Delivery:
//   • If Loops is configured (LOOPS_API_KEY + LOOPS_TID_INVITE), we
//     generate the action link with the service-role key and send it
//     through a Loops transactional email (full control of branding).
//   • Otherwise we fall back to Supabase's built-in invite/recovery
//     email so the app keeps working before Loops is wired up.
//
// Deploy:   supabase functions deploy invite_member
// Secrets:  SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are injected
//           automatically. Also set:
//             supabase secrets set SITE_URL=https://your-app.vercel.app
//             supabase secrets set LOOPS_API_KEY=...
//             supabase secrets set LOOPS_TID_INVITE=...   # Loops template id
// ════════════════════════════════════════════════════════════════
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { cors, json } from '../_shared/http.ts';
import { isSuperAdmin } from '../_shared/super_admin.ts';
import { routeEmail, currencySymbol, templateIdFor, type NotificationSettings } from '../_shared/notify.ts';

const DEFAULT_SETTINGS: NotificationSettings = {
  email: true, sms: false, reminders_days_before: 3, penalty_notices: true,
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  try {
    const url = Deno.env.get('SUPABASE_URL')!;
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const siteUrl = Deno.env.get('SITE_URL') ?? '';
    const redirectTo = siteUrl ? `${siteUrl}/login` : undefined;

    // Caller identity from the forwarded JWT.
    const jwt = (req.headers.get('Authorization') ?? '').replace('Bearer ', '');
    if (!jwt) return json({ error: 'Not authenticated' }, 401);

    const admin = createClient(url, serviceKey, { auth: { persistSession: false } });

    const { data: userData, error: userErr } = await admin.auth.getUser(jwt);
    if (userErr || !userData.user) return json({ error: 'Invalid session' }, 401);
    const callerId = userData.user.id;
    const superAdmin = isSuperAdmin(userData.user.email);

    const { email, club_id, dry_run } = await req.json();
    if (!email || !club_id) return json({ error: 'email and club_id are required' }, 400);

    // Authorise: the caller must be an active admin of this club — or a
    // platform super admin (operator) running the email test console.
    if (!superAdmin) {
      const { data: adminRow } = await admin
        .from('members')
        .select('id')
        .eq('club_id', club_id)
        .eq('auth_user_id', callerId)
        .eq('role', 'admin')
        .eq('status', 'active')
        .maybeSingle();
      if (!adminRow) return json({ error: 'Only club admins can invite members' }, 403);
    }

    // Club context for the email template + routing.
    const { data: club } = await admin
      .from('clubs')
      .select('name, notification_settings, default_currency')
      .eq('id', club_id)
      .maybeSingle();
    const settings: NotificationSettings = { ...DEFAULT_SETTINGS, ...(club?.notification_settings ?? {}) };
    const clubName = club?.name ?? 'your stokvel';
    const currency = currencySymbol(club?.default_currency);

    const loopsReady = !!Deno.env.get('LOOPS_API_KEY') && !!Deno.env.get('LOOPS_TID_INVITE');

    // ── Dry-run: report what WOULD happen, generate/send nothing. ──
    if (dry_run) {
      return json({
        ok: true,
        dry_run: true,
        kind: 'invite',
        recipient: email,
        via: loopsReady ? 'loops' : 'supabase',
        template_env: 'LOOPS_TID_INVITE',
        template_id: templateIdFor('invite') || null,
        template_configured: !!Deno.env.get('LOOPS_TID_INVITE'),
        loops_api_key: !!Deno.env.get('LOOPS_API_KEY'),
        site_url_set: !!siteUrl,
        club_name: clubName,
        currency,
        settings,
      });
    }

    // ── Path A: Loops (preferred) ──────────────────────────────────
    if (loopsReady) {
      // Generate an invite link (creates the user); fall back to a magic
      // link if the address already has an account.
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

      // Best-effort audit (never blocks the response).
      await admin.from('notification_log').insert({
        club_id, channel: 'email', kind: 'invite', recipient: email,
        status: result.ok ? 'sent' : (result.skipped ? 'skipped' : 'failed'),
        provider_id: result.id ?? null, error: result.ok ? null : (result.error ?? null),
      }).then(() => {}, () => {});

      if (!result.ok && !result.skipped) return json({ error: result.error ?? 'Loops send failed' }, 502);
      return json({ ok: true, via: 'loops' });
    }

    // ── Path B: built-in Supabase email (fallback before Loops) ────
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
