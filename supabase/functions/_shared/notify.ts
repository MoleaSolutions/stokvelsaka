// ════════════════════════════════════════════════════════════════
// Stokvelsaka — notification routing
// Decides WHETHER a notification may be sent (per the club's
// notification_settings) and WHICH Loops template to use, then sends.
// SMS is intentionally not wired yet — email-only for now.
// ════════════════════════════════════════════════════════════════
import { sendTransactional, type LoopsResult } from './loops.ts';

export type NotificationKind = 'invite' | 'reminder' | 'overdue' | 'penalty' | 'meeting' | 'meeting_reminder';
export type Channel = 'email' | 'sms';

export interface NotificationSettings {
  email: boolean;
  sms: boolean;
  reminders_days_before: number;
  penalty_notices: boolean;
}

// Loops transactional template ids live in env (set per environment as secrets).
const TEMPLATE_ENV: Record<NotificationKind, string> = {
  invite: 'LOOPS_TID_INVITE',
  reminder: 'LOOPS_TID_REMINDER',
  overdue: 'LOOPS_TID_OVERDUE',
  penalty: 'LOOPS_TID_PENALTY',
  meeting: 'LOOPS_TID_MEETING',
  meeting_reminder: 'LOOPS_TID_MEETING_REMINDER',
};

export function templateIdFor(kind: NotificationKind): string {
  return Deno.env.get(TEMPLATE_ENV[kind]) ?? '';
}

/**
 * Currency symbol for an ISO code (e.g. 'ZAR' → 'R', 'BWP' → 'P'), used for the
 * optional {currency} email variable so templates render the club's currency.
 * Falls back to the code itself if the runtime can't resolve a symbol.
 */
export function currencySymbol(code: string | null | undefined): string {
  const cc = (code ?? 'ZAR').toUpperCase();
  try {
    const parts = new Intl.NumberFormat('en', {
      style: 'currency', currency: cc, currencyDisplay: 'narrowSymbol',
    }).formatToParts(0);
    return parts.find((p) => p.type === 'currency')?.value ?? cc;
  } catch {
    return cc;
  }
}

/**
 * Is this kind permitted over this channel given the club's settings?
 * - SMS is always off for now (coming soon).
 * - Invites always send — a member cannot onboard without the link.
 * - Everything else requires the email toggle; penalty notices also
 *   require the penalty_notices toggle.
 */
export function isAllowed(kind: NotificationKind, channel: Channel, s: NotificationSettings): boolean {
  if (channel === 'sms') return false;
  if (kind === 'invite') return true;
  if (!s.email) return false;
  if (kind === 'penalty') return s.penalty_notices !== false;
  return true;
}

export interface RouteEmailInput {
  kind: NotificationKind;
  email: string;
  settings: NotificationSettings;
  data?: Record<string, unknown>;
}

export type RouteResult = LoopsResult & { skipped?: boolean };

/** Route + send one email notification, honouring the club's settings. */
export async function routeEmail({ kind, email, settings, data = {} }: RouteEmailInput): Promise<RouteResult> {
  if (!email) return { ok: false, skipped: true, error: 'no email on record' };
  if (!isAllowed(kind, 'email', settings)) return { ok: false, skipped: true, error: 'disabled by club settings' };
  const tid = templateIdFor(kind);
  if (!tid) return { ok: false, error: `No Loops template configured for "${kind}" (set ${TEMPLATE_ENV[kind]})` };
  return await sendTransactional(tid, email, data);
}
