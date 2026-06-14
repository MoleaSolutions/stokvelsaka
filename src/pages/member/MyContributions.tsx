import { Wallet, Upload, FileText } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useAsync } from '../../hooks/useAsync';
import { PageHeader, Spinner, EmptyState, StatusBadge } from '../../components/ui';
import { listContributions, listGoals, uploadProofOfPayment, getProofUrl } from '../../lib/api';
import { formatZAR, formatDate } from '../../lib/format';
import { useMemo } from 'react';
import type { Contribution } from '../../lib/types';

export default function MyContributions() {
  const { activeMembership } = useAuth();
  const toast = useToast();
  const clubId = activeMembership!.club_id;
  const memberId = activeMembership!.id;

  const { data, loading, reload } = useAsync(async () => {
    const [contribs, goals] = await Promise.all([listContributions(clubId, { memberId }), listGoals(clubId)]);
    return { contribs, goals };
  }, [clubId, memberId]);

  const goalMap = useMemo(() => new Map((data?.goals ?? []).map((g) => [g.id, g])), [data]);

  const upload = async (c: Contribution, file: File) => {
    try { await uploadProofOfPayment(c, file); toast.success('Proof uploaded — your admin will confirm the payment'); reload(); }
    catch (e: any) { toast.error(e.message); }
  };
  const viewPop = async (path: string) => { const url = await getProofUrl(path); if (url) window.open(url, '_blank'); };

  return (
    <>
      <PageHeader title="My contributions" subtitle="Your dues, payments and proof of payment" />

      {loading ? <div className="flex justify-center py-16"><Spinner className="w-7 h-7" /></div>
        : (data?.contribs ?? []).length === 0 ? (
          <EmptyState icon={<Wallet className="w-6 h-6" />} title="Nothing due yet"
            hint="Once your admin sets up goals, your contributions will appear here." />
        ) : (
          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-surface-sunken dark:bg-gray-900 border-b border-gray-100 dark:border-gray-700">
                  <tr>
                    <th className="table-th">Goal</th><th className="table-th">Period</th><th className="table-th">Due</th>
                    <th className="table-th text-right">Amount</th><th className="table-th text-right">Paid</th>
                    <th className="table-th">Status</th><th className="table-th text-right">Proof</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50 dark:divide-gray-700/50">
                  {(data?.contribs ?? []).map((c) => {
                    const st = c.computed_status ?? c.status;
                    return (
                      <tr key={c.id} className="hover:bg-surface-raised dark:hover:bg-gray-800/50">
                        <td className="table-td text-xs">{goalMap.get(c.goal_id)?.name ?? '—'}</td>
                        <td className="table-td text-xs">{c.period_label}{c.is_advance && <span className="badge badge-brand ml-1">advance</span>}</td>
                        <td className="table-td text-xs">{formatDate(c.due_date)}</td>
                        <td className="table-td text-right">{formatZAR(c.amount_due)}</td>
                        <td className="table-td text-right">{formatZAR(c.amount_paid)}</td>
                        <td className="table-td"><StatusBadge status={st} /></td>
                        <td className="table-td text-right">
                          {c.pop_url
                            ? <button className="btn btn-sm btn-ghost" onClick={() => viewPop(c.pop_url!)}><FileText className="w-4 h-4" /></button>
                            : st !== 'paid' && st !== 'waived'
                              ? <label className="btn btn-sm btn-ghost cursor-pointer" title="Upload proof"><Upload className="w-4 h-4" /><input type="file" className="hidden" accept="image/*,application/pdf" onChange={(e) => e.target.files?.[0] && upload(c, e.target.files[0])} /></label>
                              : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
    </>
  );
}
