// ════════════════════════════════════════════════════════════════
// Stokvelsaka — super-admin allowlist (Edge Functions)
// A small, hardcoded set of platform operators who may use the email
// test console and exercise notification features across any club.
//
// Hardcoded by design (no DB migration). The default can be extended
// per-environment via the SUPER_ADMIN_EMAILS secret (comma-separated),
// e.g.  supabase secrets set SUPER_ADMIN_EMAILS="u12238245@tuks.co.za,ops@example.com"
// ════════════════════════════════════════════════════════════════

const DEFAULT_SUPER_ADMINS = 'u12238245@tuks.co.za';

export const SUPER_ADMIN_EMAILS: Set<string> = new Set(
  (Deno.env.get('SUPER_ADMIN_EMAILS') ?? DEFAULT_SUPER_ADMINS)
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean),
);

/** True when the given email belongs to a platform super admin. */
export function isSuperAdmin(email?: string | null): boolean {
  return !!email && SUPER_ADMIN_EMAILS.has(email.toLowerCase());
}
