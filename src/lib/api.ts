import { supabase } from './supabaseClient';
import type {
  Member, Beneficiary, Goal, Contribution, Penalty, Deduction,
  ClubEvent, EventType, Operation, ClubFinancials, ClubDocument, ExtensionRequest,
} from './types';

// ════════════════ Members ════════════════
export async function listMembers(clubId: string): Promise<Member[]> {
  const { data, error } = await supabase
    .from('members').select('*').eq('club_id', clubId).order('created_at');
  if (error) throw error;
  return data as Member[];
}

export async function createMember(payload: Partial<Member> & { club_id: string; first_name: string }) {
  const { data, error } = await supabase.from('members').insert(payload).select().single();
  if (error) throw error;
  return data as Member;
}
/**
 * Invite a newly added member to join. Calls the `invite_member` Edge Function
 * (service-role, admin-gated) which delivers the link via Loops when configured,
 * and falls back to Supabase's built-in email otherwise. The admin's session is
 * untouched; link_pending_memberships() attaches the membership by email on first
 * sign-in. Never throws, so member creation still succeeds even if the email fails.
 */
export async function sendMemberInvite(email: string, clubId?: string): Promise<{ ok: boolean; message: string }> {
  try {
    if (!clubId) return { ok: false, message: 'Missing club — could not send invite.' };
    const { data, error } = await supabase.functions.invoke('invite_member', {
      body: { email, club_id: clubId },
    });
    if (error) {
      // Surface the function's own JSON error message when available.
      const ctx = (error as any)?.context;
      if (ctx && typeof ctx.json === 'function') {
        const j = await ctx.json().catch(() => null);
        if (j?.error) return { ok: false, message: j.error };
      }
      return { ok: false, message: error.message };
    }
    if (data?.error) return { ok: false, message: data.error };
    return { ok: true, message: 'Invitation sent' };
  } catch (e: any) {
    return { ok: false, message: e?.message ?? 'Invite email could not be sent.' };
  }
}

/**
 * Fire a notification through the `send_notification` Edge Function
 * (admin-gated; routes via the club's notification_settings + Loops).
 * Best-effort by design — callers should not block their happy path on it.
 */
export interface NotifyResult { ok: boolean; sent: number; skipped: number; failed: number }

export async function notify(input: {
  club_id: string;
  kind: 'penalty' | 'meeting' | 'meeting_reminder' | 'reminder' | 'overdue';
  member_ids: string[];
  ref_id?: string;
  data?: Record<string, unknown>;
}): Promise<NotifyResult> {
  const { data, error } = await supabase.functions.invoke('send_notification', { body: input });
  if (error) throw error;
  return data as NotifyResult;
}

// ════════════════ Email test console (super admin only) ════════════════
// These call the Edge Functions that enforce the super-admin allowlist
// server-side. `unwrap` surfaces the function's own JSON error message,
// which Supabase otherwise hides behind a generic FunctionsHttpError.

export type EmailKind = 'invite' | 'reminder' | 'overdue' | 'penalty' | 'meeting' | 'meeting_reminder';

async function unwrap<T = any>(fn: string, body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke(fn, { body });
  if (error) {
    const ctx = (error as any)?.context;
    if (ctx && typeof ctx.json === 'function') {
      const j = await ctx.json().catch(() => null);
      if (j?.error) throw new Error(j.error);
    }
    throw new Error(error.message);
  }
  if ((data as any)?.error) throw new Error((data as any).error);
  return data as T;
}

/**
 * Probe Loops / secret configuration without a dedicated function.
 * An invite dry-run already reports LOOPS_API_KEY, SITE_URL and the invite
 * template id, so we reuse it as a lightweight health check.
 */
export async function probeEmailConfig(clubId: string) {
  return unwrap('invite_member', { email: 'probe@example.com', club_id: clubId, dry_run: true });
}

/** Recent notification_log rows (direct read; RLS scopes to the admin's clubs). */
export async function listNotificationLog(limit = 25) {
  const { data, error } = await supabase
    .from('notification_log')
    .select('id, club_id, member_id, channel, kind, recipient, status, provider_id, error, sent_at')
    .order('sent_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? []) as any[];
}

/** Test the real invite flow (link generation + Loops) — dry-run by default. */
export async function testInvite(input: { email: string; club_id: string; dry_run?: boolean }) {
  return unwrap('invite_member', { dry_run: true, ...input });
}

/** Test the admin send_notification path against real club members. */
export async function testNotification(input: {
  club_id: string;
  kind: Exclude<EmailKind, 'invite'>;
  member_ids: string[];
  data?: Record<string, unknown>;
  dry_run?: boolean;
}) {
  return unwrap('send_notification', { dry_run: true, ...input });
}

/** Trigger the scheduled reminder sweep (dry-run by default). */
export async function runReminderSweep(dry_run = true) {
  return unwrap('send_reminder', { dry_run });
}

export async function updateMember(id: string, patch: Partial<Member>) {
  const { error } = await supabase.from('members').update(patch).eq('id', id);
  if (error) throw error;
}
export async function deleteMember(id: string) {
  const { error } = await supabase.from('members').delete().eq('id', id);
  if (error) throw error;
}

// ════════════════ Beneficiaries ════════════════
export async function listBeneficiaries(clubId: string, memberId?: string): Promise<Beneficiary[]> {
  let q = supabase.from('member_beneficiaries').select('*').eq('club_id', clubId);
  if (memberId) q = q.eq('member_id', memberId);
  const { data, error } = await q.order('created_at');
  if (error) throw error;
  return data as Beneficiary[];
}
export async function upsertBeneficiary(payload: Partial<Beneficiary> & { club_id: string; member_id: string; full_name: string }) {
  const { error } = await supabase.from('member_beneficiaries').upsert(payload);
  if (error) throw error;
}
export async function deleteBeneficiary(id: string) {
  const { error } = await supabase.from('member_beneficiaries').delete().eq('id', id);
  if (error) throw error;
}

// ════════════════ Goals ════════════════
export async function listGoals(clubId: string): Promise<Goal[]> {
  const { data, error } = await supabase
    .from('club_goals').select('*').eq('club_id', clubId).order('created_at', { ascending: false });
  if (error) throw error;
  return data as Goal[];
}
export async function createGoal(payload: Partial<Goal> & { club_id: string; name: string; frequency: string }) {
  const { data, error } = await supabase.from('club_goals').insert(payload).select().single();
  if (error) throw error;
  return data as Goal;
}
export async function updateGoal(id: string, patch: Partial<Goal>) {
  const { error } = await supabase.from('club_goals').update(patch).eq('id', id);
  if (error) throw error;
}
export async function deleteGoal(id: string) {
  const { error } = await supabase.from('club_goals').delete().eq('id', id);
  if (error) throw error;
}
/** Generate per-member dues from a goal (idempotent). Returns rows created. */
export async function generateContributions(goalId: string): Promise<number> {
  const { data, error } = await supabase.rpc('generate_contributions', { p_goal_id: goalId });
  if (error) throw error;
  return data as number;
}

// ════════════════ Contributions ════════════════
export interface ContributionFilter { goalId?: string; memberId?: string; status?: string; }

export async function listContributions(clubId: string, f: ContributionFilter = {}): Promise<Contribution[]> {
  let q = supabase.from('v_contribution_status').select('*').eq('club_id', clubId);
  if (f.goalId) q = q.eq('goal_id', f.goalId);
  if (f.memberId) q = q.eq('member_id', f.memberId);
  const { data, error } = await q.order('due_date', { ascending: false });
  if (error) throw error;
  let rows = data as Contribution[];
  if (f.status) rows = rows.filter((r) => (r.computed_status ?? r.status) === f.status);
  return rows;
}

/** Record (or top up) a payment; recomputes status + advance flag. */
export async function recordPayment(c: Contribution, input: {
  amount: number; payment_method?: string; reference?: string; paid_at?: string; notes?: string;
}) {
  const newPaid = Number(c.amount_paid) + Number(input.amount);
  const status =
    c.amount_due > 0 && newPaid >= c.amount_due ? 'paid' : newPaid > 0 ? 'partial' : 'pending';
  const isAdvance = new Date(c.due_date) > new Date();
  const { error } = await supabase.from('club_contributions').update({
    amount_paid: newPaid,
    status,
    is_advance: isAdvance,
    paid_at: status === 'paid' ? (input.paid_at ?? new Date().toISOString()) : c.paid_at,
    payment_method: input.payment_method ?? c.payment_method,
    reference: input.reference ?? c.reference,
    notes: input.notes ?? c.notes,
  }).eq('id', c.id);
  if (error) throw error;
}

export async function waiveContribution(id: string) {
  const { error } = await supabase.from('club_contributions').update({ status: 'waived' }).eq('id', id);
  if (error) throw error;
}

/** Upload a proof-of-payment file → pops/<club>/<contribution>/<file>, store path. */
export async function uploadProofOfPayment(c: Contribution, file: File): Promise<string> {
  const path = `${c.club_id}/${c.id}/${Date.now()}-${file.name}`;
  const { error: upErr } = await supabase.storage.from('pops').upload(path, file, { upsert: true });
  if (upErr) throw upErr;
  const { error } = await supabase.from('club_contributions').update({
    pop_url: path, pop_uploaded_at: new Date().toISOString(), payment_method: 'pop',
  }).eq('id', c.id);
  if (error) throw error;
  return path;
}
export async function getProofUrl(path: string): Promise<string | null> {
  const { data, error } = await supabase.storage.from('pops').createSignedUrl(path, 3600);
  if (error) return null;
  return data.signedUrl;
}

export async function applyPenalties(clubId: string): Promise<number> {
  const { data, error } = await supabase.rpc('apply_penalties', { p_club_id: clubId });
  if (error) throw error;
  return data as number;
}

// ════════════════ Extension requests ════════════════
export async function listExtensionRequests(clubId: string, memberId?: string): Promise<ExtensionRequest[]> {
  let q = supabase.from('club_extension_requests').select('*').eq('club_id', clubId);
  if (memberId) q = q.eq('member_id', memberId);
  const { data, error } = await q.order('created_at', { ascending: false });
  if (error) throw error;
  return data as ExtensionRequest[];
}
export async function requestExtension(payload: {
  club_id: string; contribution_id: string; member_id: string; requested_due_date: string; reason?: string;
}) {
  // upsert so a member can revise a still-pending request on the same contribution
  const { error } = await supabase.from('club_extension_requests')
    .upsert({ ...payload, status: 'pending', decided_by: null, decided_at: null }, { onConflict: 'contribution_id' });
  if (error) throw error;
}
export async function decideExtension(id: string, status: 'approved' | 'declined', decidedBy: string) {
  const { error } = await supabase.from('club_extension_requests')
    .update({ status, decided_by: decidedBy, decided_at: new Date().toISOString() })
    .eq('id', id);
  if (error) throw error;
}

// ════════════════ Penalties ════════════════
export async function listPenalties(clubId: string): Promise<Penalty[]> {
  const { data, error } = await supabase
    .from('club_penalties').select('*').eq('club_id', clubId).order('incurred_date', { ascending: false });
  if (error) throw error;
  return data as Penalty[];
}
export async function createPenalty(payload: Partial<Penalty> & { club_id: string; member_id: string; amount: number }) {
  const { data, error } = await supabase.from('club_penalties').insert(payload).select().single();
  if (error) throw error;
  return data as Penalty;
}
export async function updatePenalty(id: string, patch: Partial<Penalty>) {
  const { error } = await supabase.from('club_penalties').update(patch).eq('id', id);
  if (error) throw error;
}

// ════════════════ Deductions ════════════════
export async function listDeductions(clubId: string): Promise<Deduction[]> {
  const { data, error } = await supabase
    .from('club_deductions').select('*').eq('club_id', clubId).order('deduction_date', { ascending: false });
  if (error) throw error;
  return data as Deduction[];
}
export async function createDeduction(payload: Partial<Deduction> & { club_id: string; amount: number }) {
  const { error } = await supabase.from('club_deductions').insert(payload);
  if (error) throw error;
}
export async function updateDeduction(id: string, patch: Partial<Deduction>) {
  const { error } = await supabase.from('club_deductions').update(patch).eq('id', id);
  if (error) throw error;
}
export async function deleteDeduction(id: string) {
  const { error } = await supabase.from('club_deductions').delete().eq('id', id);
  if (error) throw error;
}

// ════════════════ Events ════════════════
export async function listEventTypes(clubId: string): Promise<EventType[]> {
  const { data, error } = await supabase
    .from('club_event_types').select('*').or(`club_id.is.null,club_id.eq.${clubId}`).order('name');
  if (error) throw error;
  return data as EventType[];
}
export async function listEvents(clubId: string): Promise<ClubEvent[]> {
  const { data, error } = await supabase
    .from('club_events').select('*').eq('club_id', clubId).order('event_date', { ascending: false, nullsFirst: false });
  if (error) throw error;
  return data as ClubEvent[];
}
export async function createEvent(payload: Partial<ClubEvent> & { club_id: string; title: string }) {
  const { error } = await supabase.from('club_events').insert(payload);
  if (error) throw error;
}
export async function updateEvent(id: string, patch: Partial<ClubEvent>) {
  const { error } = await supabase.from('club_events').update(patch).eq('id', id);
  if (error) throw error;
}
export async function deleteEvent(id: string) {
  const { error } = await supabase.from('club_events').delete().eq('id', id);
  if (error) throw error;
}
/** Member self-service: add/remove the current member from an event's apologies. */
export async function toggleEventApology(eventId: string): Promise<ClubEvent> {
  const { data, error } = await supabase.rpc('toggle_event_apology', { p_event_id: eventId });
  if (error) throw error;
  return data as ClubEvent;
}

// ════════════════ Operations (meetings) ════════════════
export async function listOperations(clubId: string): Promise<Operation[]> {
  const { data, error } = await supabase
    .from('club_operations').select('*').eq('club_id', clubId).order('meeting_date', { ascending: false, nullsFirst: false });
  if (error) throw error;
  return data as Operation[];
}
export async function createOperation(payload: Partial<Operation> & { club_id: string }) {
  const { data, error } = await supabase.from('club_operations').insert(payload).select().single();
  if (error) throw error;
  return data as Operation;
}
export async function updateOperation(id: string, patch: Partial<Operation>) {
  const { error } = await supabase.from('club_operations').update(patch).eq('id', id);
  if (error) throw error;
}
export async function deleteOperation(id: string) {
  const { error } = await supabase.from('club_operations').delete().eq('id', id);
  if (error) throw error;
}
/** Member self-service: add/remove the current member from a meeting's apologies. */
export async function toggleApology(operationId: string): Promise<Operation> {
  const { data, error } = await supabase.rpc('toggle_apology', { p_operation_id: operationId });
  if (error) throw error;
  return data as Operation;
}

// ════════════════ Documents ════════════════
export async function listDocuments(clubId: string): Promise<ClubDocument[]> {
  const { data, error } = await supabase
    .from('club_documents').select('*').eq('club_id', clubId).order('created_at', { ascending: false });
  if (error) throw error;
  return data as ClubDocument[];
}
export async function createDocument(payload: Partial<ClubDocument> & { club_id: string; title: string }) {
  const { error } = await supabase.from('club_documents').insert(payload);
  if (error) throw error;
}
export async function updateDocument(id: string, patch: Partial<ClubDocument>) {
  const { error } = await supabase.from('club_documents').update(patch).eq('id', id);
  if (error) throw error;
}
export async function deleteDocument(id: string) {
  const { error } = await supabase.from('club_documents').delete().eq('id', id);
  if (error) throw error;
}
/** Upload a document file → club-docs/<club>/<file>, return its storage path. */
export async function uploadClubDocument(clubId: string, file: File): Promise<string> {
  const path = `${clubId}/${Date.now()}-${file.name}`;
  const { error } = await supabase.storage.from('club-docs').upload(path, file, { upsert: true });
  if (error) throw error;
  return path;
}
export async function getDocumentUrl(path: string): Promise<string | null> {
  const { data, error } = await supabase.storage.from('club-docs').createSignedUrl(path, 3600);
  if (error) return null;
  return data.signedUrl;
}

// ════════════════ Financials ════════════════
export async function getFinancials(clubId: string): Promise<ClubFinancials | null> {
  const { data, error } = await supabase
    .from('v_club_financials').select('*').eq('club_id', clubId).maybeSingle();
  if (error) throw error;
  return data as ClubFinancials | null;
}
