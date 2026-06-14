import type { Contribution, Deduction, Penalty, Goal } from './types';
import { MONTHS } from './format';

// ── Deterministic forecast from the club's own data ────────────
// "Club growth" = cumulative net cash (collections + penalties paid − withdrawals).
// Past months use actuals; future months project from goals × historical
// collection rate. Designed to degrade gracefully when values are missing.

export interface ForecastPoint {
  period: string;        // 'YYYY-MM'
  label: string;         // 'Jun 26'
  expected: number;      // dues falling due that month
  collected: number;     // actually paid (past) — null-ish for future
  deductions: number;    // withdrawals recorded that month
  cumulativeActual: number | null;   // running balance up to "today"
  cumulativeProjected: number | null; // running projected balance for future
  isFuture: boolean;
}

export interface ForecastResult {
  series: ForecastPoint[];
  collectionRate: number;     // 0..1
  totalExpected: number;
  totalCollected: number;
  outstanding: number;
  currentBalance: number;     // net cash to date
  projectedBalance: number;   // net cash at end of horizon
  growthRate: number;         // projected balance vs current, as a fraction
}

const ym = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
const label = (period: string) => {
  const [y, m] = period.split('-').map(Number);
  return `${MONTHS[m - 1]} ${String(y).slice(2)}`;
};

function monthKey(iso: string) { return ym(new Date(iso)); }

export function buildForecast(
  contributions: Contribution[],
  deductions: Deduction[],
  penalties: Penalty[],
  _goals: Goal[],
  horizonMonths = 6
): ForecastResult {
  const now = new Date();
  const thisMonth = ym(now);

  // group helpers
  const expByMonth = new Map<string, number>();
  const colByMonth = new Map<string, number>();
  const dedByMonth = new Map<string, number>();
  const penByMonth = new Map<string, number>();

  let totalExpected = 0, totalCollected = 0;

  for (const c of contributions) {
    const k = monthKey(c.due_date);
    expByMonth.set(k, (expByMonth.get(k) ?? 0) + Number(c.amount_due || 0));
    colByMonth.set(k, (colByMonth.get(k) ?? 0) + Number(c.amount_paid || 0));
    totalExpected += Number(c.amount_due || 0);
    totalCollected += Number(c.amount_paid || 0);
  }
  for (const d of deductions) {
    const k = monthKey(d.deduction_date);
    dedByMonth.set(k, (dedByMonth.get(k) ?? 0) + Number(d.amount || 0));
  }
  for (const p of penalties) {
    if (p.status === 'paid' && p.resolved_date) {
      const k = monthKey(p.resolved_date);
      penByMonth.set(k, (penByMonth.get(k) ?? 0) + Number(p.amount || 0));
    }
  }

  const collectionRate = totalExpected > 0 ? Math.min(1, totalCollected / totalExpected) : 0;
  const outstanding = Math.max(0, totalExpected - totalCollected);

  // timeline: earliest data month → horizon ahead
  const allKeys = [...expByMonth.keys(), ...dedByMonth.keys(), ...penByMonth.keys()];
  let start = allKeys.length ? allKeys.sort()[0] : thisMonth;
  // walk months
  const series: ForecastPoint[] = [];
  const cursor = new Date(start + '-01T00:00:00');
  const end = new Date(now.getFullYear(), now.getMonth() + horizonMonths, 1);

  // average monthly withdrawal (for projection)
  const dedVals = [...dedByMonth.values()];
  const avgDed = dedVals.length ? dedVals.reduce((a, b) => a + b, 0) / dedVals.length : 0;

  let cumActual = 0;
  let cumProjected = 0;
  let seededProjection = false;

  while (cursor <= end) {
    const period = ym(cursor);
    const expected = expByMonth.get(period) ?? 0;
    const collected = colByMonth.get(period) ?? 0;
    const ded = dedByMonth.get(period) ?? 0;
    const pen = penByMonth.get(period) ?? 0;
    const isFuture = period > thisMonth;

    let cumulativeActual: number | null = null;
    let cumulativeProjected: number | null = null;

    if (!isFuture) {
      cumActual += collected + pen - ded;
      cumulativeActual = Math.round(cumActual);
      cumProjected = cumActual;            // keep projection anchored to actuals
      cumulativeProjected = cumulativeActual; // line is continuous at the join
    } else {
      if (!seededProjection) { cumProjected = cumActual; seededProjection = true; }
      const projCollected = expected * (collectionRate || 1);
      cumProjected += projCollected - avgDed;
      cumulativeProjected = Math.round(cumProjected);
    }

    series.push({
      period, label: label(period), expected: Math.round(expected),
      collected: Math.round(collected), deductions: Math.round(ded),
      cumulativeActual, cumulativeProjected, isFuture,
    });
    cursor.setMonth(cursor.getMonth() + 1);
  }

  const currentBalance = Math.round(cumActual);
  const projectedBalance = Math.round(cumProjected);
  const growthRate = currentBalance > 0 ? (projectedBalance - currentBalance) / currentBalance : 0;

  return {
    series, collectionRate, totalExpected: Math.round(totalExpected),
    totalCollected: Math.round(totalCollected), outstanding: Math.round(outstanding),
    currentBalance, projectedBalance, growthRate,
  };
}

// ── Build the compact JSON payload shared with the AI ──────────
export interface ForecastPayload {
  club: { name: string; currency: string; tier?: string; active_members?: number };
  collection_rate: number;
  totals: { expected: number; collected: number; outstanding: number; current_balance: number; projected_balance_6mo: number };
  monthly: Array<{ period: string; expected: number; collected: number; withdrawals: number; penalties_paid: number }>;
  goals: Array<{ name: string; frequency: string; amount: number }>;
  penalties: { outstanding_count: number; outstanding_amount: number };
}

export function buildForecastPayload(
  meta: { name: string; currency: string; tier?: string; active_members?: number },
  f: ForecastResult,
  contributions: Contribution[],
  deductions: Deduction[],
  penalties: Penalty[],
  goals: Goal[]
): ForecastPayload {
  const dedByMonth = new Map<string, number>();
  for (const d of deductions) {
    const k = monthKey(d.deduction_date);
    dedByMonth.set(k, (dedByMonth.get(k) ?? 0) + Number(d.amount || 0));
  }
  const penPaidByMonth = new Map<string, number>();
  for (const p of penalties) {
    if (p.status === 'paid' && p.resolved_date) {
      const k = monthKey(p.resolved_date);
      penPaidByMonth.set(k, (penPaidByMonth.get(k) ?? 0) + Number(p.amount || 0));
    }
  }
  const monthly = f.series
    .filter((s) => !s.isFuture)
    .map((s) => ({
      period: s.period, expected: s.expected, collected: s.collected,
      withdrawals: dedByMonth.get(s.period) ?? 0, penalties_paid: penPaidByMonth.get(s.period) ?? 0,
    }));

  const outstandingPenalties = penalties.filter((p) => p.status === 'outstanding');

  return {
    club: meta,
    collection_rate: Number(f.collectionRate.toFixed(3)),
    totals: {
      expected: f.totalExpected, collected: f.totalCollected, outstanding: f.outstanding,
      current_balance: f.currentBalance, projected_balance_6mo: f.projectedBalance,
    },
    monthly,
    goals: goals.map((g) => ({ name: g.name, frequency: g.frequency, amount: Number(g.contribution_amount) })),
    penalties: {
      outstanding_count: outstandingPenalties.length,
      outstanding_amount: outstandingPenalties.reduce((a, p) => a + Number(p.amount || 0), 0),
    },
  };
}
