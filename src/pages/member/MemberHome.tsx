import { Link } from 'react-router-dom';
import { Wallet, AlertTriangle, Target, CalendarHeart, ArrowRight, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useAsync } from '../../hooks/useAsync';
import { PageHeader, Spinner, StatusBadge, EmptyState } from '../../components/ui';
import { listContributions, listPenalties, listGoals, listEvents } from '../../lib/api';
import { formatZAR, formatDate, todayISO } from '../../lib/format';

export default function MemberHome() {
  const { activeMembership } = useAuth();
  const clubId = activeMembership!.club_id;
  const memberId = activeMembership!.id;
  const club = activeMembership!.club;

  const { data, loading } = useAsync(async () => {
    const [contribs, penalties, goals, events] = await Promise.all([
      listContributions(clubId, { memberId }), listPenalties(clubId), listGoals(clubId), listEvents(clubId),
    ]);
    return { contribs, penalties: penalties.filter((p) => p.member_id === memberId), goals, events };
  }, [clubId, memberId]);

  if (loading || !data) return <div className="flex justify-center py-20"><Spinner className="w-8 h-8" /></div>;

  const { contribs, penalties, goals, events } = data;
  const myOutstanding = contribs.filter((c) => (c.computed_status ?? c.status) !== 'waived')
    .reduce((a, c) => a + Math.max(0, Number(c.amount_due) - Number(c.amount_paid)), 0);
  const myPaid = contribs.reduce((a, c) => a + Number(c.amount_paid), 0);
  const penOutstanding = penalties.filter((p) => p.status === 'outstanding').reduce((a, p) => a + Number(p.amount), 0);
  const upcoming = contribs.filter((c) => (c.computed_status ?? c.status) !== 'paid' && (c.computed_status ?? c.status) !== 'waived')
    .sort((a, b) => a.due_date.localeCompare(b.due_date)).slice(0, 5);
  const today = todayISO();
  const dated = events.filter((e) => e.event_date && e.status !== 'cancelled');
  const futureEvents = dated
    .filter((e) => (e.event_date as string) >= today)
    .sort((a, b) => (a.event_date as string).localeCompare(b.event_date as string));
  // Fall back to the most recent planned events if nothing is dated in the future.
  const upcomingEvents = (futureEvents.length > 0
    ? futureEvents
    : [...dated].sort((a, b) => (b.event_date as string).localeCompare(a.event_date as string))
  ).slice(0, 4);

  return (
    <>
      <PageHeader title={`Hi, ${activeMembership!.first_name}`} subtitle={`${club.name} · your member view`} />

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
        <Card icon={Wallet} tone="brand" label="Total paid" value={formatZAR(myPaid)} />
        <Card icon={AlertTriangle} tone="amber" label="My outstanding" value={formatZAR(myOutstanding)} />
        <Card icon={AlertTriangle} tone="red" label="My penalties" value={formatZAR(penOutstanding)} />
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="card p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-bold flex items-center gap-2"><Wallet className="w-4 h-4 text-brand-600" /> Upcoming dues</h2>
            <Link to="/app/my-contributions" className="text-xs text-brand-600 flex items-center gap-1">All <ArrowRight className="w-3 h-3" /></Link>
          </div>
          {upcoming.length === 0 ? (
            <div className="flex items-center gap-2 text-sm text-emerald-600 py-4"><CheckCircle2 className="w-5 h-5" /> You're all paid up!</div>
          ) : (
            <div className="space-y-2">
              {upcoming.map((c) => (
                <div key={c.id} className="flex items-center justify-between bg-surface-sunken dark:bg-gray-900 rounded-lg px-3 py-2">
                  <div className="text-sm"><span className="font-medium">{c.period_label}</span><div className="text-xs text-gray-500">Due {formatDate(c.due_date)}</div></div>
                  <div className="text-right"><span className="font-bold text-sm">{formatZAR(Math.max(0, Number(c.amount_due) - Number(c.amount_paid)))}</span><div><StatusBadge status={c.computed_status ?? c.status} /></div></div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-6">
          <div className="card p-5">
            <h2 className="font-bold flex items-center gap-2 mb-3"><Target className="w-4 h-4 text-brand-600" /> Club goals</h2>
            {goals.length === 0 ? <p className="text-sm text-gray-500">No goals set.</p> : (
              <div className="space-y-2">
                {goals.filter((g) => g.status === 'active').map((g) => (
                  <div key={g.id} className="flex items-center justify-between text-sm">
                    <span className="text-gray-700 dark:text-gray-200">{g.name}</span>
                    <span className="text-gray-500 capitalize text-xs">{formatZAR(g.contribution_amount)} / {g.frequency}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="card p-5">
            <h2 className="font-bold flex items-center gap-2 mb-3"><CalendarHeart className="w-4 h-4 text-brand-600" /> Upcoming events</h2>
            {upcomingEvents.length === 0 ? <p className="text-sm text-gray-500">Nothing planned right now.</p> : (
              <div className="space-y-2">
                {upcomingEvents.map((e) => (
                  <div key={e.id} className="flex items-center justify-between text-sm">
                    <span className="text-gray-700 dark:text-gray-200">{e.title}</span>
                    <span className="text-gray-500 text-xs">{formatDate(e.event_date)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

function Card({ icon: Icon, label, value, tone }: { icon: any; label: string; value: string; tone: string }) {
  const tones: Record<string, string> = {
    brand: 'text-brand-600 bg-brand-50 dark:bg-brand-900/30',
    amber: 'text-amber-600 bg-amber-50 dark:bg-amber-900/30',
    red: 'text-red-600 bg-red-50 dark:bg-red-900/30',
  };
  return (
    <div className="stat-card">
      <div className="flex items-center justify-between">
        <span className="stat-label">{label}</span>
        <span className={`w-8 h-8 rounded-lg flex items-center justify-center ${tones[tone]}`}><Icon className="w-4 h-4" /></span>
      </div>
      <span className="stat-value">{value}</span>
    </div>
  );
}
