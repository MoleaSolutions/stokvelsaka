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
