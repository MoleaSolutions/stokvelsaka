import { useMemo, useState } from 'react';
import {
  ResponsiveContainer, ComposedChart, LineChart, BarChart, AreaChart,
  Bar, Line, Area, XAxis, YAxis, Tooltip, CartesianGrid, Legend, ReferenceLine, Cell,
} from 'recharts';
import {
  TrendingUp, Activity, Users, ShieldAlert, GitBranch, LineChart as LineIcon,
  Waves, Layers, Gauge,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useAsync } from '../../hooks/useAsync';
import { PageHeader, Spinner, EmptyState } from '../../components/ui';
import { listContributions, listDeductions, listPenalties } from '../../lib/api';
import { formatZAR } from '../../lib/format';
import {
  monthlySeries, simpleMovingAverage, weightedMovingAverage, exponentialSmoothing,
  holtLinear, naiveForecast, linearRegression, mape, decompose, behaviourModel,
  monteCarlo, controlChart, zScores, stdDev, mean, volatilityIndex, penaltySummary,
  monthLabel,
} from '../../lib/analytics';

type Category =
  | 'trend' | 'timeseries' | 'behaviour' | 'risk' | 'spc'
  | 'regression' | 'volatility' | 'decomposition' | 'baseline';

const TABS: { id: Category; label: string; icon: any; models: string; kpa: string }[] = [
  { id: 'trend', label: 'Trend forecasting', icon: TrendingUp, models: 'SMA · WMA · Exponential smoothing', kpa: 'Financial stability · Contribution monitoring' },
  { id: 'timeseries', label: 'Time-series', icon: Activity, models: 'Holt-Winters · long-range forecast', kpa: 'Strategic planning · Liquidity forecasting' },
  { id: 'behaviour', label: 'Behaviour', icon: Users, models: 'Markov · Binomial · Poisson', kpa: 'Risk management · Member behaviour' },
  { id: 'risk', label: 'Risk simulation', icon: ShieldAlert, models: 'Monte Carlo', kpa: 'Financial risk · Scenario planning' },
  { id: 'spc', label: 'Process control', icon: GitBranch, models: 'Control charts · CUSUM · EWMA', kpa: 'Operational control · Anomaly detection' },
  { id: 'regression', label: 'Regression', icon: LineIcon, models: 'Linear & multiple regression', kpa: 'Decision analytics · Performance drivers' },
  { id: 'volatility', label: 'Volatility', icon: Waves, models: 'Std dev · Variance · Z-score', kpa: 'Consistency · Fraud detection' },
  { id: 'decomposition', label: 'Decomposition', icon: Layers, models: 'Trend / seasonality / noise', kpa: 'Pattern analysis · Strategic insight' },
  { id: 'baseline', label: 'Baseline', icon: Gauge, models: 'Naive forecast', kpa: 'Benchmarking · Forecast validation' },
];

const GRID = '#e2e8f0';
const AX = '#94a3b8';
const tip = { borderRadius: 12, fontSize: 12, border: '1px solid #e2e8f0' };
const pct = (n: number) => `${(n * 100).toFixed(1)}%`;
const HORIZON = 6;

export default function Analytics() {
  const { activeMembership } = useAuth();
  const clubId = activeMembership!.club_id;
  const [tab, setTab] = useState<Category>('trend');

  const { data, loading } = useAsync(async () => {
    const [contributions, deductions, penalties] = await Promise.all([
      listContributions(clubId), listDeductions(clubId), listPenalties(clubId),
    ]);
    return { contributions, deductions, penalties };
  }, [clubId]);

  const points = useMemo(
    () => data ? monthlySeries(data.contributions, data.deductions) : [],
    [data]
  );

  if (loading || !data) return <div className="flex justify-center py-20"><Spinner className="w-8 h-8" /></div>;

  const collected = points.map((p) => p.collected);
  const net = points.map((p) => p.net);
  const startBalance = net.reduce((a, b) => a + b, 0);

  return (
    <>
      <PageHeader
        title={<span className="flex items-center gap-2">Analytics <span className="badge badge-amber align-middle">Alpha</span></span>}
        subtitle="Forecasting, risk and behaviour models on your club's own data" />

      {points.length < 2 ? (
        <EmptyState icon={<TrendingUp className="w-6 h-6" />} title="Not enough data yet"
          hint="Once a few months of contributions are recorded, the models will populate here." />
      ) : (
        <>
          {/* Category tabs */}
          <div className="flex gap-2 overflow-x-auto pb-2 mb-5 -mx-1 px-1">
            {TABS.map((t) => (
              <button key={t.id} onClick={() => setTab(t.id)}
                className={`shrink-0 flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium border transition-colors ${
                  tab === t.id
                    ? 'bg-brand-600 text-white border-brand-600'
                    : 'bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 border-gray-200 dark:border-gray-700 hover:border-brand-300'
                }`}>
                <t.icon className="w-4 h-4" /> {t.label}
              </button>
            ))}
          </div>

          {/* Model context strip */}
          <div className="card p-4 mb-5">
            {(() => {
              const t = TABS.find((x) => x.id === tab)!;
              return (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <p className="font-bold text-gray-900 dark:text-gray-100 flex items-center gap-2"><t.icon className="w-4 h-4 text-brand-600" /> {t.label}</p>
                    <p className="text-xs text-gray-500 mt-0.5">Models: {t.models}</p>
                  </div>
                  <span className="text-2xs text-gray-400 sm:text-right">KPA: {t.kpa}</span>
                </div>
              );
            })()}
          </div>

          {tab === 'trend' && <TrendView points={points} collected={collected} />}
          {tab === 'timeseries' && <TimeSeriesView points={points} collected={collected} startBalance={startBalance} />}
          {tab === 'behaviour' && <BehaviourView contributions={data.contributions} />}
          {tab === 'risk' && <RiskView net={net} startBalance={startBalance} />}
          {tab === 'spc' && <SpcView points={points} collected={collected} />}
          {tab === 'regression' && <RegressionView points={points} collected={collected} />}
          {tab === 'volatility' && <VolatilityView points={points} collected={collected} penalties={data.penalties} />}
          {tab === 'decomposition' && <DecompositionView points={points} collected={collected} />}
          {tab === 'baseline' && <BaselineView points={points} collected={collected} />}
        </>
      )}
    </>
  );
}

// ── Shared little pieces ───────────────────────────────────────
function Kpi({ label, value, sub, tone = 'brand' }: { label: string; value: string; sub?: string; tone?: string }) {
  const tones: Record<string, string> = {
    brand: 'text-brand-600', amber: 'text-amber-600', red: 'text-red-600', emerald: 'text-emerald-600', gray: 'text-gray-700 dark:text-gray-200',
  };
  return (
    <div className="stat-card">
      <span className="stat-label">{label}</span>
      <span className={`stat-value ${tones[tone]}`}>{value}</span>
      {sub && <span className="text-2xs text-gray-400">{sub}</span>}
    </div>
  );
}
function KpiRow({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-5">{children}</div>;
}
function ChartCard({ title, subtitle, height = 320, children }: { title: string; subtitle?: string; height?: number; children: React.ReactElement }) {
  return (
    <div className="card p-5">
      <div className="mb-3">
        <h3 className="font-bold text-gray-900 dark:text-gray-100">{title}</h3>
        {subtitle && <p className="text-xs text-gray-500">{subtitle}</p>}
      </div>
      <div style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">{children}</ResponsiveContainer>
      </div>
    </div>
  );
}
const moneyAxis = (v: number) => `R${(v / 1000).toFixed(0)}k`;
const future = (n: number, base: string) =>
  Array.from({ length: n }, (_, i) => {
    const [y, m] = base.split('-').map(Number);
    const d = new Date(y, m - 1 + i + 1, 1);
    return monthLabel(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  });

// ── Trend forecasting ──────────────────────────────────────────
function TrendView({ points, collected }: { points: any[]; collected: number[] }) {
  const sma = simpleMovingAverage(collected, 3);
  const wma = weightedMovingAverage(collected, 3);
  const es = exponentialSmoothing(collected, 0.5);
  const chart = points.map((p, i) => ({ label: p.label, actual: p.collected, sma: sma[i], wma: wma[i], es: es[i] }));

  const growth = collected.length > 1
    ? collected.slice(1).map((v, i) => collected[i] === 0 ? 0 : (v - collected[i]) / collected[i])
    : [0];
  const avgGrowth = mean(growth);
  const accuracy = 1 - mape(collected, sma);

  return (
    <>
      <KpiRow>
        <Kpi label="Forecast accuracy (SMA)" value={pct(Math.max(0, accuracy))} sub="1 − MAPE" tone="emerald" />
        <Kpi label="Avg contribution growth" value={pct(avgGrowth)} sub="month-over-month" tone={avgGrowth >= 0 ? 'brand' : 'red'} />
        <Kpi label="Latest collected" value={formatZAR(collected[collected.length - 1])} />
        <Kpi label="3-mo average" value={formatZAR(mean(collected.slice(-3)))} tone="gray" />
      </KpiRow>
      <ChartCard title="Contribution trend & smoothing" subtitle="Actual collections with moving-average and exponential-smoothing fits">
        <ComposedChart data={chart} margin={{ top: 8, right: 8, left: -10, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={GRID} vertical={false} />
          <XAxis dataKey="label" tick={{ fontSize: 11 }} stroke={AX} />
          <YAxis tick={{ fontSize: 11 }} stroke={AX} tickFormatter={moneyAxis} />
          <Tooltip formatter={(v: any) => formatZAR(Number(v))} contentStyle={tip} />
          <Legend wrapperStyle={{ fontSize: 11 }} />
          <Bar dataKey="actual" name="Collected" fill="#2dd4bf" radius={[4, 4, 0, 0]} maxBarSize={26} />
          <Line dataKey="sma" name="SMA(3)" stroke="#0f766e" strokeWidth={2} dot={false} connectNulls />
          <Line dataKey="wma" name="WMA(3)" stroke="#f59e0b" strokeWidth={2} dot={false} connectNulls />
          <Line dataKey="es" name="Exp. smoothing" stroke="#6366f1" strokeWidth={2} strokeDasharray="5 4" dot={false} connectNulls />
        </ComposedChart>
      </ChartCard>
    </>
  );
}

// ── Time-series (Holt linear + projection) ─────────────────────
function TimeSeriesView({ points, collected, startBalance }: { points: any[]; collected: number[]; startBalance: number }) {
  const { fitted, forecast } = holtLinear(collected, 0.5, 0.3, HORIZON);
  const accuracy = 1 - mape(collected, fitted);
  const futLabels = future(HORIZON, points[points.length - 1].period);
  const chart = [
    ...points.map((p, i) => ({ label: p.label, actual: p.collected, fitted: fitted[i], forecast: null as number | null })),
    ...forecast.map((v, i) => ({ label: futLabels[i], actual: null as number | null, fitted: null as number | null, forecast: Math.round(v) })),
  ];
  const reserveProjection = startBalance + forecast.reduce((a, b) => a + b, 0);

  return (
    <>
      <KpiRow>
        <Kpi label="Forecast accuracy" value={pct(Math.max(0, accuracy))} sub="1 − MAPE (Holt)" tone="emerald" />
        <Kpi label="Projected next month" value={formatZAR(forecast[0])} />
        <Kpi label={`Projected ${HORIZON}-mo inflow`} value={formatZAR(forecast.reduce((a, b) => a + b, 0))} tone="brand" />
        <Kpi label="Projected cash reserve" value={formatZAR(reserveProjection)} sub="balance + projected" tone="gray" />
      </KpiRow>
      <ChartCard title="Long-range forecast (Holt linear trend)" subtitle="Fitted history and projected collections for the next 6 months">
        <ComposedChart data={chart} margin={{ top: 8, right: 8, left: -10, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={GRID} vertical={false} />
          <XAxis dataKey="label" tick={{ fontSize: 11 }} stroke={AX} />
          <YAxis tick={{ fontSize: 11 }} stroke={AX} tickFormatter={moneyAxis} />
          <Tooltip formatter={(v: any) => formatZAR(Number(v))} contentStyle={tip} />
          <Legend wrapperStyle={{ fontSize: 11 }} />
          <Bar dataKey="actual" name="Collected" fill="#cbd5e1" radius={[4, 4, 0, 0]} maxBarSize={24} />
          <Line dataKey="fitted" name="Model fit" stroke="#0f766e" strokeWidth={2.5} dot={false} connectNulls />
          <Line dataKey="forecast" name="Forecast" stroke="#0f766e" strokeWidth={2} strokeDasharray="5 4" dot={{ r: 2 }} connectNulls />
        </ComposedChart>
      </ChartCard>
    </>
  );
}

// ── Behaviour (defaults / late payments / Markov) ──────────────
function BehaviourView({ contributions }: { contributions: any[] }) {
  const b = behaviourModel(contributions);
  const chart = [
    { name: 'On-time', value: Math.round(b.onTimeRate * 100), fill: '#2dd4bf' },
    { name: 'Late / overdue', value: Math.round(b.latePaymentRate * 100), fill: '#f59e0b' },
    { name: 'Default (unpaid)', value: Math.round(b.defaultProbability * 100), fill: '#ef4444' },
  ];
  return (
    <>
      <KpiRow>
        <Kpi label="Default probability" value={pct(b.defaultProbability)} sub="due rows unpaid" tone="red" />
        <Kpi label="Late payment rate" value={pct(b.latePaymentRate)} tone="amber" />
        <Kpi label="On-time rate" value={pct(b.onTimeRate)} tone="emerald" />
        <Kpi label="Markov: on-time → late" value={pct(b.transitionOnTimeToLate)} sub="transition probability" tone="gray" />
      </KpiRow>
      <ChartCard title="Member payment behaviour" subtitle="Probability of on-time, late and defaulted contributions" height={300}>
        <BarChart data={chart} margin={{ top: 8, right: 8, left: -10, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={GRID} vertical={false} />
          <XAxis dataKey="name" tick={{ fontSize: 11 }} stroke={AX} />
          <YAxis tick={{ fontSize: 11 }} stroke={AX} tickFormatter={(v) => `${v}%`} />
          <Tooltip formatter={(v: any) => `${v}%`} contentStyle={tip} />
          <Bar dataKey="value" radius={[6, 6, 0, 0]} maxBarSize={70}>
            {chart.map((c, i) => <Cell key={i} fill={c.fill} />)}
          </Bar>
        </BarChart>
      </ChartCard>
    </>
  );
}

// ── Risk simulation (Monte Carlo) ──────────────────────────────
function RiskView({ net, startBalance }: { net: number[]; startBalance: number }) {
  const mc = useMemo(() => monteCarlo(net, startBalance, HORIZON, 1500), [net, startBalance]);
  const chart = Array.from({ length: HORIZON + 1 }, (_, h) => {
    const col = mc.paths.map((p) => p[h]).sort((a, b) => a - b);
    const q = (p: number) => col[Math.floor(p * (col.length - 1))];
    return { month: h === 0 ? 'Now' : `+${h}`, p10: q(0.1), p50: q(0.5), p90: q(0.9) };
  });
  return (
    <>
      <KpiRow>
        <Kpi label="Median balance (6 mo)" value={formatZAR(mc.p50)} tone="brand" />
        <Kpi label="Probability of shortfall" value={pct(mc.probShortfall)} sub="balance < 0" tone={mc.probShortfall > 0.2 ? 'red' : 'emerald'} />
        <Kpi label="Downside (P10)" value={formatZAR(mc.p10)} tone="amber" />
        <Kpi label="Confidence interval width" value={formatZAR(mc.ciWidth)} sub="P90 − P10" tone="gray" />
      </KpiRow>
      <ChartCard title="Monte Carlo cash-flow simulation" subtitle="1,500 simulated balance paths — 10th / 50th / 90th percentiles">
        <AreaChart data={chart} margin={{ top: 8, right: 8, left: -10, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={GRID} vertical={false} />
          <XAxis dataKey="month" tick={{ fontSize: 11 }} stroke={AX} />
          <YAxis tick={{ fontSize: 11 }} stroke={AX} tickFormatter={moneyAxis} />
          <Tooltip formatter={(v: any) => formatZAR(Number(v))} contentStyle={tip} />
          <Legend wrapperStyle={{ fontSize: 11 }} />
          <ReferenceLine y={0} stroke="#ef4444" strokeDasharray="4 4" />
          <Area dataKey="p90" name="Optimistic (P90)" stroke="#5eead4" fill="#5eead4" fillOpacity={0.25} />
          <Area dataKey="p50" name="Median (P50)" stroke="#0f766e" fill="#0f766e" fillOpacity={0.2} />
          <Area dataKey="p10" name="Downside (P10)" stroke="#f59e0b" fill="#f59e0b" fillOpacity={0.15} />
        </AreaChart>
      </ChartCard>
    </>
  );
}

// ── SPC control chart ──────────────────────────────────────────
function SpcView({ points, collected }: { points: any[]; collected: number[] }) {
  const cc = controlChart(collected);
  const chart = points.map((p, i) => ({ label: p.label, value: collected[i] }));
  return (
    <>
      <KpiRow>
        <Kpi label="Centre line (mean)" value={formatZAR(cc.centre)} tone="brand" />
        <Kpi label="Upper control limit" value={formatZAR(cc.ucl)} sub="+3σ" tone="gray" />
        <Kpi label="Out-of-control rate" value={pct(cc.outOfControlRate)} tone={cc.outOfControlRate > 0 ? 'red' : 'emerald'} />
        <Kpi label="Anomalies flagged" value={`${cc.outOfControl}`} sub="beyond ±3σ" tone="amber" />
      </KpiRow>
      <ChartCard title="Statistical process control" subtitle="Monthly collections vs control limits — points outside the band are anomalies">
        <ComposedChart data={chart} margin={{ top: 8, right: 8, left: -10, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={GRID} vertical={false} />
          <XAxis dataKey="label" tick={{ fontSize: 11 }} stroke={AX} />
          <YAxis tick={{ fontSize: 11 }} stroke={AX} tickFormatter={moneyAxis} />
          <Tooltip formatter={(v: any) => formatZAR(Number(v))} contentStyle={tip} />
          <ReferenceLine y={cc.ucl} stroke="#ef4444" strokeDasharray="5 4" label={{ value: 'UCL', fontSize: 10, fill: '#ef4444' }} />
          <ReferenceLine y={cc.centre} stroke="#0f766e" strokeDasharray="3 3" label={{ value: 'CL', fontSize: 10, fill: '#0f766e' }} />
          <ReferenceLine y={cc.lcl} stroke="#ef4444" strokeDasharray="5 4" label={{ value: 'LCL', fontSize: 10, fill: '#ef4444' }} />
          <Line dataKey="value" name="Collected" stroke="#0f766e" strokeWidth={2.5} dot={{ r: 3 }} />
        </ComposedChart>
      </ChartCard>
    </>
  );
}

// ── Regression ─────────────────────────────────────────────────
function RegressionView({ points, collected }: { points: any[]; collected: number[] }) {
  const reg = linearRegression(collected);
  const rmse = Math.sqrt(mean(collected.map((y, i) => (y - reg.predict(i)) ** 2)));
  const chart = points.map((p, i) => ({ label: p.label, actual: collected[i], fit: Math.round(reg.predict(i)) }));
  return (
    <>
      <KpiRow>
        <Kpi label="R² predictive power" value={reg.r2.toFixed(2)} sub="0 → 1 better" tone="emerald" />
        <Kpi label="Forecast error (RMSE)" value={formatZAR(rmse)} tone="amber" />
        <Kpi label="Trend (slope)" value={`${reg.slope >= 0 ? '+' : ''}${formatZAR(reg.slope)}/mo`} tone={reg.slope >= 0 ? 'brand' : 'red'} />
        <Kpi label="Next-month estimate" value={formatZAR(reg.predict(collected.length))} tone="gray" />
      </KpiRow>
      <ChartCard title="Regression on collections" subtitle="Linear fit identifies the underlying direction of savings performance">
        <ComposedChart data={chart} margin={{ top: 8, right: 8, left: -10, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={GRID} vertical={false} />
          <XAxis dataKey="label" tick={{ fontSize: 11 }} stroke={AX} />
          <YAxis tick={{ fontSize: 11 }} stroke={AX} tickFormatter={moneyAxis} />
          <Tooltip formatter={(v: any) => formatZAR(Number(v))} contentStyle={tip} />
          <Legend wrapperStyle={{ fontSize: 11 }} />
          <Bar dataKey="actual" name="Collected" fill="#cbd5e1" radius={[4, 4, 0, 0]} maxBarSize={26} />
          <Line dataKey="fit" name="Regression line" stroke="#6366f1" strokeWidth={2.5} dot={false} />
        </ComposedChart>
      </ChartCard>
    </>
  );
}

// ── Volatility & z-scores ──────────────────────────────────────
function VolatilityView({ points, collected, penalties }: { points: any[]; collected: number[]; penalties: any[] }) {
  const zs = zScores(collected);
  const chart = points.map((p, i) => ({ label: p.label, z: Number(zs[i].toFixed(2)) }));
  const outliers = zs.filter((z) => Math.abs(z) > 2).length;
  const pen = penaltySummary(penalties);
  return (
    <>
      <KpiRow>
        <Kpi label="Volatility index" value={volatilityIndex(collected).toFixed(2)} sub="coeff. of variation" tone="amber" />
        <Kpi label="Std deviation" value={formatZAR(stdDev(collected))} tone="gray" />
        <Kpi label="Outliers (|z| > 2)" value={`${outliers}`} tone={outliers > 0 ? 'red' : 'emerald'} />
        <Kpi label="Outstanding penalties" value={formatZAR(pen.amount)} sub={`${pen.count} open`} tone="red" />
      </KpiRow>
      <ChartCard title="Contribution volatility (z-scores)" subtitle="Months beyond ±2 are statistical outliers worth checking">
        <BarChart data={chart} margin={{ top: 8, right: 8, left: -10, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={GRID} vertical={false} />
          <XAxis dataKey="label" tick={{ fontSize: 11 }} stroke={AX} />
          <YAxis tick={{ fontSize: 11 }} stroke={AX} />
          <Tooltip contentStyle={tip} />
          <ReferenceLine y={2} stroke="#ef4444" strokeDasharray="4 4" />
          <ReferenceLine y={-2} stroke="#ef4444" strokeDasharray="4 4" />
          <Bar dataKey="z" radius={[4, 4, 0, 0]} maxBarSize={26}>
            {chart.map((c, i) => <Cell key={i} fill={Math.abs(c.z) > 2 ? '#ef4444' : '#2dd4bf'} />)}
          </Bar>
        </BarChart>
      </ChartCard>
    </>
  );
}

// ── Decomposition ──────────────────────────────────────────────
function DecompositionView({ points, collected }: { points: any[]; collected: number[] }) {
  const d = decompose(points, collected);
  const chart = points.map((p, i) => ({
    label: p.label, trend: d.trend[i] == null ? null : Math.round(d.trend[i] as number),
    seasonal: Math.round(d.seasonal[i]), residual: d.residual[i] == null ? null : Math.round(d.residual[i] as number),
  }));
  const trendAcc = 1 - mape(collected, d.trend);
  return (
    <>
      <KpiRow>
        <Kpi label="Trend accuracy" value={pct(Math.max(0, trendAcc))} tone="emerald" />
        <Kpi label="Seasonality strength" value={d.seasonalStrength.toFixed(2)} sub="0 → 1" tone="brand" />
        <Kpi label="Avg seasonal swing" value={formatZAR(mean(d.seasonal.map(Math.abs)))} tone="amber" />
        <Kpi label="Residual std dev" value={formatZAR(stdDev(d.residual.filter((r): r is number => r != null)))} tone="gray" />
      </KpiRow>
      <ChartCard title="Trend / seasonality / noise" subtitle="Breaking collections into its underlying components">
        <LineChart data={chart} margin={{ top: 8, right: 8, left: -10, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={GRID} vertical={false} />
          <XAxis dataKey="label" tick={{ fontSize: 11 }} stroke={AX} />
          <YAxis tick={{ fontSize: 11 }} stroke={AX} tickFormatter={moneyAxis} />
          <Tooltip formatter={(v: any) => formatZAR(Number(v))} contentStyle={tip} />
          <Legend wrapperStyle={{ fontSize: 11 }} />
          <Line dataKey="trend" name="Trend" stroke="#0f766e" strokeWidth={2.5} dot={false} connectNulls />
          <Line dataKey="seasonal" name="Seasonal" stroke="#f59e0b" strokeWidth={2} dot={false} />
          <Line dataKey="residual" name="Residual" stroke="#cbd5e1" strokeWidth={1.5} dot={false} connectNulls />
        </LineChart>
      </ChartCard>
    </>
  );
}

// ── Baseline (naive vs Holt) ───────────────────────────────────
function BaselineView({ points, collected }: { points: any[]; collected: number[] }) {
  const naive = naiveForecast(collected, HORIZON);
  const naiveFit = [null, ...collected.slice(0, -1)] as (number | null)[];
  const { fitted } = holtLinear(collected, 0.5, 0.3, HORIZON);
  const naiveErr = mape(collected, naiveFit);
  const modelErr = mape(collected, fitted);
  const lift = naiveErr === 0 ? 0 : (naiveErr - modelErr) / naiveErr;
  const chart = points.map((p, i) => ({ label: p.label, actual: collected[i], naive: naiveFit[i], model: Math.round(fitted[i]) }));
  return (
    <>
      <KpiRow>
        <Kpi label="Naive error (MAPE)" value={pct(naiveErr)} tone="gray" />
        <Kpi label="Model error (MAPE)" value={pct(modelErr)} tone="amber" />
        <Kpi label="Model lift" value={pct(Math.max(0, lift))} sub="error reduction vs naive" tone="emerald" />
        <Kpi label="Naive next month" value={formatZAR(naive[0])} tone="brand" />
      </KpiRow>
      <ChartCard title="Baseline benchmark" subtitle="Naive forecast vs the trend model — lift shows how much the model improves on guessing">
        <ComposedChart data={chart} margin={{ top: 8, right: 8, left: -10, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={GRID} vertical={false} />
          <XAxis dataKey="label" tick={{ fontSize: 11 }} stroke={AX} />
          <YAxis tick={{ fontSize: 11 }} stroke={AX} tickFormatter={moneyAxis} />
          <Tooltip formatter={(v: any) => formatZAR(Number(v))} contentStyle={tip} />
          <Legend wrapperStyle={{ fontSize: 11 }} />
          <Bar dataKey="actual" name="Collected" fill="#cbd5e1" radius={[4, 4, 0, 0]} maxBarSize={26} />
          <Line dataKey="naive" name="Naive" stroke="#94a3b8" strokeWidth={2} strokeDasharray="4 4" dot={false} connectNulls />
          <Line dataKey="model" name="Trend model" stroke="#0f766e" strokeWidth={2.5} dot={false} />
        </ComposedChart>
      </ChartCard>
    </>
  );
}
