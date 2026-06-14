import { useState } from 'react';
import { UserPlus, Pencil, Trash2, Users, HeartHandshake, Search } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useAsync } from '../../hooks/useAsync';
import { PageHeader, Modal, Spinner, EmptyState, StatusBadge } from '../../components/ui';
import {
  listMembers, createMember, updateMember, deleteMember,
  listBeneficiaries, upsertBeneficiary, deleteBeneficiary,
} from '../../lib/api';
import { memberName } from '../../lib/format';
import type { Member, Beneficiary } from '../../lib/types';

const SOCIETY_ROLES = ['Chairperson', 'Treasurer', 'Secretary', 'Deputy', 'Member'];

export default function Members() {
  const { activeMembership } = useAuth();
  const toast = useToast();
  const clubId = activeMembership!.club_id;

  const { data: members, loading, reload } = useAsync(() => listMembers(clubId), [clubId]);
  const [q, setQ] = useState('');
  const [editing, setEditing] = useState<Member | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [benFor, setBenFor] = useState<Member | null>(null);

  const filtered = (members ?? []).filter((m) =>
    memberName(m).toLowerCase().includes(q.toLowerCase()) || (m.email ?? '').toLowerCase().includes(q.toLowerCase()));

  const openNew = () => { setEditing(null); setShowForm(true); };
  const openEdit = (m: Member) => { setEditing(m); setShowForm(true); };

  const remove = async (m: Member) => {
    if (!confirm(`Remove ${memberName(m)} from the club?`)) return;
    try { await deleteMember(m.id); toast.success('Member removed'); reload(); }
    catch (e: any) { toast.error(e.message); }
  };

  return (
    <>
      <PageHeader title="Members" subtitle="Manage who's in the stokvel and their access"
        action={<button className="btn btn-md btn-primary" onClick={openNew}><UserPlus className="w-4 h-4" /> Add member</button>} />

      <div className="relative mb-4 max-w-sm">
        <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input className="input pl-9" placeholder="Search members…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      {loading ? <div className="flex justify-center py-16"><Spinner className="w-7 h-7" /></div>
        : filtered.length === 0 ? (
          <EmptyState icon={<Users className="w-6 h-6" />} title="No members yet"
            hint="Add members to start tracking contributions." action={<button className="btn btn-md btn-primary" onClick={openNew}><UserPlus className="w-4 h-4" /> Add member</button>} />
        ) : (
          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-surface-sunken dark:bg-gray-900 border-b border-gray-100 dark:border-gray-700">
                  <tr>
                    <th className="table-th">Name</th><th className="table-th">Society role</th>
                    <th className="table-th">Access</th><th className="table-th">Contact</th>
                    <th className="table-th">Status</th><th className="table-th text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50 dark:divide-gray-700/50">
                  {filtered.map((m) => (
                    <tr key={m.id} className="hover:bg-surface-raised dark:hover:bg-gray-800/50">
                      <td className="table-td font-medium text-gray-900 dark:text-gray-100">{memberName(m)}</td>
                      <td className="table-td">{m.society_role ?? '—'}</td>
                      <td className="table-td"><span className={`badge ${m.role === 'admin' ? 'badge-brand' : 'badge-gray'}`}>{m.role}</span></td>
                      <td className="table-td text-xs">{m.email ?? '—'}<br />{m.phone ?? ''}</td>
                      <td className="table-td"><StatusBadge status={m.status} /></td>
                      <td className="table-td">
                        <div className="flex items-center justify-end gap-1">
                          <button className="btn btn-sm btn-ghost" title="Beneficiaries" onClick={() => setBenFor(m)}><HeartHandshake className="w-4 h-4" /></button>
                          <button className="btn btn-sm btn-ghost" onClick={() => openEdit(m)}><Pencil className="w-4 h-4" /></button>
                          <button className="btn btn-sm btn-ghost text-red-500" onClick={() => remove(m)}><Trash2 className="w-4 h-4" /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

      {showForm && (
        <MemberForm clubId={clubId} member={editing} onClose={() => setShowForm(false)}
          onSaved={() => { setShowForm(false); reload(); }} />
      )}
      {benFor && <BeneficiariesModal member={benFor} onClose={() => setBenFor(null)} />}
    </>
  );
}

function MemberForm({ clubId, member, onClose, onSaved }: {
  clubId: string; member: Member | null; onClose: () => void; onSaved: () => void;
}) {
  const toast = useToast();
  const [form, setForm] = useState({
    first_name: member?.first_name ?? '', last_name: member?.last_name ?? '',
    email: member?.email ?? '', phone: member?.phone ?? '', id_number: member?.id_number ?? '',
    role: member?.role ?? 'member', society_role: member?.society_role ?? 'Member',
    status: member?.status ?? 'active',
  });
  const [saving, setSaving] = useState(false);
  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const save = async () => {
    if (!form.first_name.trim()) { toast.error('First name is required'); return; }
    setSaving(true);
    try {
      if (member) await updateMember(member.id, form as any);
      else await createMember({ club_id: clubId, ...form } as any);
      toast.success(member ? 'Member updated' : 'Member added');
      onSaved();
    } catch (e: any) { toast.error(e.message); setSaving(false); }
  };

  return (
    <Modal open onClose={onClose} title={member ? 'Edit member' : 'Add member'} wide>
      <div className="grid sm:grid-cols-2 gap-3">
        <div><label className="label">First name *</label><input className="input" value={form.first_name} onChange={(e) => set('first_name', e.target.value)} /></div>
        <div><label className="label">Last name</label><input className="input" value={form.last_name} onChange={(e) => set('last_name', e.target.value)} /></div>
        <div><label className="label">Email</label><input className="input" type="email" value={form.email} onChange={(e) => set('email', e.target.value)} /></div>
        <div><label className="label">Phone</label><input className="input" value={form.phone} onChange={(e) => set('phone', e.target.value)} /></div>
        <div><label className="label">ID number</label><input className="input" value={form.id_number} onChange={(e) => set('id_number', e.target.value)} /></div>
        <div><label className="label">Society role</label>
          <select className="input" value={form.society_role} onChange={(e) => set('society_role', e.target.value)}>
            {SOCIETY_ROLES.map((r) => <option key={r}>{r}</option>)}
          </select>
        </div>
        <div><label className="label">Access role</label>
          <select className="input" value={form.role} onChange={(e) => set('role', e.target.value)}>
            <option value="member">Member</option><option value="admin">Administration</option>
          </select>
        </div>
        <div><label className="label">Status</label>
          <select className="input" value={form.status} onChange={(e) => set('status', e.target.value)}>
            <option value="active">Active</option>
            <option value="invited">Invited (can self-register with this email)</option>
            <option value="suspended">Suspended</option>
            <option value="exited">Exited</option>
          </select>
        </div>
      </div>
      <div className="flex justify-end gap-2 mt-5">
        <button className="btn btn-md btn-secondary" onClick={onClose}>Cancel</button>
        <button className="btn btn-md btn-primary" onClick={save} disabled={saving}>{saving ? <Spinner className="w-4 h-4" /> : null}{member ? 'Save' : 'Add'}</button>
      </div>
    </Modal>
  );
}

function BeneficiariesModal({ member, onClose }: { member: Member; onClose: () => void }) {
  const toast = useToast();
  const { data, loading, reload } = useAsync(() => listBeneficiaries(member.club_id, member.id), [member.id]);
  const [form, setForm] = useState({ full_name: '', relationship: '', phone: '', email: '', additional_info: '' });
  const [saving, setSaving] = useState(false);
  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const add = async () => {
    if (!form.full_name.trim()) { toast.error('Name required'); return; }
    setSaving(true);
    try {
      await upsertBeneficiary({ club_id: member.club_id, member_id: member.id, ...form });
      setForm({ full_name: '', relationship: '', phone: '', email: '', additional_info: '' });
      reload();
    } catch (e: any) { toast.error(e.message); } finally { setSaving(false); }
  };
  const remove = async (b: Beneficiary) => { await deleteBeneficiary(b.id); reload(); };

  return (
    <Modal open onClose={onClose} title={`Beneficiaries · ${memberName(member)}`} wide>
      {loading ? <Spinner /> : (
        <div className="space-y-2 mb-4">
          {(data ?? []).length === 0 && <p className="text-sm text-gray-500">No beneficiaries yet.</p>}
          {(data ?? []).map((b) => (
            <div key={b.id} className="flex items-center justify-between bg-surface-sunken dark:bg-gray-900 rounded-lg px-3 py-2">
              <div className="text-sm">
                <span className="font-medium text-gray-900 dark:text-gray-100">{b.full_name}</span>
                <span className="text-gray-400"> · {b.relationship || 'relation n/a'}</span>
                <div className="text-xs text-gray-500">{[b.phone, b.email].filter(Boolean).join(' · ')}</div>
              </div>
              <button className="btn btn-sm btn-ghost text-red-500" onClick={() => remove(b)}><Trash2 className="w-4 h-4" /></button>
            </div>
          ))}
        </div>
      )}
      <div className="border-t border-gray-100 dark:border-gray-700 pt-4 grid sm:grid-cols-2 gap-3">
        <input className="input" placeholder="Full name *" value={form.full_name} onChange={(e) => set('full_name', e.target.value)} />
        <input className="input" placeholder="Relationship" value={form.relationship} onChange={(e) => set('relationship', e.target.value)} />
        <input className="input" placeholder="Phone" value={form.phone} onChange={(e) => set('phone', e.target.value)} />
        <input className="input" placeholder="Email" value={form.email} onChange={(e) => set('email', e.target.value)} />
        <input className="input sm:col-span-2" placeholder="Additional info" value={form.additional_info} onChange={(e) => set('additional_info', e.target.value)} />
      </div>
      <div className="flex justify-end mt-4"><button className="btn btn-md btn-primary" onClick={add} disabled={saving}>Add beneficiary</button></div>
    </Modal>
  );
}
