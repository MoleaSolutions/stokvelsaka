import { useState } from 'react';
import { Target, Plus, Pencil, Trash2, Wand2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useAsync } from '../../hooks/useAsync';
import { PageHeader, Modal, Spinner, EmptyState, StatusBadge } from '../../components/ui';
import { Field, FieldGrid, FormSection, Select, FormActions } from '../../components/Form';
import { listGoals, createGoal, updateGoal, deleteGoal, generateContributions } from '../../lib/api';
import { formatZAR, todayISO } from '../../lib/format';
import type { Goal } from '../../lib/types';

/** Human description of a goal's increment ramp. */
function incrementLabel(g: Goal): string {
  if (!g.increment_amount || !g.increment_period_years) return 'none';
  const unit = g.increment_mode === 'percent' ? `${g.increment_amount}%` : formatZAR(g.increment_amount);
  const method = g.increment_mode === 'percent' ? ` ${g.interest_method}` : '';
  return `${unit}${method} / ${g.increment_period_years}yr`;
}

export default function Goals() {
  const { activeMembership } = useAuth();
  const toast = useToast();
  const clubId = activeMembership!.club_id;
  const { data: goals, loading, reload } = useAsync(() => listGoals(clubId), [clubId]);
  const [editing, setEditing] = useState<Goal | null>(null);
  const [show, setShow] = useState(false);

  const remove = async (g: Goal) => {
    if (!confirm(`Delete "${g.name}"? This removes its contributions too.`)) return;
    try { await deleteGoal(g.id); toast.success('Goal deleted'); reload(); } catch (e: any) { toast.error(e.message); }
  };
  const generate = async (g: Goal) => {
    try { const n = await generateContributions(g.id); toast.success(n ? `Generated ${n} dues` : 'Already up to date'); }
    catch (e: any) { toast.error(e.message); }
  };

  return (
    <>
      <PageHeader title="Goals" subtitle="Define what members contribute, how often, and the penalty rules"
        action={<button className="btn btn-md btn-primary" onClick={() => { setEditing(null); setShow(true); }}><Plus className="w-4 h-4" /> New goal</button>} />

      {loading ? <div className="flex justify-center py-16"><Spinner className="w-7 h-7" /></div>
        : (goals ?? []).length === 0 ? (
          <EmptyState icon={<Target className="w-6 h-6" />} title="No goals yet"
            hint="A goal sets the contribution amount, frequency and due date that drives everything else."
            action={<button className="btn btn-md btn-primary" onClick={() => setShow(true)}><Plus className="w-4 h-4" /> Create goal</button>} />
        ) : (
          <div className="grid md:grid-cols-2 gap-4">
            {(goals ?? []).map((g) => (
              <div key={g.id} className="card p-5">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-bold text-gray-900 dark:text-gray-100">{g.name}</h3>
                    <p className="text-xs text-gray-500 capitalize">{g.frequency} · {formatZAR(g.contribution_amount)} / member</p>
                  </div>
                  <StatusBadge status={g.status} />
                </div>
                {g.description && <p className="text-sm text-gray-500 dark:text-gray-400 mt-2">{g.description}</p>}
                <div className="grid grid-cols-2 gap-2 mt-3 text-xs text-gray-500">
                  <span>Penalty: {g.penalty_type === 'none' ? 'none' : g.penalty_type === 'percent' ? `${g.penalty_amount}%` : formatZAR(g.penalty_amount)}</span>
                  <span>Grace: {g.penalty_grace_days} days</span>
                  <span>Increment: {incrementLabel(g)}</span>
                  <span>Proof: {g.proof_mode}</span>
                  <span>From: {g.start_date}</span>
                  {g.end_date && <span>To: {g.end_date}</span>}
                </div>
                <div className="flex gap-2 mt-4">
                  <button className="btn btn-sm btn-secondary flex-1" onClick={() => generate(g)}><Wand2 className="w-4 h-4" /> Generate dues</button>
                  <button className="btn btn-sm btn-ghost" onClick={() => { setEditing(g); setShow(true); }}><Pencil className="w-4 h-4" /></button>
                  <button className="btn btn-sm btn-ghost text-red-500" onClick={() => remove(g)}><Trash2 className="w-4 h-4" /></button>
                </div>
              </div>
            ))}
          </div>
        )}

      {show && <GoalForm clubId={clubId} goal={editing} onClose={() => setShow(false)} onSaved={() => { setShow(false); reload(); }} />}
    </>
  );
}

function GoalForm({ clubId, goal, onClose, onSaved }: { clubId: string; goal: Goal | null; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [f, setF] = useState({
    name: goal?.name ?? '', description: goal?.description ?? '',
    frequency: goal?.frequency ?? 'monthly',
    contribution_amount: String(goal?.contribution_amount ?? ''),
    increment_mode: goal?.increment_mode ?? 'fixed',
    interest_method: goal?.interest_method ?? 'simple',
    increment_amount: String(goal?.increment_amount ?? '0'),
    increment_period_years: String(goal?.increment_period_years ?? '0'),
    due_day: String(goal?.due_day ?? '1'),
    due_month: String(goal?.due_month ?? '1'),
    start_date: goal?.start_date ?? todayISO(),
    end_date: goal?.end_date ?? '',
    penalty_type: goal?.penalty_type ?? 'flat',
    penalty_amount: String(goal?.penalty_amount ?? '0'),
    penalty_grace_days: String(goal?.penalty_grace_days ?? '0'),
    proof_mode: goal?.proof_mode ?? 'attachment',
    status: goal?.status ?? 'active',
  });
  const [saving, setSaving] = useState(false);
  const set = (k: string, v: string) => setF((p) => ({ ...p, [k]: v }));
  const isPercent = f.increment_mode === 'percent';

  const save = async () => {
    if (!f.name.trim()) { toast.error('Name required'); return; }
    setSaving(true);
    const payload = {
      club_id: clubId, name: f.name.trim(), description: f.description || null, frequency: f.frequency,
      contribution_amount: Number(f.contribution_amount || 0),
      increment_mode: f.increment_mode,
      interest_method: f.interest_method,
      increment_amount: Number(f.increment_amount || 0),
      increment_period_years: Number(f.increment_period_years || 0),
      due_day: Number(f.due_day || 1),
      due_month: f.frequency === 'yearly' ? Number(f.due_month || 1) : null,
      start_date: f.start_date, end_date: f.end_date || null,
      penalty_type: f.penalty_type, penalty_amount: Number(f.penalty_amount || 0),
      penalty_grace_days: Number(f.penalty_grace_days || 0),
      proof_mode: f.proof_mode, status: f.status,
    };
    try {
      if (goal) await updateGoal(goal.id, payload as any);
      else await createGoal(payload as any);
      toast.success(goal ? 'Goal updated' : 'Goal created');
      onSaved();
    } catch (e: any) { toast.error(e.message); setSaving(false); }
  };

  return (
    <Modal open onClose={onClose} title={goal ? 'Edit goal' : 'New goal'} wide>
      <div className="space-y-6">
        {/* 1 — What & how often (lead with contribution + frequency) */}
        <FormSection title="Contribution">
          <FieldGrid cols={2}>
            <Field label="Name" required full>
              <input className="input" value={f.name} onChange={(e) => set('name', e.target.value)} placeholder="e.g. Monthly grocery savings" />
            </Field>
            <Field label="Contribution / member (R)" required>
              <input className="input" type="number" value={f.contribution_amount} onChange={(e) => set('contribution_amount', e.target.value)} />
            </Field>
            <Field label="Frequency">
              <Select value={f.frequency} onChange={(v) => set('frequency', v)}>
                <option value="weekly">Weekly</option><option value="monthly">Monthly</option><option value="yearly">Yearly</option>
              </Select>
            </Field>
            <Field label={`Due day ${f.frequency === 'weekly' ? '(1=Mon…7=Sun)' : '(of month)'}`}>
              <input className="input" type="number" value={f.due_day} onChange={(e) => set('due_day', e.target.value)} />
            </Field>
            {f.frequency === 'yearly' && (
              <Field label="Due month (1–12)">
                <input className="input" type="number" value={f.due_month} onChange={(e) => set('due_month', e.target.value)} />
              </Field>
            )}
            <Field label="Description" full>
              <input className="input" value={f.description} onChange={(e) => set('description', e.target.value)} />
            </Field>
            {/* Start & end date on the same row */}
            <Field label="Start date">
              <input className="input" type="date" value={f.start_date} onChange={(e) => set('start_date', e.target.value)} />
            </Field>
            <Field label="End date" hint="Optional">
              <input className="input" type="date" value={f.end_date} onChange={(e) => set('end_date', e.target.value)} />
            </Field>
          </FieldGrid>
        </FormSection>

        {/* 2 — Increment / interest */}
        <FormSection title="Increment" description="How the contribution grows over time.">
          <FieldGrid cols={2}>
            <Field label="Increment type">
              <Select value={f.increment_mode} onChange={(v) => set('increment_mode', v)}>
                <option value="fixed">Fixed amount (R)</option>
                <option value="percent">Percentage (%)</option>
              </Select>
            </Field>
            <Field label={isPercent ? 'Percentage (%)' : 'Amount (R)'}>
              <input className="input" type="number" value={f.increment_amount} onChange={(e) => set('increment_amount', e.target.value)} />
            </Field>
            <Field label="Applied every (years)">
              <input className="input" type="number" value={f.increment_period_years} onChange={(e) => set('increment_period_years', e.target.value)} />
            </Field>
            <Field label="Interest method" hint={isPercent ? 'Compound grows on the growing base' : 'Applies to percentage increments'}>
              <Select value={f.interest_method} onChange={(v) => set('interest_method', v)} disabled={!isPercent}>
                <option value="simple">Simple</option>
                <option value="compound">Compound</option>
              </Select>
            </Field>
          </FieldGrid>
        </FormSection>

        {/* 3 — Penalties */}
        <FormSection title="Penalties">
          <FieldGrid cols={2}>
            <Field label="Penalty type">
              <Select value={f.penalty_type} onChange={(v) => set('penalty_type', v)}>
                <option value="flat">Flat (R)</option><option value="percent">Percent (%)</option><option value="none">None</option>
              </Select>
            </Field>
            <Field label="Penalty amount">
              <input className="input" type="number" value={f.penalty_amount} onChange={(e) => set('penalty_amount', e.target.value)} disabled={f.penalty_type === 'none'} />
            </Field>
            <Field label="Grace days">
              <input className="input" type="number" value={f.penalty_grace_days} onChange={(e) => set('penalty_grace_days', e.target.value)} />
            </Field>
          </FieldGrid>
        </FormSection>

        {/* 4 — Proof & status */}
        <FormSection title="Proof & status">
          <FieldGrid cols={2}>
            <Field label="Proof of payment">
              <Select value={f.proof_mode} onChange={(v) => set('proof_mode', v)}>
                <option value="attachment">Upload attachment (POP)</option><option value="api">Ozow EFT (API)</option><option value="none">None</option>
              </Select>
            </Field>
            <Field label="Status">
              <Select value={f.status} onChange={(v) => set('status', v)}>
                <option value="active">Active</option><option value="draft">Draft</option><option value="closed">Closed</option>
              </Select>
            </Field>
          </FieldGrid>
        </FormSection>
      </div>

      <FormActions>
        <button className="btn btn-md btn-secondary" onClick={onClose}>Cancel</button>
        <button className="btn btn-md btn-primary" onClick={save} disabled={saving}>{saving ? <Spinner className="w-4 h-4" /> : null}{goal ? 'Save' : 'Create'}</button>
      </FormActions>
    </Modal>
  );
}
