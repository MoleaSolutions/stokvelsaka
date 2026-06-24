// ════════════════════════════════════════════════════════════════
// Stokvelsaka — super-admin allowlist (client)
// Mirrors supabase/functions/_shared/super_admin.ts. This only gates the
// VISIBILITY of operator tools (the email test console). The real
// authority check is enforced server-side in the Edge Functions, so a
// crafted client can never actually send on behalf of a super admin.
// ════════════════════════════════════════════════════════════════

export const SUPER_ADMINS: string[] = ['u12238245@tuks.co.za'];

const ALLOW = new Set(SUPER_ADMINS.map((e) => e.toLowerCase()));

/** True when the given email belongs to a platform super admin. */
export function isSuperAdmin(email?: string | null): boolean {
  return !!email && ALLOW.has(email.toLowerCase());
}
