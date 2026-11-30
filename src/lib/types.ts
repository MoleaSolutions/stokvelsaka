// ── Domain types (mirror the Supabase schema) ──────────────────

export type AccessRole = 'member' | 'admin';
export type MemberStatus = 'invited' | 'active' | 'suspended' | 'exited';
export type GoalFrequency = 'weekly' | 'monthly' | 'yearly';
export type GoalStatus = 'draft' | 'active' | 'closed';
export type PenaltyType = 'flat' | 'percent' | 'none';
export type ProofMode = 'none' | 'attachment' | 'api';
export type IncrementMode = 'fixed' | 'percent';
export type InterestMethod = 'simple' | 'compound';
export type DocumentType = 'constitution' | 'minutes' | 'policy' | 'financials' | 'other';
export type ContributionStatus = 'pending' | 'partial' | 'paid' | 'late' | 'waived';
export type PaymentMethod = 'eft' | 'ozow' | 'pop' | 'cash' | 'other';
export type PenaltyStatus = 'outstanding' | 'paid' | 'waived';
export type EventStatus = 'planned' | 'unplanned' | 'completed' | 'cancelled';
/** @deprecated Legacy SaaS billing tiers. Kept only for the `club_billing` DB view; not used by the UI. */
export type BillingTier = 'free' | 'standard' | 'pro';

export interface Club {
  id: string;
  name: string;
  slug: string | null;
  logo_url: string | null;
  vision: string | null;
  mission: string | null;
  constitution: string | null;
  bank_account_name: string | null;
  bank_name: string | null;
  bank_account_number: string | null;
  bank_branch_code: string | null;
  default_currency: string;
  active_date: string | null;
  notification_settings: NotificationSettings;
  setup_completed: boolean;
  setup_completed_at: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface NotificationSettings {
  email: boolean;
  sms: boolean;
  reminders_days_before: number;
  penalty_notices: boolean;
}

export interface Member {
  id: string;
  club_id: string;
  auth_user_id: string | null;
  role: AccessRole;
  society_role: string | null;
  first_name: string;
  last_name: string | null;
  email: string | null;
  phone: string | null;
  id_number: string | null;
  status: MemberStatus;
  join_date: string | null;
  exit_date: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface Beneficiary {
  id: string;
  club_id: string;
  member_id: string;
  full_name: string;
  relationship: string | null;
  phone: string | null;
  email: string | null;
  additional_info: string | null;
  created_at: string;
}

export interface Goal {
  id: string;
  club_id: string;
  name: string;
  description: string | null;
  frequency: GoalFrequency;
  contribution_amount: number;
  increment_amount: number;
  increment_period_years: number;
  increment_mode: IncrementMode;       // 'fixed' = R amount, 'percent' = %
  interest_method: InterestMethod;     // 'simple' | 'compound'
  due_day: number | null;
  due_month: number | null;
  start_date: string;
  end_date: string | null;
  penalty_type: PenaltyType;
  penalty_amount: number;
  penalty_grace_days: number;
  proof_mode: ProofMode;
  status: GoalStatus;
  created_at: string;
  updated_at: string;
}

export interface Contribution {
  id: string;
  club_id: string;
  goal_id: string;
  member_id: string;
  period_label: string;
  period_start: string;
  due_date: string;
  amount_due: number;
  amount_paid: number;
  paid_at: string | null;
  is_advance: boolean;
  status: ContributionStatus;
  payment_method: PaymentMethod | null;
  pop_url: string | null;
  pop_uploaded_at: string | null;
  reference: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  // present when reading from v_contribution_status
  balance?: number;
  computed_status?: 'pending' | 'partial' | 'paid' | 'overdue' | 'waived';
  is_overdue?: boolean;
  days_overdue?: number;
}

export interface Penalty {
  id: string;
  club_id: string;
  member_id: string;
  goal_id: string | null;
  contribution_id: string | null;
  reason: string;
  amount: number;
  status: PenaltyStatus;
  incurred_date: string;
  resolved_date: string | null;
  notes: string | null;
  created_at: string;
}

export interface Deduction {
  id: string;
  club_id: string;
  member_id: string | null;
  category: string | null;
  description: string | null;
  amount: number;
  deduction_date: string;
  recorded_by: string | null;
  notes: string | null;
  created_at: string;
}

export interface EventType {
  id: string;
  club_id: string | null;
  name: string;
  icon: string | null;
  color: string | null;
  is_default: boolean;
}

export interface ClubEvent {
  id: string;
  club_id: string;
  event_type_id: string | null;
  title: string;
  description: string | null;
  status: EventStatus;
  event_date: string | null;
  location: string | null;
  beneficiary_member_id: string | null;
  amount_pledged: number | null;
  amount_disbursed: number | null;
  apologies: string[];               // member_ids who sent apologies for this event
  apology_times: Record<string, string>; // member_id → ISO timestamp
  what_went_well: string | null;
  lessons_learned: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface Operation {
  id: string;
  club_id: string;
  title: string;
  meeting_date: string | null;
  meeting_time: string | null;       // 'HH:MM' (24h)
  duration_minutes: number;          // default 60
  location: string | null;
  meeting_link: string | null;       // join URL / details link for reminders
  agenda: string | null;
  attendance: string[];
  apologies: string[];               // member_ids who sent apologies
  apology_times: Record<string, string>; // member_id → ISO timestamp
  minutes: string | null;
  ai_summary: string | null;
  next_meeting_date: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export type ExtensionStatus = 'pending' | 'approved' | 'declined';

export interface ExtensionRequest {
  id: string;
  club_id: string;
  contribution_id: string;
  member_id: string;
  requested_due_date: string;
  reason: string | null;
  status: ExtensionStatus;
  decided_by: string | null;
  decided_at: string | null;
  created_at: string;
}

export interface ClubDocument {
  id: string;
  club_id: string;
  title: string;
  doc_type: DocumentType;
  description: string | null;
  file_url: string | null;
  storage_path: string | null;
  uploaded_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface ClubBilling {
  club_id: string;
  name: string;
  active_members: number;
  tier: BillingTier;
  monthly_price: number;
  currency: string;
}

export interface ClubFinancials {
  club_id: string;
  total_expected: number;
  total_collected: number;
  total_outstanding: number;
  penalties_outstanding: number;
  total_deductions: number;
}

/** A membership joined to its club — what the AuthContext tracks. */
export interface Membership extends Member {
  club: Club;
}
