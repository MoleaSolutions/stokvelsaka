import { supabase } from './supabaseClient';
import type { Club, Membership, ClubBilling } from './types';

/**
 * Attach any pending (invited-by-email) memberships to the signed-in user,
 * then return all of their active memberships joined to the club.
 * This is the multi-tenant equivalent of zama's getUserOrganization().
 */
export async function getMyMemberships(): Promise<Membership[]> {
  // Link invites first (admins invite by email before the person signs up).
  await supabase.rpc('link_pending_memberships');

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];

  const { data, error } = await supabase
    .from('members')
    .select('*, club:clubs(*)')
    .eq('auth_user_id', user.id)
    .eq('status', 'active')
    .order('created_at', { ascending: true });

  if (error) {
    console.error('getMyMemberships error:', error);
    return [];
  }
  return (data ?? []) as unknown as Membership[];
}

/** Create a club; the caller becomes its admin (atomic RPC). */
export async function createClub(input: {
  name: string;
  currency?: string;
  vision?: string;
  mission?: string;
}): Promise<Club> {
  const { data, error } = await supabase.rpc('create_club', {
    p_name: input.name,
    p_currency: input.currency ?? 'ZAR',
    p_vision: input.vision ?? null,
    p_mission: input.mission ?? null,
  });
  if (error) throw error;
  return data as Club;
}

export async function updateClub(clubId: string, patch: Partial<Club>): Promise<void> {
  const { error } = await supabase.from('clubs').update(patch).eq('id', clubId);
  if (error) throw error;
}

const LOGO_BUCKET = 'club-logos';
const MAX_LOGO_BYTES = 2 * 1024 * 1024; // keep in sync with the bucket's file_size_limit (0011)
const LOGO_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'];

/**
 * Upload a club logo to the public `club-logos` bucket (path: <club_id>/<file>),
 * persist its public URL on the club, and return that URL.
 * Writes are gated to club admins by storage RLS (see migration 0011).
 */
export async function uploadClubLogo(clubId: string, file: File): Promise<string> {
  if (!LOGO_TYPES.includes(file.type)) {
    throw new Error('Logo must be a PNG, JPG, WEBP or SVG image.');
  }
  if (file.size > MAX_LOGO_BYTES) {
    throw new Error('Logo must be 2 MB or smaller.');
  }

  const ext = (file.name.split('.').pop() || 'png').toLowerCase();
  // Timestamped name so the public URL changes on replace (busts any CDN/browser cache).
  const path = `${clubId}/logo-${Date.now()}.${ext}`;

  const { error: upErr } = await supabase.storage
    .from(LOGO_BUCKET)
    .upload(path, file, { upsert: true, contentType: file.type, cacheControl: '3600' });
  if (upErr) throw upErr;

  const { data } = supabase.storage.from(LOGO_BUCKET).getPublicUrl(path);
  const url = data.publicUrl;
  await updateClub(clubId, { logo_url: url } as Partial<Club>);
  return url;
}

/** Remove the stored logo object (best-effort) and clear the club's logo_url. */
export async function removeClubLogo(clubId: string, currentUrl: string | null): Promise<void> {
  const marker = `/${LOGO_BUCKET}/`;
  if (currentUrl && currentUrl.includes(marker)) {
    const objectPath = currentUrl.slice(currentUrl.indexOf(marker) + marker.length).split('?')[0];
    // Ignore storage errors here — clearing the column is what matters to the UI.
    await supabase.storage.from(LOGO_BUCKET).remove([objectPath]).catch(() => {});
  }
  await updateClub(clubId, { logo_url: null } as Partial<Club>);
}

export async function markSetupCompleted(clubId: string): Promise<void> {
  const { error } = await supabase
    .from('clubs')
    .update({ setup_completed: true, setup_completed_at: new Date().toISOString() })
    .eq('id', clubId);
  if (error) throw error;
}

/** @deprecated Legacy: reads the `club_billing` view. Unused by the UI; retained until dependencies are fully retired. */
export async function getClubBilling(clubId: string): Promise<ClubBilling | null> {
  const { data, error } = await supabase
    .from('club_billing')
    .select('*')
    .eq('club_id', clubId)
    .single();
  if (error) {
    console.error('getClubBilling error:', error);
    return null;
  }
  return data as ClubBilling;
}
