// ════════════════════════════════════════════════════════════════
// Stokvelsaka — invite-member Edge Function
// Sends a Supabase verification/invite link to a newly added member so
// they can set a password and join. Uses the service-role key (kept on
// the server) and only proceeds if the caller is an admin of the club.
//
// Deploy:   supabase functions deploy invite-member
// Secrets:  SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are injected
//           automatically by Supabase; set SITE_URL for the redirect.
//             supabase secrets set SITE_URL=https://your-app.vercel.app
// ════════════════════════════════════════════════════════════════
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  try {
    const url = Deno.env.get('SUPABASE_URL')!;
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const siteUrl = Deno.env.get('SITE_URL') ?? '';

    // Caller identity from the forwarded JWT.
    const authHeader = req.headers.get('Authorization') ?? '';
    const jwt = authHeader.replace('Bearer ', '');
    if (!jwt) return json({ error: 'Not authenticated' }, 401);

    const admin = createClient(url, serviceKey, { auth: { persistSession: false } });

    const { data: userData, error: userErr } = await admin.auth.getUser(jwt);
    if (userErr || !userData.user) return json({ error: 'Invalid session' }, 401);
    const callerId = userData.user.id;

    const { email, club_id } = await req.json();
    if (!email || !club_id) return json({ error: 'email and club_id are required' }, 400);

    // Authorise: the caller must be an active admin of this club.
    const { data: adminRow } = await admin
      .from('members')
      .select('id')
      .eq('club_id', club_id)
      .eq('auth_user_id', callerId)
      .eq('role', 'admin')
      .eq('status', 'active')
      .maybeSingle();
    if (!adminRow) return json({ error: 'Only club admins can invite members' }, 403);

    // Send the invite (or a magic verification link if the user already exists).
    const redirectTo = siteUrl ? `${siteUrl}/login` : undefined;
    const { error: inviteErr } = await admin.auth.admin.inviteUserByEmail(email, { redirectTo });

    if (inviteErr) {
      // If they already have an account, fall back to a recovery/verify link.
      const { error: linkErr } = await admin.auth.admin.generateLink({
        type: 'recovery', email, options: redirectTo ? { redirectTo } : undefined,
      });
      if (linkErr) return json({ error: inviteErr.message }, 400);
    }

    return json({ ok: true });
  } catch (e) {
    return json({ error: (e as Error).message }, 500);
  }
});
