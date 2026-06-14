import { useState } from 'react';
import {
  ResponsiveContainer, ComposedChart, Bar, Line, XAxis, YAxis, Tooltip, CartesianGrid, Legend,
} from 'recharts';
import {
  Wallet, TrendingUp, AlertTriangle, Users, Sparkles, RefreshCw, Wand2, Gauge, Info,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useAsync } from '../../hooks/useAsync';
import { PageHeader, Spinner, EmptyState } from '../../components/ui';
import {
  listMembers, listContributions, listDeductions, listPenalties, listGoals, applyPenalties, generateContributions,
} from '../../lib/api';
import { getClubBilling } from '../../lib/clubs';
import { buildForecast, buildForecastPayload } from '../../lib/forecast';
import { forecastInsights, isAIConfigured, type AIForecast } from '../../services/aiService';
import { formatZAR } from '../../lib/format';

export default function Dashboard() {
  const { activeMembership } = useAuth();
  const toast = useToast();
  const clubId = activeMembership!.club_id;
  const club = activeMembership!.club;

  const { data, loading, reload } = useAsync(async () => {
    const [members, contributions, deductions, penalties, goals, billing] = await Promise.all([
      listMembers(clubId), listContributions(clubId), listDeductions(clubId),
      listPenalties(clubId), listGoals(clubId), getClubBilling(clubId),
    ]);
    return { members, contributions, deductions, penalties, goals, billing };
  }, [clubId]);

  const [ai, setAi] = useState<AIForecast | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  if (loading || !data) {
    return <div className="flex justify-center py-20"><Spinner className="w-8 h-8" /></div>;
  }

  const { members, contributions, deductions, penalties, goals, billing } = data;
  const f = buildForecast(contributions, deductions, penalties, goals);
  const activeMembers = members.filter((m) => m.status === 'active').length;
  const outstandingPenalties = penalties.filter((p) => p.status === 'outstanding').reduce((a, p) => a + Number(p.amount), 0);

  const runAI = async () => {
    if (!isAIConfigured()) { toast.error('Add VITE_DEEPSEEK_API_KEY to enable AI forecasting'); return; }
    setAiLoading(true);
    try {
      const payload = buildForecastPayload(
        { name: club.name, currency: club.default_currency, tier: billing?.tier, active_members: activeMembers },
        f, contributions, deductions, penalties, goals
      );
      setAi(await forecastInsights(payload));
    } catch (e: any) {
      toast.error(e.message || 'AI forecast failed');
    } finally {
      setAiLoading(false);
    }
  };

  const doGenerate = async () => {
    setBusy('gen');
    try {
      let total = 0;
      for (const g of goals.filter((x) => x.status === 'active')) total += await generateContributions(g.id);
      toast.success(total ? `Generated ${total} new dues` : 'Everything already up to date');
      reload();
    } catch (e: any) { toast.error(e.message); } finally { setBusy(null); }
  };

  const doPenalties = async () => {
    setBusy('pen');
    try {
      const n = await applyPenalties(clubId);
      toast.success(n ? `Applied ${n} penalt${n === 1 ? 'y' : 'ies'}` : 'No overdue contributions');
      reload();
    } catch (e: any) { toast.error(e.message); } finally { setBusy(null); }
  };

  return (
    <>
      <PageHeader
        title={`Welcome, ${activeMembership!.first_name}`}
        subtitle={`${club.name} · ${billing?.tier ?? 'free'} plan`}
        action={
          <div className="flex gap-2">
            <button className="btn btn-sm btn-secondary" onClick={doGenerate} disabled={busy === 'gen'}>
              {busy === 'gen' ? <Spinner className="w-4 h-4" /> : <Wand2 className="w-4 h-4" />} Generate dues
            </button>
            <button className="btn btn-sm btn-secondary" onClick={doPenalties} disabled={busy === 'pen'}>
              {busy === 'pen' ? <Spinner className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />} Apply penalties
            </button>
          </div>
        }
      />

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <Kpi icon={Wallet} label="Collected" value={formatZAR(f.totalCollected)} tone="brand" />
        <Kpi icon={AlertTriangle} label="Outstanding" value={formatZAR(f.outstanding + outstandingPenalties)} tone="amber" />
        <Kpi icon={Gauge} label="Collection rate" value={`${Math.round(f.collectionRate * 100)}%`} tone="emerald" />
        <Kpi icon={Users} label="Active members" value={`${activeMembers}`} sub={billing ? `${formatZAR(billing.monthly_price)}/mo` : undefined} tone="gray" />
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Forecast chart */}
        <div className="lg:col-span-2 card p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-bold text-gray-900 dark:text-gray-100 flex items-center gap-2">
                <TrendingUp className="w-4.5 h-4.5 text-brand-600" style={{ width: 18, height: 18 }} /> Club growth forecast
              </h2>
              <p className="text-xs text-gray-500">Cumulative balance — actual vs projected · expected vs collected per month</p>
            </div>
            <button className="btn btn-sm btn-ghost" onClick={reload}><RefreshCw className="w-4 h-4" /></button>
          </div>

          {f.series.length === 0 ? (
            <EmptyState title="No data yet" hint="Create a goal and generate dues to see the forecast." />
          ) : (
            <>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={f.series} margin={{ top: 8, right: 8, left: -10, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} stroke="#94a3b8" />
                    <YAxis tick={{ fontSize: 11 }} stroke="#94a3b8" tickFormatter={(v) => `R${(v / 1000).toFixed(0)}k`} />
                    <Tooltip formatter={(v: any) => formatZAR(Number(v))} contentStyle={{ borderRadius: 12, fontSize: 12, border: '1px solid #e2e8f0' }} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="expected" name="Expected" fill="#cbd5e1" radius={[4, 4, 0, 0]} maxBarSize={22} />
                    <Bar dataKey="collected" name="Collected" fill="#2dd4bf" radius={[4, 4, 0, 0]} maxBarSize={22} />
                    <Line dataKey="cumulativeActual" name="Balance (actual)" stroke="#0f766e" strokeWidth={2.5} dot={false} connectNulls />
                    <Line dataKey="cumulativeProjected" name="Balance (projected)" stroke="#0f766e" strokeWidth={2} strokeDasharray="5 4" dot={false} connectNulls />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
              <div className="grid grid-cols-3 gap-3 mt-4 text-center">
                <Mini label="Current balance" value={formatZAR(f.currentBalance)} />
                <Mini label="Projected (6 mo)" value={formatZAR(f.projectedBalance)} />
                <Mini label="Projected growth" value={`${f.growthRate >= 0 ? '+' : ''}${Math.round(f.growthRate * 100)}%`} />
              </div>
            </>
          )}
        </div>

        {/* AI insights */}
        <div className="card p-5 flex flex-col">
          <h2 className="font-bold text-gray-900 dark:text-gray-100 flex items-center gap-2 mb-1">
            <Sparkles className="w-4.5 h-4.5 text-brand-600" style={{ width: 18, height: 18 }} /> AI forecast
          </h2>
          <p className="text-xs text-gray-500 mb-4">DeepSeek reads your contributions, withdrawals & penalties and predicts what's ahead.</p>

          {!ai && (
            <div className="flex-1 flex flex-col items-center justify-center text-center gap-3">
              <button className="btn btn-md btn-primary" onClick={runAI} disabled={aiLoading}>
                {aiLoading ? <Spinner className="w-4 h-4" /> : <Wand2 className="w-4 h-4" />}
                {aiLoading ? 'Analysing…' : 'Predict the future'}
              </button>
              {!isAIConfigured() && (
                <p className="text-2xs text-gray-400 flex items-center gap-1 max-w-[14rem]">
                  <Info className="w-3 h-3" /> Set VITE_DEEPSEEK_API_KEY in .env to enable.
                </p>
              )}
            </div>
          )}

          {ai && (
            <div className="space-y-3 overflow-y-auto text-sm animate-fade-in">
              <span className={`badge ${ai.confidence === 'high' ? 'badge-green' : ai.confidence === 'medium' ? 'badge-amber' : 'badge-gray'}`}>
                {ai.confidence} confidence
              </span>
              <p className="text-gray-700 dark:text-gray-200">{ai.outlook}</p>
              {ai.predicted_balance_note && <p className="text-gray-500 dark:text-gray-400 text-xs">{ai.predicted_balance_note}</p>}
              {ai.risks.length > 0 && (
                <div>
                  <p className="text-2xs uppercase tracking-wider text-gray-400 mb-1">Risks</p>
                  <ul className="space-y-1">{ai.risks.map((r, i) => <li key={i} className="text-xs text-gray-600 dark:text-gray-300 flex gap-1.5"><AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />{r}</li>)}</ul>
                </div>
              )}
              {ai.recommendations.length > 0 && (
                <div>
                  <p className="text-2xs uppercase tracking-wider text-gray-400 mb-1">Recommendations</p>
                  <ul className="space-y-1">{ai.recommendations.map((r, i) => <li key={i} className="text-xs text-gray-600 dark:text-gray-300 flex gap-1.5"><Sparkles className="w-3.5 h-3.5 text-brand-500 shrink-0 mt-0.5" />{r}</li>)}</ul>
                </div>
              )}
              <button className="btn btn-sm btn-ghost w-full" onClick={runAI} disabled={aiLoading}>
                <RefreshCw className="w-3.5 h-3.5" /> Re-run
              </button>
            </div>
          )}
        </div>
      </div>
    </>
  );
}

function Kpi({ icon: Icon, label, value, sub, tone }: { icon: any; label: string; value: string; sub?: string; tone: string }) {
  const tones: Record<string, string> = {
    brand: 'text-brand-600 bg-brand-50 dark:bg-brand-900/30',
    amber: 'text-amber-600 bg-amber-50 dark:bg-amber-900/30',
    emerald: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-900/30',
    gray: 'text-gray-600 bg-gray-100 dark:bg-gray-700',
  };
  return (
    <div className="stat-card">
      <div className="flex items-center justify-between">
        <span className="stat-label">{label}</span>
        <span className={`w-8 h-8 rounded-lg flex items-center justify-center ${tones[tone]}`}><Icon className="w-4 h-4" /></span>
      </div>
      <span className="stat-value">{value}</span>
      {sub && <span className="text-xs text-gray-400">{sub}</span>}
    </div>
  );
}

function Mini({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-surface-sunken dark:bg-gray-900 rounded-lg py-2.5">
      <p className="text-2xs text-gray-400">{label}</p>
      <p className="text-sm font-bold text-gray-900 dark:text-gray-100">{value}</p>
    </div>
  );
}
