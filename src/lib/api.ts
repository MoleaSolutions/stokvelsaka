import { supabase } from './supabaseClient';
import type {
  Member, Beneficiary, Goal, Contribution, Penalty, Deduction,
  ClubEvent, EventType, Operation, ClubFinancials,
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

// ════════════════ Penalties ════════════════
export async function listPenalties(clubId: string): Promise<Penalty[]> {
  const { data, error } = await supabase
    .from('club_penalties').select('*').eq('club_id', clubId).order('incurred_date', { ascending: false });
  if (error) throw error;
  return data as Penalty[];
}
export async function createPenalty(payload: Partial<Penalty> & { club_id: string; member_id: string; amount: number }) {
  const { error } = await supabase.from('club_penalties').insert(payload);
  if (error) throw error;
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

// ════════════════ Financials ════════════════
export async function getFinancials(clubId: string): Promise<ClubFinancials | null> {
  const { data, error } = await supabase
    .from('v_club_financials').select('*').eq('club_id', clubId).maybeSingle();
  if (error) throw error;
  return data as ClubFinancials | null;
}
