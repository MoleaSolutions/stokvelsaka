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

export async function markSetupCompleted(clubId: string): Promise<void> {
  const { error } = await supabase
    .from('clubs')
    .update({ setup_completed: true, setup_completed_at: new Date().toISOString() })
    .eq('id', clubId);
  if (error) throw error;
}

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
