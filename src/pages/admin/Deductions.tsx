import { useMemo, useState } from 'react';
import { MinusCircle, Plus, Pencil, Trash2, AlertTriangle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useAsync } from '../../hooks/useAsync';
import { PageHeader, Modal, Spinner, EmptyState } from '../../components/ui';
import { DataTable, type Column } from '../../components/DataTable';
import { Field, FieldGrid, Select, FormActions } from '../../components/Form';
import { listDeductions, listMembers, createDeduction, updateDeduction, deleteDeduction, getFinancials } from '../../lib/api';
import { formatZAR, formatDate, memberName, todayISO } from '../../lib/format';
import type { Member, Deduction } from '../../lib/types';

const CATEGORIES = ['Bank charges', 'Admin fee', 'Payout', 'Event cost', 'Refund', 'Other'];

export default function Deductions() {
  const { activeMembership } = useAuth();
  const toast = useToast();
  const clubId = activeMembership!.club_id;
  const { data, loading, reload } = useAsync(async () => {
    const [deductions, members, financials] = await Promise.all([
      listDeductions(clubId), listMembers(clubId), getFinancials(clubId),
    ]);
    return { deductions, members, financials };
  }, [clubId]);
  const [editing, setEditing] = useState<Deduction | null>(null);
  const [show, setShow] = useState(false);

  const memberMap = useMemo(() => new Map((data?.members ?? []).map((m) => [m.id, m])), [data]);
  const total = (data?.deductions ?? []).reduce((a, d) => a + Number(d.amount), 0);
  const collected = Number(data?.financials?.total_collected ?? 0);
  const available = Math.max(0, collected - total); // money still in the club

  const remove = async (id: string) => {
    if (!confirm('Delete this record?')) return;
    try { await deleteDeduction(id); reload(); } catch (e: any) { toast.error(e.message); }
  };

  const columns: Column<Deduction>[] = [
    { header: 'Date', className: 'text-xs whitespace-nowrap', cell: (d) => formatDate(d.deduction_date) },
    { header: 'Category', cell: (d) => d.category ?? '—' },
    { header: 'Description', className: 'text-xs', cell: (d) => d.description ?? '—' },
    { header: 'Member', className: 'text-xs', cell: (d) => d.member_id ? memberName(memberMap.get(d.member_id)) : 'Club-wide' },
    { header: 'Amount', align: 'right', cell: (d) => formatZAR(d.amount) },
    {
      header: '', align: 'right', cell: (d) => (
        <div className="flex items-center justify-end gap-1">
          <button className="btn btn-sm btn-ghost" onClick={() => { setEditing(d); setShow(true); }}><Pencil className="w-4 h-4" /></button>
          <button className="btn btn-sm btn-ghost text-red-500" onClick={() => remove(d.id)}><Trash2 className="w-4 h-4" /></button>
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader title="Deductions" subtitle="Record-keeping for money that moves outside the app"
        action={<button className="btn btn-md btn-primary" onClick={() => { setEditing(null); setShow(true); }}><Plus className="w-4 h-4" /> Add deduction</button>} />

      {/* Balance summary */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mb-6">
        <div className="stat-card"><span className="stat-label">Collected to date</span><span className="stat-value">{formatZAR(collected)}</span></div>
        <div className="stat-card"><span className="stat-label">Total deductions</span><span className="stat-value">{formatZAR(total)}</span></div>
        <div className="stat-card"><span className="stat-label">Available in club</span><span className={`stat-value ${available <= 0 ? 'text-red-500' : ''}`}>{formatZAR(available)}</span></div>
      </div>

      {loading ? <div className="flex justify-center py-16"><Spinner className="w-7 h-7" /></div>
        : (
          <DataTable
            rows={data?.deductions ?? []}
            columns={columns}
            rowKey={(d) => d.id}
            pageSize={12}
            empty={<EmptyState icon={<MinusCircle className="w-6 h-6" />} title="No deductions logged"
              hint="Track bank charges, payouts and event costs here for the record." />}
          />
        )}

      {show && (
        <DeductionForm
          clubId={clubId}
          members={data?.members ?? []}
          deduction={editing}
          available={available}
          onClose={() => setShow(false)}
          onSaved={() => { setShow(false); reload(); }}
        />
      )}
    </>
  );
}

function DeductionForm({ clubId, members, deduction, available, onClose, onSaved }: {
  clubId: string; members: Member[]; deduction: Deduction | null; available: number; onClose: () => void; onSaved: () => void;
}) {
  const toast = useToast();
  const [f, setF] = useState({
    category: deduction?.category ?? 'Bank charges',
    description: deduction?.description ?? '',
    amount: String(deduction?.amount ?? ''),
    member_id: deduction?.member_id ?? '',
    deduction_date: deduction?.deduction_date ?? todayISO(),
  });
  const [saving, setSaving] = useState(false);
  const set = (k: string, v: string) => setF((p) => ({ ...p, [k]: v }));

  // Editing an existing record frees up its previous amount.
  const cap = available + (deduction ? Number(deduction.amount) : 0);
  const amount = Number(f.amount || 0);
  const overCap = amount > cap;

  const save = async () => {
    if (!amount) { toast.error('Amount required'); return; }
    if (overCap) { toast.error(`Deduction exceeds available funds (${formatZAR(cap)})`); return; }
    setSaving(true);
    const payload = {
      category: f.category, description: f.description || null,
      amount, member_id: f.member_id || null, deduction_date: f.deduction_date,
    };
    try {
      if (deduction) await updateDeduction(deduction.id, payload as any);
      else await createDeduction({ club_id: clubId, ...payload } as any);
      toast.success(deduction ? 'Deduction updated' : 'Deduction logged');
      onSaved();
    } catch (e: any) { toast.error(e.message); setSaving(false); }
  };

  return (
    <Modal open onClose={onClose} title={deduction ? 'Edit deduction' : 'Add deduction'}>
      <FieldGrid cols={2}>
        <Field label="Category">
          <Select value={f.category} onChange={(v) => set('category', v)}>
            {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </Select>
        </Field>
        <Field label="Date">
          <input className="input" type="date" value={f.deduction_date} onChange={(e) => set('deduction_date', e.target.value)} />
        </Field>
        <Field label="Amount (R)" full error={overCap ? `Max ${formatZAR(cap)} available` : undefined}
          hint={`Available in club: ${formatZAR(cap)}`}>
          <input className="input" type="number" value={f.amount} onChange={(e) => set('amount', e.target.value)} />
        </Field>
        <Field label="Member (optional)" full hint="Leave as club-wide if not member-specific">
          <Select value={f.member_id} onChange={(v) => set('member_id', v)}>
            <option value="">Club-wide</option>
            {members.map((m) => <option key={m.id} value={m.id}>{memberName(m)}</option>)}
          </Select>
        </Field>
        <Field label="Description" full>
          <input className="input" value={f.description} onChange={(e) => set('description', e.target.value)} />
        </Field>
      </FieldGrid>

      {overCap && (
        <div className="mt-3 flex items-start gap-2 text-xs text-red-600 bg-red-50 dark:bg-red-900/20 rounded-lg p-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          Deductions can't exceed the money available in the club ({formatZAR(cap)}).
        </div>
      )}

      <FormActions>
        <button className="btn btn-md btn-secondary" onClick={onClose}>Cancel</button>
        <button className="btn btn-md btn-primary" onClick={save} disabled={saving || overCap}>
          {saving ? <Spinner className="w-4 h-4" /> : null}{deduction ? 'Save' : 'Add'}
        </button>
      </FormActions>
    </Modal>
  );
}
