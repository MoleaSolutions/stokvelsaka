import { useState, useMemo } from 'react';
import { Wallet, AlertTriangle, Upload, Check, Ban, FileText, Banknote, CalendarClock, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useAsync } from '../../hooks/useAsync';
import { PageHeader, Modal, Spinner, EmptyState, StatusBadge } from '../../components/ui';
import {
  listContributions, listMembers, listGoals, recordPayment, waiveContribution,
  uploadProofOfPayment, getProofUrl, applyPenalties,
  listExtensionRequests, decideExtension,
} from '../../lib/api';
import { formatZAR, formatDate, memberName, todayISO } from '../../lib/format';
import type { Contribution, Member, Goal } from '../../lib/types';

export default function Contributions() {
  const { activeMembership } = useAuth();
  const toast = useToast();
  const clubId = activeMembership!.club_id;

  const adminMemberId = activeMembership!.id;
  const { data, loading, reload } = useAsync(async () => {
    const [contributions, members, goals, extensions] = await Promise.all([
      listContributions(clubId), listMembers(clubId), listGoals(clubId), listExtensionRequests(clubId),
    ]);
    return { contributions, members, goals, extensions };
  }, [clubId]);

  const [fGoal, setFGoal] = useState('');
  const [fStatus, setFStatus] = useState('');
  const [paying, setPaying] = useState<Contribution | null>(null);
  const [busy, setBusy] = useState(false);

  const memberMap = useMemo(() => new Map((data?.members ?? []).map((m) => [m.id, m])), [data]);
  const goalMap = useMemo(() => new Map((data?.goals ?? []).map((g) => [g.id, g])), [data]);

  const rows = (data?.contributions ?? []).filter((c) => {
    const st = c.computed_status ?? c.status;
    return (!fGoal || c.goal_id === fGoal) && (!fStatus || st === fStatus);
  });

  const doPenalties = async () => {
    setBusy(true);
    try { const n = await applyPenalties(clubId); toast.success(n ? `Applied ${n} penalties` : 'No overdue dues'); reload(); }
    catch (e: any) { toast.error(e.message); } finally { setBusy(false); }
  };

  const upload = async (c: Contribution, file: File) => {
    try { await uploadProofOfPayment(c, file); toast.success('Proof uploaded'); reload(); }
    catch (e: any) { toast.error(e.message); }
  };
  const viewPop = async (path: string) => {
    const url = await getProofUrl(path);
    if (url) window.open(url, '_blank'); else toast.error('Could not open file');
  };
  const waive = async (c: Contribution) => {
    if (!confirm('Waive this contribution?')) return;
    try { await waiveContribution(c.id); toast.success('Waived'); reload(); } catch (e: any) { toast.error(e.message); }
  };

  const pendingExt = (data?.extensions ?? []).filter((e) => e.status === 'pending');
  const contribMap = useMemo(() => new Map((data?.contributions ?? []).map((c) => [c.id, c])), [data]);
  const decide = async (id: string, status: 'approved' | 'declined') => {
    try { await decideExtension(id, status, adminMemberId); toast.success(`Extension ${status}`); reload(); }
    catch (e: any) { toast.error(e.message); }
  };

  return (
    <>
      <PageHeader title="Contributions" subtitle="Record payments, advances and proof of payment"
        action={<button className="btn btn-md btn-secondary" onClick={doPenalties} disabled={busy}>{busy ? <Spinner className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />} Apply penalties</button>} />

      {pendingExt.length > 0 && (
        <div className="card p-4 mb-4 border-amber-200 dark:border-amber-900/40">
          <h2 className="font-bold text-sm flex items-center gap-2 mb-3"><CalendarClock className="w-4 h-4 text-amber-600" /> Extension requests ({pendingExt.length})</h2>
          <div className="space-y-2">
            {pendingExt.map((e) => {
              const c = contribMap.get(e.contribution_id);
              return (
                <div key={e.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-surface-sunken dark:bg-gray-900 rounded-lg px-3 py-2">
                  <div className="text-sm min-w-0">
                    <span className="font-medium text-gray-900 dark:text-gray-100">{memberName(memberMap.get(e.member_id))}</span>
                    <span className="text-gray-500"> · {c ? c.period_label : 'contribution'} · new date {formatDate(e.requested_due_date)}</span>
                    {e.reason && <p className="text-xs text-gray-500 mt-0.5">“{e.reason}”</p>}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button className="btn btn-sm btn-success" onClick={() => decide(e.id, 'approved')}><Check className="w-4 h-4" /> Approve</button>
                    <button className="btn btn-sm btn-secondary" onClick={() => decide(e.id, 'declined')}><X className="w-4 h-4" /> Decline</button>
                  </div>
                </div>
              );
            })}
          </div>
          <p className="text-2xs text-gray-400 mt-2">Approved requests suppress penalties until the new date passes.</p>
        </div>
      )}

      <div className="flex flex-wrap gap-2 mb-4">
        <select className="input input-sm w-auto" value={fGoal} onChange={(e) => setFGoal(e.target.value)}>
          <option value="">All goals</option>
          {(data?.goals ?? []).map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
        </select>
        <select className="input input-sm w-auto" value={fStatus} onChange={(e) => setFStatus(e.target.value)}>
          <option value="">All statuses</option>
          {['pending', 'partial', 'paid', 'overdue', 'waived'].map((s) => <option key={s} value={s} className="capitalize">{s}</option>)}
        </select>
      </div>

      {loading ? <div className="flex justify-center py-16"><Spinner className="w-7 h-7" /></div>
        : rows.length === 0 ? (
          <EmptyState icon={<Wallet className="w-6 h-6" />} title="No contributions"
            hint="Create a goal and click “Generate dues” to populate this list." />
        ) : (
          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-surface-sunken dark:bg-gray-900 border-b border-gray-100 dark:border-gray-700">
                  <tr>
                    <th className="table-th">Member</th><th className="table-th">Goal</th><th className="table-th">Period</th>
                    <th className="table-th">Due</th><th className="table-th text-right">Due (R)</th>
                    <th className="table-th text-right">Paid (R)</th><th className="table-th">Status</th>
                    <th className="table-th text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50 dark:divide-gray-700/50">
                  {rows.map((c) => {
                    const st = c.computed_status ?? c.status;
                    return (
                      <tr key={c.id} className="hover:bg-surface-raised dark:hover:bg-gray-800/50">
                        <td className="table-td font-medium">{memberName(memberMap.get(c.member_id))}</td>
                        <td className="table-td text-xs">{goalMap.get(c.goal_id)?.name ?? '—'}</td>
                        <td className="table-td text-xs">{c.period_label}{c.is_advance && <span className="badge badge-brand ml-1">advance</span>}</td>
                        <td className="table-td text-xs">{formatDate(c.due_date)}</td>
                        <td className="table-td text-right">{formatZAR(c.amount_due)}</td>
                        <td className="table-td text-right">{formatZAR(c.amount_paid)}</td>
                        <td className="table-td"><StatusBadge status={st} /></td>
                        <td className="table-td">
                          <div className="flex items-center justify-end gap-1">
                            {st !== 'paid' && st !== 'waived' && (
                              <button className="btn btn-sm btn-ghost text-brand-600" title="Record payment" onClick={() => setPaying(c)}><Banknote className="w-4 h-4" /></button>
                            )}
                            {c.pop_url
                              ? <button className="btn btn-sm btn-ghost" title="View proof" onClick={() => viewPop(c.pop_url!)}><FileText className="w-4 h-4" /></button>
                              : <label className="btn btn-sm btn-ghost cursor-pointer" title="Upload proof"><Upload className="w-4 h-4" /><input type="file" className="hidden" accept="image/*,application/pdf" onChange={(e) => e.target.files?.[0] && upload(c, e.target.files[0])} /></label>}
                            {st !== 'waived' && <button className="btn btn-sm btn-ghost text-gray-400" title="Waive" onClick={() => waive(c)}><Ban className="w-4 h-4" /></button>}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

      {paying && <PaymentModal c={paying} onClose={() => setPaying(null)} onSaved={() => { setPaying(null); reload(); }} />}
    </>
  );
}

function PaymentModal({ c, onClose, onSaved }: { c: Contribution; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const balance = Number(c.amount_due) - Number(c.amount_paid);
  const [amount, setAmount] = useState(String(balance > 0 ? balance : c.amount_due));
  const [method, setMethod] = useState('eft');
  const [reference, setReference] = useState('');
  const [paidAt, setPaidAt] = useState(todayISO());
  const [saving, setSaving] = useState(false);

  const save = async () => {
    const amt = Number(amount);
    if (!amt || amt <= 0) { toast.error('Enter an amount'); return; }
    setSaving(true);
    try {
      await recordPayment(c, { amount: amt, payment_method: method, reference, paid_at: new Date(paidAt).toISOString() });
      toast.success('Payment recorded');
      onSaved();
    } catch (e: any) { toast.error(e.message); setSaving(false); }
  };

  return (
    <Modal open onClose={onClose} title="Record payment">
      <div className="bg-surface-sunken dark:bg-gray-900 rounded-lg p-3 mb-4 text-sm flex justify-between">
        <span className="text-gray-500">Outstanding</span>
        <span className="font-bold">{formatZAR(balance)}</span>
      </div>
      <div className="space-y-3">
        <div><label className="label">Amount (R)</label><input className="input" type="number" value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus /></div>
        <div><label className="label">Method</label>
          <select className="input" value={method} onChange={(e) => setMethod(e.target.value)}>
            <option value="eft">EFT</option><option value="ozow">Ozow</option><option value="cash">Cash</option><option value="pop">POP</option><option value="other">Other</option>
          </select>
        </div>
        <div><label className="label">Reference</label><input className="input" value={reference} onChange={(e) => setReference(e.target.value)} placeholder="optional" /></div>
        <div><label className="label">Paid on</label><input className="input" type="date" value={paidAt} onChange={(e) => setPaidAt(e.target.value)} /></div>
      </div>
      <p className="text-2xs text-gray-400 mt-3 flex items-center gap-1"><Check className="w-3 h-3" /> Paying ahead of the due date is automatically flagged as an advance.</p>
      <div className="flex justify-end gap-2 mt-5">
        <button className="btn btn-md btn-secondary" onClick={onClose}>Cancel</button>
        <button className="btn btn-md btn-primary" onClick={save} disabled={saving}>{saving ? <Spinner className="w-4 h-4" /> : null}Record</button>
      </div>
    </Modal>
  );
}
