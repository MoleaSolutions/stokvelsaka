import { useState } from 'react';
import { Save, UserCircle, HeartHandshake, Trash2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useAsync } from '../../hooks/useAsync';
import { PageHeader, Spinner } from '../../components/ui';
import { updateMember, listBeneficiaries, upsertBeneficiary, deleteBeneficiary } from '../../lib/api';
import type { Beneficiary } from '../../lib/types';

export default function Profile() {
  const { activeMembership, refreshMemberships } = useAuth();
  const toast = useToast();
  const m = activeMembership!;

  const [f, setF] = useState({
    first_name: m.first_name, last_name: m.last_name ?? '', email: m.email ?? '',
    phone: m.phone ?? '', id_number: m.id_number ?? '',
  });
  const [saving, setSaving] = useState(false);
  const set = (k: string, v: string) => setF((p) => ({ ...p, [k]: v }));

  const save = async () => {
    setSaving(true);
    try { await updateMember(m.id, f as any); await refreshMemberships(); toast.success('Profile saved'); }
    catch (e: any) { toast.error(e.message); } finally { setSaving(false); }
  };

  return (
    <>
      <PageHeader title="My profile" subtitle={`${m.club.name} · ${m.society_role ?? 'Member'} (${m.role})`}
        action={<button className="btn btn-md btn-primary" onClick={save} disabled={saving}>{saving ? <Spinner className="w-4 h-4" /> : <Save className="w-4 h-4" />} Save</button>} />

      <div className="grid lg:grid-cols-2 gap-6">
        <section className="card p-5">
          <h2 className="font-bold flex items-center gap-2 mb-4"><UserCircle className="w-4 h-4 text-brand-600" /> Personal details</h2>
          <div className="grid sm:grid-cols-2 gap-3">
            <div><label className="label">First name</label><input className="input" value={f.first_name} onChange={(e) => set('first_name', e.target.value)} /></div>
            <div><label className="label">Last name</label><input className="input" value={f.last_name} onChange={(e) => set('last_name', e.target.value)} /></div>
            <div><label className="label">Email</label><input className="input" value={f.email} onChange={(e) => set('email', e.target.value)} /></div>
            <div><label className="label">Phone</label><input className="input" value={f.phone} onChange={(e) => set('phone', e.target.value)} /></div>
            <div className="sm:col-span-2"><label className="label">ID number</label><input className="input" value={f.id_number} onChange={(e) => set('id_number', e.target.value)} /></div>
          </div>
        </section>

        <MyBeneficiaries clubId={m.club_id} memberId={m.id} />
      </div>
    </>
  );
}

function MyBeneficiaries({ clubId, memberId }: { clubId: string; memberId: string }) {
  const toast = useToast();
  const { data, loading, reload } = useAsync(() => listBeneficiaries(clubId, memberId), [memberId]);
  const [form, setForm] = useState({ full_name: '', relationship: '', phone: '', email: '', additional_info: '' });
  const [saving, setSaving] = useState(false);
  const set = (k: string, v: string) => setForm((p) => ({ ...p, [k]: v }));

  const add = async () => {
    if (!form.full_name.trim()) { toast.error('Name required'); return; }
    setSaving(true);
    try {
      await upsertBeneficiary({ club_id: clubId, member_id: memberId, ...form });
      setForm({ full_name: '', relationship: '', phone: '', email: '', additional_info: '' });
      reload();
    } catch (e: any) { toast.error(e.message); } finally { setSaving(false); }
  };
  const remove = async (b: Beneficiary) => { await deleteBeneficiary(b.id); reload(); };

  return (
    <section className="card p-5">
      <h2 className="font-bold flex items-center gap-2 mb-4"><HeartHandshake className="w-4 h-4 text-brand-600" /> My beneficiaries</h2>
      {loading ? <Spinner /> : (
        <div className="space-y-2 mb-4">
          {(data ?? []).length === 0 && <p className="text-sm text-gray-500">No beneficiaries yet.</p>}
          {(data ?? []).map((b) => (
            <div key={b.id} className="flex items-center justify-between bg-surface-sunken dark:bg-gray-900 rounded-lg px-3 py-2">
              <div className="text-sm"><span className="font-medium">{b.full_name}</span><span className="text-gray-400"> · {b.relationship || 'n/a'}</span><div className="text-xs text-gray-500">{[b.phone, b.email].filter(Boolean).join(' · ')}</div></div>
              <button className="btn btn-sm btn-ghost text-red-500" onClick={() => remove(b)}><Trash2 className="w-4 h-4" /></button>
            </div>
          ))}
        </div>
      )}
      <div className="grid sm:grid-cols-2 gap-2">
        <input className="input" placeholder="Full name *" value={form.full_name} onChange={(e) => set('full_name', e.target.value)} />
        <input className="input" placeholder="Relationship" value={form.relationship} onChange={(e) => set('relationship', e.target.value)} />
        <input className="input" placeholder="Phone" value={form.phone} onChange={(e) => set('phone', e.target.value)} />
        <input className="input" placeholder="Email" value={form.email} onChange={(e) => set('email', e.target.value)} />
        <input className="input sm:col-span-2" placeholder="Additional info" value={form.additional_info} onChange={(e) => set('additional_info', e.target.value)} />
      </div>
      <div className="flex justify-end mt-3"><button className="btn btn-md btn-primary" onClick={add} disabled={saving}>Add beneficiary</button></div>
    </section>
  );
}
