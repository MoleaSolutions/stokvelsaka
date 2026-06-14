import { useMemo, useState } from 'react';
import { MinusCircle, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useAsync } from '../../hooks/useAsync';
import { PageHeader, Modal, Spinner, EmptyState } from '../../components/ui';
import { listDeductions, listMembers, createDeduction, deleteDeduction } from '../../lib/api';
import { formatZAR, formatDate, memberName, todayISO } from '../../lib/format';
import type { Member } from '../../lib/types';

const CATEGORIES = ['Bank charges', 'Admin fee', 'Payout', 'Event cost', 'Refund', 'Other'];

export default function Deductions() {
  const { activeMembership } = useAuth();
  const toast = useToast();
  const clubId = activeMembership!.club_id;
  const { data, loading, reload } = useAsync(async () => {
    const [deductions, members] = await Promise.all([listDeductions(clubId), listMembers(clubId)]);
    return { deductions, members };
  }, [clubId]);
  const [show, setShow] = useState(false);

  const memberMap = useMemo(() => new Map((data?.members ?? []).map((m) => [m.id, m])), [data]);
  const total = (data?.deductions ?? []).reduce((a, d) => a + Number(d.amount), 0);

  const remove = async (id: string) => {
    if (!confirm('Delete this record?')) return;
    try { await deleteDeduction(id); reload(); } catch (e: any) { toast.error(e.message); }
  };

  return (
    <>
      <PageHeader title="Deductions" subtitle={`Record-keeping only — actual money moves outside the app · Total: ${formatZAR(total)}`}
        action={<button className="btn btn-md btn-primary" onClick={() => setShow(true)}><Plus className="w-4 h-4" /> Add deduction</button>} />

      {loading ? <div className="flex justify-center py-16"><Spinner className="w-7 h-7" /></div>
        : (data?.deductions ?? []).length === 0 ? (
          <EmptyState icon={<MinusCircle className="w-6 h-6" />} title="No deductions logged"
            hint="Track bank charges, payouts and event costs here for the record." />
        ) : (
          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-surface-sunken dark:bg-gray-900 border-b border-gray-100 dark:border-gray-700">
                  <tr>
                    <th className="table-th">Date</th><th className="table-th">Category</th><th className="table-th">Description</th>
                    <th className="table-th">Member</th><th className="table-th text-right">Amount</th><th className="table-th"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50 dark:divide-gray-700/50">
                  {(data?.deductions ?? []).map((d) => (
                    <tr key={d.id} className="hover:bg-surface-raised dark:hover:bg-gray-800/50">
                      <td className="table-td text-xs">{formatDate(d.deduction_date)}</td>
                      <td className="table-td">{d.category ?? '—'}</td>
                      <td className="table-td text-xs">{d.description ?? '—'}</td>
                      <td className="table-td text-xs">{d.member_id ? memberName(memberMap.get(d.member_id)) : 'Club-wide'}</td>
                      <td className="table-td text-right">{formatZAR(d.amount)}</td>
                      <td className="table-td text-right"><button className="btn btn-sm btn-ghost text-red-500" onClick={() => remove(d.id)}><Trash2 className="w-4 h-4" /></button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

      {show && <DeductionForm clubId={clubId} members={data?.members ?? []} onClose={() => setShow(false)} onSaved={() => { setShow(false); reload(); }} />}
    </>
  );
}

function DeductionForm({ clubId, members, onClose, onSaved }: { clubId: string; members: Member[]; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [f, setF] = useState({ category: 'Bank charges', description: '', amount: '', member_id: '', deduction_date: todayISO() });
  const [saving, setSaving] = useState(false);
  const set = (k: string, v: string) => setF((p) => ({ ...p, [k]: v }));

  const save = async () => {
    if (!Number(f.amount)) { toast.error('Amount required'); return; }
    setSaving(true);
    try {
      await createDeduction({ club_id: clubId, category: f.category, description: f.description || null, amount: Number(f.amount), member_id: f.member_id || null, deduction_date: f.deduction_date } as any);
      toast.success('Deduction logged'); onSaved();
    } catch (e: any) { toast.error(e.message); setSaving(false); }
  };

  return (
    <Modal open onClose={onClose} title="Add deduction">
      <div className="space-y-3">
        <div><label className="label">Category</label>
          <select className="input" value={f.category} onChange={(e) => set('category', e.target.value)}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
        </div>
        <div><label className="label">Description</label><input className="input" value={f.description} onChange={(e) => set('description', e.target.value)} /></div>
        <div><label className="label">Amount (R)</label><input className="input" type="number" value={f.amount} onChange={(e) => set('amount', e.target.value)} /></div>
        <div><label className="label">Member (optional)</label>
          <select className="input" value={f.member_id} onChange={(e) => set('member_id', e.target.value)}>
            <option value="">Club-wide</option>{members.map((m) => <option key={m.id} value={m.id}>{memberName(m)}</option>)}
          </select>
        </div>
        <div><label className="label">Date</label><input className="input" type="date" value={f.deduction_date} onChange={(e) => set('deduction_date', e.target.value)} /></div>
      </div>
      <div className="flex justify-end gap-2 mt-5">
        <button className="btn btn-md btn-secondary" onClick={onClose}>Cancel</button>
        <button className="btn btn-md btn-primary" onClick={save} disabled={saving}>{saving ? <Spinner className="w-4 h-4" /> : null}Add</button>
      </div>
    </Modal>
  );
}
