import type { Contribution, Deduction, Penalty } from './types';
import { MONTHS } from './format';

/**
 * Stokvel analytics engine — deterministic statistical models implemented in
 * pure TypeScript so the dashboard works with no external API. Each model maps
 * to a KPA/KPI in the analytics spec: trend forecasting, time-series, behaviour
 * probability, risk simulation, SPC, regression, volatility, decomposition and
 * naive baselines.
 */

const ym = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
const monthKey = (iso: string) => ym(new Date(iso));
export const monthLabel = (period: string) => {
  const [y, m] = period.split('-').map(Number);
  return `${MONTHS[m - 1]} ${String(y).slice(2)}`;
};

export interface MonthPoint {
  period: string;
  label: string;
  expected: number;
  collected: number;
  deductions: number;
  net: number;        // collected − deductions
  monthIndex: number; // 0..11 (for seasonality)
}

/** Build a continuous monthly series from the club's ledger (no gaps). */
export function monthlySeries(
  contributions: Contribution[],
  deductions: Deduction[],
): MonthPoint[] {
  const exp = new Map<string, number>();
  const col = new Map<string, number>();
  const ded = new Map<string, number>();

  for (const c of contributions) {
    const k = monthKey(c.due_date);
    exp.set(k, (exp.get(k) ?? 0) + Number(c.amount_due || 0));
    col.set(k, (col.get(k) ?? 0) + Number(c.amount_paid || 0));
  }
  for (const d of deductions) {
    const k = monthKey(d.deduction_date);
    ded.set(k, (ded.get(k) ?? 0) + Number(d.amount || 0));
  }

  const keys = [...new Set([...exp.keys(), ...col.keys(), ...ded.keys()])].sort();
  if (keys.length === 0) return [];

  const start = new Date(keys[0] + '-01T00:00:00');
  const end = new Date(keys[keys.length - 1] + '-01T00:00:00');
  const out: MonthPoint[] = [];
  const cur = new Date(start);
  while (cur <= end) {
    const period = ym(cur);
    const collected = Math.round(col.get(period) ?? 0);
    const dedv = Math.round(ded.get(period) ?? 0);
    out.push({
      period, label: monthLabel(period),
      expected: Math.round(exp.get(period) ?? 0),
      collected, deductions: dedv, net: collected - dedv,
      monthIndex: cur.getMonth(),
    });
    cur.setMonth(cur.getMonth() + 1);
  }
  return out;
}

// ── Descriptive stats ──────────────────────────────────────────
export const mean = (xs: number[]) => xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0;
export function variance(xs: number[]) {
  if (xs.length < 2) return 0;
  const m = mean(xs);
  return xs.reduce((a, b) => a + (b - m) ** 2, 0) / (xs.length - 1);
}
export const stdDev = (xs: number[]) => Math.sqrt(variance(xs));
export function zScores(xs: number[]): number[] {
  const m = mean(xs); const s = stdDev(xs);
  return xs.map((x) => (s === 0 ? 0 : (x - m) / s));
}
/** Coefficient of variation as a 0..1 stability/volatility index. */
export function volatilityIndex(xs: number[]) {
  const m = mean(xs);
  return m === 0 ? 0 : stdDev(xs) / Math.abs(m);
}

// ── Trend forecasting: moving averages & smoothing ─────────────
export function simpleMovingAverage(xs: number[], window = 3): (number | null)[] {
  return xs.map((_, i) => {
    if (i < window - 1) return null;
    return mean(xs.slice(i - window + 1, i + 1));
  });
}
export function weightedMovingAverage(xs: number[], window = 3): (number | null)[] {
  const weights = Array.from({ length: window }, (_, i) => i + 1); // 1..window, recent heaviest
  const wsum = weights.reduce((a, b) => a + b, 0);
  return xs.map((_, i) => {
    if (i < window - 1) return null;
    const slice = xs.slice(i - window + 1, i + 1);
    return slice.reduce((a, v, j) => a + v * weights[j], 0) / wsum;
  });
}
/** Single exponential smoothing. */
export function exponentialSmoothing(xs: number[], alpha = 0.5): number[] {
  if (xs.length === 0) return [];
  const out = [xs[0]];
  for (let i = 1; i < xs.length; i++) out.push(alpha * xs[i] + (1 - alpha) * out[i - 1]);
  return out;
}
/** Holt's linear trend (double exponential) — level + trend, with forecast. */
export function holtLinear(xs: number[], alpha = 0.5, beta = 0.3, horizon = 6) {
  if (xs.length < 2) {
    const last = xs[xs.length - 1] ?? 0;
    return { fitted: [...xs], forecast: Array(horizon).fill(last) };
  }
  let level = xs[0];
  let trend = xs[1] - xs[0];
  const fitted: number[] = [xs[0]];
  for (let i = 1; i < xs.length; i++) {
    const prevLevel = level;
    level = alpha * xs[i] + (1 - alpha) * (level + trend);
    trend = beta * (level - prevLevel) + (1 - beta) * trend;
    fitted.push(level);
  }
  const forecast = Array.from({ length: horizon }, (_, h) => Math.max(0, level + (h + 1) * trend));
  return { fitted, forecast };
}

/** Naive baseline: tomorrow = today. */
export function naiveForecast(xs: number[], horizon = 6): number[] {
  const last = xs[xs.length - 1] ?? 0;
  return Array(horizon).fill(last);
}

// ── Regression ─────────────────────────────────────────────────
export interface Regression {
  slope: number; intercept: number; r2: number;
  predict: (x: number) => number;
}
export function linearRegression(ys: number[]): Regression {
  const n = ys.length;
  if (n < 2) return { slope: 0, intercept: ys[0] ?? 0, r2: 0, predict: () => ys[0] ?? 0 };
  const xs = ys.map((_, i) => i);
  const mx = mean(xs); const my = mean(ys);
  let num = 0, den = 0;
  for (let i = 0; i < n; i++) { num += (xs[i] - mx) * (ys[i] - my); den += (xs[i] - mx) ** 2; }
  const slope = den === 0 ? 0 : num / den;
  const intercept = my - slope * mx;
  const predict = (x: number) => slope * x + intercept;
  let ssRes = 0, ssTot = 0;
  for (let i = 0; i < n; i++) { ssRes += (ys[i] - predict(i)) ** 2; ssTot += (ys[i] - my) ** 2; }
  const r2 = ssTot === 0 ? 0 : 1 - ssRes / ssTot;
  return { slope, intercept, r2, predict };
}

// ── Forecast accuracy ──────────────────────────────────────────
/** Mean Absolute Percentage Error between fitted and actual (0..1+, lower better). */
export function mape(actual: number[], fitted: (number | null)[]): number {
  const pairs = actual.map((a, i) => [a, fitted[i]] as const)
    .filter(([a, f]) => f != null && a !== 0);
  if (pairs.length === 0) return 0;
  return mean(pairs.map(([a, f]) => Math.abs((a - (f as number)) / a)));
}

// ── Decomposition (trend + seasonal + residual) ────────────────
export interface Decomposition {
  trend: (number | null)[];
  seasonal: number[];
  residual: (number | null)[];
  seasonalStrength: number; // 0..1
}
export function decompose(points: MonthPoint[], series: number[]): Decomposition {
  const window = Math.min(3, series.length);
  const trend = simpleMovingAverage(series, Math.max(2, window));
  // seasonal: average detrended value per calendar month
  const byMonth = new Map<number, number[]>();
  series.forEach((v, i) => {
    const t = trend[i];
    if (t == null) return;
    const arr = byMonth.get(points[i].monthIndex) ?? [];
    arr.push(v - t);
    byMonth.set(points[i].monthIndex, arr);
  });
  const seasonal = series.map((_, i) => mean(byMonth.get(points[i].monthIndex) ?? [0]));
  const residual = series.map((v, i) => (trend[i] == null ? null : v - (trend[i] as number) - seasonal[i]));
  const resVals = residual.filter((r): r is number => r != null);
  const seasonalStrength = variance(series) === 0 ? 0
    : Math.max(0, Math.min(1, 1 - variance(resVals) / variance(series)));
  return { trend, seasonal, residual, seasonalStrength };
}

// ── Behavioural probability (defaults / late payments) ─────────
export interface BehaviourModel {
  defaultProbability: number;  // P(a due contribution is unpaid)
  latePaymentRate: number;     // share of due rows paid late / overdue
  onTimeRate: number;
  transitionOnTimeToLate: number; // simple Markov transition estimate
}
export function behaviourModel(contributions: Contribution[]): BehaviourModel {
  const due = contributions.filter((c) => Number(c.amount_due) > 0);
  if (due.length === 0) return { defaultProbability: 0, latePaymentRate: 0, onTimeRate: 1, transitionOnTimeToLate: 0 };
  const status = (c: Contribution) => c.computed_status ?? c.status;
  const unpaid = due.filter((c) => ['pending', 'overdue', 'late'].includes(status(c))).length;
  const late = due.filter((c) => ['late', 'overdue'].includes(status(c))).length;
  const paid = due.filter((c) => status(c) === 'paid').length;

  // crude per-member Markov: among members, P(on-time period followed by a late one)
  const byMember = new Map<string, Contribution[]>();
  for (const c of due) {
    const arr = byMember.get(c.member_id) ?? [];
    arr.push(c); byMember.set(c.member_id, arr);
  }
  let onTime = 0, onTimeToLate = 0;
  for (const arr of byMember.values()) {
    const sorted = [...arr].sort((a, b) => a.due_date.localeCompare(b.due_date));
    for (let i = 0; i < sorted.length - 1; i++) {
      const cur = status(sorted[i]); const nxt = status(sorted[i + 1]);
      if (cur === 'paid') { onTime++; if (['late', 'overdue'].includes(nxt)) onTimeToLate++; }
    }
  }
  return {
    defaultProbability: unpaid / due.length,
    latePaymentRate: late / due.length,
    onTimeRate: paid / due.length,
    transitionOnTimeToLate: onTime === 0 ? 0 : onTimeToLate / onTime,
  };
}

// ── Monte Carlo risk simulation ────────────────────────────────
export interface MonteCarlo {
  p10: number; p50: number; p90: number;
  probShortfall: number;  // P(balance < 0) over horizon
  ciWidth: number;        // p90 − p10
  paths: number[][];      // a few sample paths for charting
}
/** Simulate net monthly cash with normal noise around the mean. */
export function monteCarlo(
  monthlyNet: number[], startBalance: number, horizon = 6, runs = 1000,
): MonteCarlo {
  const mu = mean(monthlyNet);
  const sigma = stdDev(monthlyNet) || Math.abs(mu) * 0.2 || 1;
  // Box–Muller for a normal sample
  const randn = () => {
    let u = 0, v = 0;
    while (u === 0) u = Math.random();
    while (v === 0) v = Math.random();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  };
  const finals: number[] = [];
  let shortfalls = 0;
  const paths: number[][] = [];
  for (let r = 0; r < runs; r++) {
    let bal = startBalance;
    const path = [bal];
    let dipped = false;
    for (let h = 0; h < horizon; h++) {
      bal += mu + sigma * randn();
      if (bal < 0) dipped = true;
      path.push(Math.round(bal));
    }
    if (dipped) shortfalls++;
    finals.push(bal);
    if (r < 25) paths.push(path);
  }
  finals.sort((a, b) => a - b);
  const q = (p: number) => Math.round(finals[Math.floor(p * (finals.length - 1))]);
  return {
    p10: q(0.1), p50: q(0.5), p90: q(0.9),
    probShortfall: shortfalls / runs,
    ciWidth: q(0.9) - q(0.1),
    paths,
  };
}

// ── SPC control chart (mean ± 3σ) ──────────────────────────────
export interface ControlChart {
  centre: number; ucl: number; lcl: number;
  outOfControl: number;  // count beyond limits
  outOfControlRate: number;
}
export function controlChart(xs: number[]): ControlChart {
  const centre = mean(xs); const s = stdDev(xs);
  const ucl = centre + 3 * s; const lcl = Math.max(0, centre - 3 * s);
  const out = xs.filter((x) => x > ucl || x < lcl).length;
  return { centre, ucl, lcl, outOfControl: out, outOfControlRate: xs.length ? out / xs.length : 0 };
}

// ── Penalty / outstanding helpers for KPI cards ────────────────
export function penaltySummary(penalties: Penalty[]) {
  const outstanding = penalties.filter((p) => p.status === 'outstanding');
  return {
    count: outstanding.length,
    amount: outstanding.reduce((a, p) => a + Number(p.amount || 0), 0),
    waived: penalties.filter((p) => p.status === 'waived').length,
  };
}
