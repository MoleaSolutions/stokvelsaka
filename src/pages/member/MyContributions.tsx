import { useMemo, useState } from 'react';
import { Wallet, Upload, FileText, Banknote, CalendarClock, Check, Pencil } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useAsync } from '../../hooks/useAsync';
import { PageHeader, Modal, Spinner, EmptyState, StatusBadge } from '../../components/ui';
import { DataTable, type Column } from '../../components/DataTable';
import { Field, FieldGrid, Select, FormActions } from '../../components/Form';
import {
  listContributions, listGoals, uploadProofOfPayment, getProofUrl,
  recordPayment, listExtensionRequests, requestExtension,
} from '../../lib/api';
import { formatZAR, formatDate, todayISO } from '../../lib/format';
import type { Contribution, ExtensionRequest } from '../../lib/types';

export default function MyContributions() {
  const { activeMembership } = useAuth();
  const toast = useToast();
  const clubId = activeMembership!.club_id;
  const memberId = activeMembership!.id;

  const { data, loading, reload } = useAsync(async () => {
    const [contribs, goals, extensions] = await Promise.all([
      listContributions(clubId, { memberId }), listGoals(clubId), listExtensionRequests(clubId, memberId),
    ]);
    return { contribs, goals, extensions };
  }, [clubId, memberId]);

  const goalMap = useMemo(() => new Map((data?.goals ?? []).map((g) => [g.id, g])), [data]);
  const extMap = useMemo(
    () => new Map((data?.extensions ?? []).map((e) => [e.contribution_id, e])),
    [data]
  );

  const [paying, setPaying] = useState<Contribution | null>(null);
  const [extending, setExtending] = useState<Contribution | null>(null);

  const upload = async (c: Contribution, file: File) => {
    try { await uploadProofOfPayment(c, file); toast.success('Proof uploaded — your admin will confirm the payment'); reload(); }
    catch (e: any) { toast.error(e.message); }
  };
  const viewPop = async (path: string) => { const url = await getProofUrl(path); if (url) window.open(url, '_blank'); };

  const extBadge = (e?: ExtensionRequest) => {
    if (!e) return null;
    const tone = e.status === 'approved' ? 'badge-green' : e.status === 'declined' ? 'badge-red' : 'badge-amber';
    return <span className={`badge ${tone} ml-1`} title={`Extension to ${formatDate(e.requested_due_date)}`}>ext: {e.status}</span>;
  };

  const columns: Column<Contribution>[] = [
    { header: 'Goal', className: 'text-xs', cell: (c) => goalMap.get(c.goal_id)?.name ?? '—' },
    { header: 'Period', className: 'text-xs', cell: (c) => <>{c.period_label}{c.is_advance && <span className="badge badge-brand ml-1">advance</span>}{extBadge(extMap.get(c.id))}</> },
    { header: 'Due', className: 'text-xs', cell: (c) => formatDate(c.due_date) },
    { header: 'Amount', align: 'right', cell: (c) => formatZAR(c.amount_due) },
    { header: 'Paid', align: 'right', cell: (c) => formatZAR(c.amount_paid) },
    { header: 'Status', cell: (c) => <StatusBadge status={c.computed_status ?? c.status} /> },
    {
      header: 'Actions', align: 'right', cell: (c) => {
        const st = c.computed_status ?? c.status;
        const open = st !== 'paid' && st !== 'waived';
        // Manual proof editing is allowed unless this goal uses an API integration (Ozow).
        const manualProof = goalMap.get(c.goal_id)?.proof_mode !== 'api';
        return (
          <div className="flex items-center justify-end gap-1">
            {open && <button className="btn btn-sm btn-ghost text-brand-600" title="Record / declare payment" onClick={() => setPaying(c)}><Banknote className="w-4 h-4" /></button>}
            {open && <button className="btn btn-sm btn-ghost text-amber-600" title="Request more time" onClick={() => setExtending(c)}><CalendarClock className="w-4 h-4" /></button>}
            {c.pop_url && <button className="btn btn-sm btn-ghost" title="View proof" onClick={() => viewPop(c.pop_url!)}><FileText className="w-4 h-4" /></button>}
            {manualProof && (c.pop_url
              ? <label className="btn btn-sm btn-ghost cursor-pointer text-gray-500" title="Replace proof"><Pencil className="w-4 h-4" /><input type="file" className="hidden" accept="image/*,application/pdf" onChange={(e) => e.target.files?.[0] && upload(c, e.target.files[0])} /></label>
              : open
                ? <label className="btn btn-sm btn-ghost cursor-pointer" title="Upload proof"><Upload className="w-4 h-4" /><input type="file" className="hidden" accept="image/*,application/pdf" onChange={(e) => e.target.files?.[0] && upload(c, e.target.files[0])} /></label>
                : null)}
            {!c.pop_url && !open && !manualProof && '—'}
          </div>
        );
      },
    },
  ];

  return (
    <>
      <PageHeader title="My contributions" subtitle="Pay, attach proof, or ask for more time" />

      {loading ? <div className="flex justify-center py-16"><Spinner className="w-7 h-7" /></div>
        : (
          <DataTable
            rows={data?.contribs ?? []}
            columns={columns}
            rowKey={(c) => c.id}
            pageSize={12}
            empty={<EmptyState icon={<Wallet className="w-6 h-6" />} title="Nothing due yet"
              hint="Once your admin sets up goals, your contributions will appear here." />}
          />
        )}

      {paying && (
        <MemberPaymentModal c={paying} onClose={() => setPaying(null)} onSaved={() => { setPaying(null); reload(); }} />
      )}
      {extending && (
        <ExtensionModal c={extending} memberId={memberId}
          existing={extMap.get(extending.id)} onClose={() => setExtending(null)} onSaved={() => { setExtending(null); reload(); }} />
      )}
    </>
  );
}

function MemberPaymentModal({ c, onClose, onSaved }: { c: Contribution; onClose: () => void; onSaved: () => void }) {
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
      await recordPayment(c, {
        amount: amt, payment_method: method, reference,
        paid_at: new Date(paidAt).toISOString(),
        notes: 'Declared by member',
      });
      toast.success('Payment recorded — your treasurer will reconcile it');
      onSaved();
    } catch (e: any) { toast.error(e.message); setSaving(false); }
  };

  return (
    <Modal open onClose={onClose} title="Record payment">
      <div className="bg-surface-sunken dark:bg-gray-900 rounded-lg p-3 mb-4 text-sm flex justify-between">
        <span className="text-gray-500">Outstanding</span>
        <span className="font-bold">{formatZAR(balance)}</span>
      </div>
      <FieldGrid cols={2}>
        <Field label="Amount (R)"><input className="input" type="number" value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus /></Field>
        <Field label="Paid on"><input className="input" type="date" value={paidAt} onChange={(e) => setPaidAt(e.target.value)} /></Field>
        <Field label="Method">
          <Select value={method} onChange={setMethod}>
            <option value="eft">EFT</option><option value="ozow">Ozow</option><option value="cash">Cash</option><option value="pop">POP</option><option value="other">Other</option>
          </Select>
        </Field>
        <Field label="Reference"><input className="input" value={reference} onChange={(e) => setReference(e.target.value)} placeholder="optional" /></Field>
      </FieldGrid>
      <p className="text-2xs text-gray-400 mt-3 flex items-center gap-1"><Check className="w-3 h-3" /> Paying before the due date is automatically flagged as an advance.</p>
      <FormActions>
        <button className="btn btn-md btn-secondary" onClick={onClose}>Cancel</button>
        <button className="btn btn-md btn-primary" onClick={save} disabled={saving}>{saving ? <Spinner className="w-4 h-4" /> : null}Record</button>
      </FormActions>
    </Modal>
  );
}

function ExtensionModal({ c, memberId, existing, onClose, onSaved }: {
  c: Contribution; memberId: string; existing?: ExtensionRequest; onClose: () => void; onSaved: () => void;
}) {
  const toast = useToast();
  const [date, setDate] = useState(existing?.requested_due_date ?? c.due_date);
  const [reason, setReason] = useState(existing?.reason ?? '');
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (!date) { toast.error('Choose a date'); return; }
    setSaving(true);
    try {
      await requestExtension({
        club_id: c.club_id, contribution_id: c.id, member_id: memberId,
        requested_due_date: date, reason: reason || undefined,
      });
      toast.success('Extension requested — leadership will review it');
      onSaved();
    } catch (e: any) { toast.error(e.message); setSaving(false); }
  };

  return (
    <Modal open onClose={onClose} title="Request more time">
      {existing && (
        <div className="mb-4 text-xs rounded-lg p-2 bg-surface-sunken dark:bg-gray-900">
          Current request: <span className="font-semibold capitalize">{existing.status}</span>
          {existing.status === 'approved' && ' — no penalty will apply before the new date.'}
        </div>
      )}
      <FieldGrid cols={1}>
        <Field label="New expected payment date" hint="If approved, no penalty applies before this date">
          <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <Field label="Reason">
          <textarea className="input min-h-[70px]" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Briefly explain why you need more time" />
        </Field>
      </FieldGrid>
      <FormActions>
        <button className="btn btn-md btn-secondary" onClick={onClose}>Cancel</button>
        <button className="btn btn-md btn-primary" onClick={save} disabled={saving}>{saving ? <Spinner className="w-4 h-4" /> : null}Send request</button>
      </FormActions>
    </Modal>
  );
}
