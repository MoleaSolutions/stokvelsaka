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

export function formatZAR(amount: number | null | undefined): string {
  const n = Number(amount ?? 0);
  return new Intl.NumberFormat('en-ZA', { style: 'currency', currency: 'ZAR', minimumFractionDigits: 2 }).format(n);
}
