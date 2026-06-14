import { useMemo, useState } from 'react';
import { AlertTriangle, Plus, Check, Ban } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useAsync } from '../../hooks/useAsync';
import { PageHeader, Modal, Spinner, EmptyState, StatusBadge } from '../../components/ui';
import { listPenalties, listMembers, createPenalty, updatePenalty } from '../../lib/api';
import { formatZAR, formatDate, memberName, todayISO } from '../../lib/format';
import type { Penalty, Member } from '../../lib/types';

export default function Penalties() {
  const { activeMembership } = useAuth();
  const toast = useToast();
  const clubId = activeMembership!.club_id;
  const { data, loading, reload } = useAsync(async () => {
    const [penalties, members] = await Promise.all([listPenalties(clubId), listMembers(clubId)]);
    return { penalties, members };
  }, [clubId]);
  const [show, setShow] = useState(false);

  const memberMap = useMemo(() => new Map((data?.members ?? []).map((m) => [m.id, m])), [data]);

  const resolve = async (p: Penalty, status: 'paid' | 'waived') => {
    try { await updatePenalty(p.id, { status, resolved_date: todayISO() }); toast.success(`Marked ${status}`); reload(); }
    catch (e: any) { toast.error(e.message); }
  };

  const outstanding = (data?.penalties ?? []).filter((p) => p.status === 'outstanding').reduce((a, p) => a + Number(p.amount), 0);

  return (
    <>
      <PageHeader title="Penalties" subtitle={`Outstanding: ${formatZAR(outstanding)}`}
        action={<button className="btn btn-md btn-primary" onClick={() => setShow(true)}><Plus className="w-4 h-4" /> Add penalty</button>} />

      {loading ? <div className="flex justify-center py-16"><Spinner className="w-7 h-7" /></div>
        : (data?.penalties ?? []).length === 0 ? (
          <EmptyState icon={<AlertTriangle className="w-6 h-6" />} title="No penalties"
            hint="Late penalties appear here automatically when you run “Apply penalties”, or add one manually." />
        ) : (
          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-surface-sunken dark:bg-gray-900 border-b border-gray-100 dark:border-gray-700">
                  <tr>
                    <th className="table-th">Member</th><th className="table-th">Reason</th><th className="table-th">Incurred</th>
                    <th className="table-th text-right">Amount</th><th className="table-th">Status</th><th className="table-th text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50 dark:divide-gray-700/50">
                  {(data?.penalties ?? []).map((p) => (
                    <tr key={p.id} className="hover:bg-surface-raised dark:hover:bg-gray-800/50">
                      <td className="table-td font-medium">{memberName(memberMap.get(p.member_id))}</td>
                      <td className="table-td text-xs">{p.reason}</td>
                      <td className="table-td text-xs">{formatDate(p.incurred_date)}</td>
                      <td className="table-td text-right">{formatZAR(p.amount)}</td>
                      <td className="table-td"><StatusBadge status={p.status} /></td>
                      <td className="table-td">
                        {p.status === 'outstanding' && (
                          <div className="flex items-center justify-end gap-1">
                            <button className="btn btn-sm btn-ghost text-emerald-600" title="Mark paid" onClick={() => resolve(p, 'paid')}><Check className="w-4 h-4" /></button>
                            <button className="btn btn-sm btn-ghost text-gray-400" title="Waive" onClick={() => resolve(p, 'waived')}><Ban className="w-4 h-4" /></button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

      {show && <PenaltyForm clubId={clubId} members={data?.members ?? []} onClose={() => setShow(false)} onSaved={() => { setShow(false); reload(); }} />}
    </>
  );
}

function PenaltyForm({ clubId, members, onClose, onSaved }: { clubId: string; members: Member[]; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [memberId, setMemberId] = useState(members[0]?.id ?? '');
  const [reason, setReason] = useState('Late payment');
  const [amount, setAmount] = useState('');
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (!memberId || !Number(amount)) { toast.error('Member and amount required'); return; }
    setSaving(true);
    try { await createPenalty({ club_id: clubId, member_id: memberId, reason, amount: Number(amount) }); toast.success('Penalty added'); onSaved(); }
    catch (e: any) { toast.error(e.message); setSaving(false); }
  };

  return (
    <Modal open onClose={onClose} title="Add penalty">
      <div className="space-y-3">
        <div><label className="label">Member</label>
          <select className="input" value={memberId} onChange={(e) => setMemberId(e.target.value)}>
            {members.map((m) => <option key={m.id} value={m.id}>{memberName(m)}</option>)}
          </select>
        </div>
        <div><label className="label">Reason</label><input className="input" value={reason} onChange={(e) => setReason(e.target.value)} /></div>
        <div><label className="label">Amount (R)</label><input className="input" type="number" value={amount} onChange={(e) => setAmount(e.target.value)} /></div>
      </div>
      <div className="flex justify-end gap-2 mt-5">
        <button className="btn btn-md btn-secondary" onClick={onClose}>Cancel</button>
        <button className="btn btn-md btn-primary" onClick={save} disabled={saving}>{saving ? <Spinner className="w-4 h-4" /> : null}Add</button>
      </div>
    </Modal>
  );
}
