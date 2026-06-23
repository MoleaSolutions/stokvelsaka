import type { BillingTier } from './types';

// Pricing excludes payment processing. Per club, per month (ZAR).
export interface PricingTier {
  id: BillingTier;
  label: string;
  price: number;
  minMembers: number;
  maxMembers: number | null;
  blurb: string;
}

export const PRICING_TIERS: PricingTier[] = [
  { id: 'free', label: 'Free', price: 0, minMembers: 0, maxMembers: 19, blurb: 'Up to 19 members' },
  { id: 'standard', label: 'Standard', price: 299, minMembers: 20, maxMembers: 40, blurb: '20–40 members' },
  { id: 'pro', label: 'Pro', price: 599, minMembers: 41, maxMembers: null, blurb: '40+ members' },
];

export function tierForMembers(activeMembers: number): PricingTier {
  return (
    PRICING_TIERS.find(
      (t) => activeMembers >= t.minMembers && (t.maxMembers === null || activeMembers <= t.maxMembers)
    ) ?? PRICING_TIERS[0]
  );
}

// ── Currencies (Southern Africa / SADC) ────────────────────────
export interface CurrencyDef { code: string; name: string; country: string; }

/** Southern African / SADC currencies a club can keep its books in. */
export const CURRENCIES: CurrencyDef[] = [
  { code: 'ZAR', name: 'South African Rand', country: 'South Africa' },
  { code: 'NAD', name: 'Namibian Dollar', country: 'Namibia' },
  { code: 'BWP', name: 'Botswana Pula', country: 'Botswana' },
  { code: 'LSL', name: 'Lesotho Loti', country: 'Lesotho' },
  { code: 'SZL', name: 'Eswatini Lilangeni', country: 'Eswatini' },
  { code: 'ZMW', name: 'Zambian Kwacha', country: 'Zambia' },
  { code: 'MWK', name: 'Malawian Kwacha', country: 'Malawi' },
  { code: 'MZN', name: 'Mozambican Metical', country: 'Mozambique' },
  { code: 'AOA', name: 'Angolan Kwanza', country: 'Angola' },
  { code: 'MUR', name: 'Mauritian Rupee', country: 'Mauritius' },
  { code: 'SCR', name: 'Seychellois Rupee', country: 'Seychelles' },
  { code: 'MGA', name: 'Malagasy Ariary', country: 'Madagascar' },
  { code: 'TZS', name: 'Tanzanian Shilling', country: 'Tanzania' },
  { code: 'CDF', name: 'Congolese Franc', country: 'DR Congo' },
  { code: 'USD', name: 'US Dollar', country: 'Zimbabwe / regional' },
];

// The currently active club's currency. Set from AuthContext when the active
// club resolves, so the app-wide money formatter renders the right symbol.
let activeCurrency = 'ZAR';
export function setActiveCurrency(code: string | null | undefined) {
  if (code) activeCurrency = code;
}
export function getActiveCurrency() { return activeCurrency; }

/** Format an amount in a given (or the active) currency. Falls back gracefully. */
export function formatMoney(amount: number | null | undefined, currency?: string): string {
  const code = currency ?? activeCurrency ?? 'ZAR';
  const n = Number(amount ?? 0);
  try {
    return new Intl.NumberFormat('en-ZA', { style: 'currency', currency: code, minimumFractionDigits: 2 }).format(n);
  } catch {
    return `${code} ${n.toLocaleString('en-ZA', { minimumFractionDigits: 2 })}`;
  }
}

/** Always-ZAR formatter — for SaaS subscription/billing amounts (not club money). */
export function formatRand(amount: number | null | undefined): string {
  return formatMoney(amount, 'ZAR');
}

/** Club-money formatter: uses the active club's currency. (Name kept for compatibility.) */
export function formatZAR(amount: number | null | undefined): string {
  return formatMoney(amount);
}

// ── Marketing pricing plans (public /pricing page) ─────────────
// These power the public pricing page ONLY. Live billing is still derived from
// active member count in the `club_billing` Supabase view and the PRICING_TIERS
// array above — update those once the final prices below are confirmed.
export interface PricingPlan {
  id: string;
  name: string;
  /** Member-capacity band, shown as the card eyebrow. */
  band: string;
  /** One-line positioning blurb. */
  blurb: string;
  /** Monthly price in ZAR. 0 = Free, null = not set yet (renders a placeholder). */
  priceZAR: number | null;
  /** Highlight as the recommended plan. */
  popular?: boolean;
  /** Optional promotional free period — applied for with a code. */
  promo?: { label: string };
  /** Feature bullets shown under the price. */
  features: string[];
}

const CORE_FEATURES = [
  'Members, goals, contributions & penalties',
  'Proof-of-payment storage',
  'Analytics & forecasting',
  'Multi-currency club books',
];

export const PRICING_PLANS: PricingPlan[] = [
  {
    id: 'free',
    name: 'Free',
    band: 'Up to 5 members',
    blurb: 'For brand-new or small stokvels finding their feet.',
    priceZAR: 0,
    features: ['Up to 5 active members', ...CORE_FEATURES],
  },
  {
    id: 'tier10',
    name: 'Starter',
    band: 'Up to 10 members',
    blurb: 'For growing clubs that need a little more room.',
    priceZAR: null, // TODO: set monthly price in ZAR
    features: ['Up to 10 active members', ...CORE_FEATURES],
  },
  {
    id: 'tier20',
    name: 'Growth',
    band: 'Up to 20 members',
    blurb: 'Our most popular plan for established stokvels.',
    priceZAR: null, // TODO: set monthly price in ZAR
    popular: true,
    promo: { label: 'Free for 1 year — apply for a code' },
    features: ['Up to 20 active members', ...CORE_FEATURES],
  },
  {
    id: 'tier40',
    name: 'Scale',
    band: 'Up to 40 members',
    blurb: 'For larger societies running multiple goals.',
    priceZAR: null, // TODO: set monthly price in ZAR
    features: ['Up to 40 active members', ...CORE_FEATURES],
  },
  {
    id: 'pro',
    name: 'Pro',
    band: 'Over 40 members',
    blurb: 'For big federations and burial societies at scale.',
    priceZAR: null, // TODO: set monthly price in ZAR
    promo: { label: 'Free for 6 months — apply for a code' },
    features: ['Unlimited active members', ...CORE_FEATURES],
  },
];

// ── Estimated FX rates for the pricing page ────────────────────
// 1 ZAR = <rate> units of the listed currency. ESTIMATES ONLY — every plan is
// billed in ZAR. Snapshot via exchangerate-api.com. NAD/LSL/SZL peg 1:1 to ZAR.
export const FX_UPDATED = 'June 2026';
export const FX_RATES_ZAR: Record<string, number> = {
  ZAR: 1, NAD: 1, LSL: 1, SZL: 1,
  BWP: 0.875, ZMW: 1.086, MWK: 106.3, MZN: 3.885,
  AOA: 57.62, MUR: 2.896, SCR: 0.896, MGA: 258.04,
  TZS: 159.73, CDF: 142.7, USD: 0.0608,
};

/** Currency symbol for a code (e.g. ZAR → "R"), with a graceful fallback. */
export function currencySymbol(code: string): string {
  try {
    const parts = new Intl.NumberFormat('en-ZA', {
      style: 'currency', currency: code, maximumFractionDigits: 0,
    }).formatToParts(0);
    return parts.find((p) => p.type === 'currency')?.value ?? code;
  } catch {
    return code;
  }
}

/** Convert a ZAR amount to `code` using the estimated rate and format it (whole units). */
export function estimateInCurrency(amountZAR: number, code: string): string {
  const rate = FX_RATES_ZAR[code] ?? 1;
  const value = amountZAR * rate;
  try {
    return new Intl.NumberFormat('en-ZA', {
      style: 'currency', currency: code, maximumFractionDigits: 0,
    }).format(value);
  } catch {
    return `${currencySymbol(code)} ${Math.round(value).toLocaleString('en-ZA')}`;
  }
}
