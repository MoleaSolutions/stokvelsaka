import { useState } from 'react';
import { UserPlus, Pencil, Trash2, Users, HeartHandshake, Search } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useAsync } from '../../hooks/useAsync';
import { PageHeader, Modal, Spinner, EmptyState, StatusBadge } from '../../components/ui';
import { DataTable, type Column } from '../../components/DataTable';
import { Field, FieldGrid, Select, FormActions } from '../../components/Form';
import {
  listMembers, createMember, updateMember, deleteMember, sendMemberInvite,
  listBeneficiaries, upsertBeneficiary, deleteBeneficiary,
} from '../../lib/api';
import { memberName } from '../../lib/format';
import { RELATIONSHIPS } from '../../lib/constants';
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

  const columns: Column<Member>[] = [
    { header: 'Name', cell: (m) => <span className="font-medium text-gray-900 dark:text-gray-100">{memberName(m)}</span> },
    { header: 'Society role', cell: (m) => m.society_role ?? '—' },
    { header: 'Access', cell: (m) => <span className={`badge ${m.role === 'admin' ? 'badge-brand' : 'badge-gray'}`}>{m.role}</span> },
    { header: 'Contact', className: 'text-xs', cell: (m) => <>{m.email ?? '—'}<br />{m.phone ?? ''}</> },
    { header: 'Status', cell: (m) => <StatusBadge status={m.status} /> },
    {
      header: 'Actions', align: 'right', cell: (m) => (
        <div className="flex items-center justify-end gap-1">
          <button className="btn btn-sm btn-ghost" title="Beneficiaries" onClick={() => setBenFor(m)}><HeartHandshake className="w-4 h-4" /></button>
          <button className="btn btn-sm btn-ghost" onClick={() => openEdit(m)}><Pencil className="w-4 h-4" /></button>
          <button className="btn btn-sm btn-ghost text-red-500" onClick={() => remove(m)}><Trash2 className="w-4 h-4" /></button>
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader title="Members" subtitle="Manage who's in the stokvel and their access"
        action={<button className="btn btn-md btn-primary" onClick={openNew}><UserPlus className="w-4 h-4" /> Add member</button>} />

      <div className="relative mb-4 max-w-sm">
        <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input className="input pl-9" placeholder="Search members…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      {loading ? <div className="flex justify-center py-16"><Spinner className="w-7 h-7" /></div>
        : (
          <DataTable
            rows={filtered}
            columns={columns}
            rowKey={(m) => m.id}
            pageSize={12}
            empty={<EmptyState icon={<Users className="w-6 h-6" />} title="No members yet"
              hint="Add members to start tracking contributions." action={<button className="btn btn-md btn-primary" onClick={openNew}><UserPlus className="w-4 h-4" /> Add member</button>} />}
          />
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
    status: member?.status ?? (member ? 'active' : 'invited'),
  });
  const [sendInvite, setSendInvite] = useState(!member); // default on for new members
  const [saving, setSaving] = useState(false);
  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const save = async () => {
    if (!form.first_name.trim()) { toast.error('First name is required'); return; }
    setSaving(true);
    try {
      if (member) {
        await updateMember(member.id, form as any);
        toast.success('Member updated');
      } else {
        await createMember({ club_id: clubId, ...form } as any);
        if (sendInvite && form.email.trim()) {
          const res = await sendMemberInvite(form.email.trim(), clubId);
          res.ok ? toast.success('Member added · verification link sent')
                 : toast.info(`Member added · ${res.message}`);
        } else {
          toast.success('Member added');
        }
      }
      onSaved();
    } catch (e: any) { toast.error(e.message); setSaving(false); }
  };

  return (
    <Modal open onClose={onClose} title={member ? 'Edit member' : 'Add member'} wide>
      <FieldGrid cols={2}>
        <Field label="First name" required><input className="input" value={form.first_name} onChange={(e) => set('first_name', e.target.value)} /></Field>
        <Field label="Last name"><input className="input" value={form.last_name} onChange={(e) => set('last_name', e.target.value)} /></Field>
        <Field label="Email" hint={!member ? 'Used for the verification/invite link' : undefined}><input className="input" type="email" value={form.email} onChange={(e) => set('email', e.target.value)} /></Field>
        <Field label="Phone"><input className="input" value={form.phone} onChange={(e) => set('phone', e.target.value)} /></Field>
        <Field label="ID number" full><input className="input" value={form.id_number} onChange={(e) => set('id_number', e.target.value)} /></Field>
        <Field label="Society role">
          <Select value={form.society_role} onChange={(v) => set('society_role', v)}>
            {SOCIETY_ROLES.map((r) => <option key={r}>{r}</option>)}
          </Select>
        </Field>
        <Field label="Access role">
          <Select value={form.role} onChange={(v) => set('role', v)}>
            <option value="member">Member</option><option value="admin">Administration</option>
          </Select>
        </Field>
        <Field label="Status" full>
          <Select value={form.status} onChange={(v) => set('status', v)}>
            <option value="active">Active</option>
            <option value="invited">Invited (can self-register with this email)</option>
            <option value="suspended">Suspended</option>
            <option value="exited">Exited</option>
          </Select>
        </Field>
      </FieldGrid>

      {!member && (
        <label className="flex items-center gap-2 mt-4 text-sm text-gray-600 dark:text-gray-300 cursor-pointer">
          <input type="checkbox" checked={sendInvite} onChange={(e) => setSendInvite(e.target.checked)} className="rounded border-gray-300" />
          Email a verification link so they can set a password
        </label>
      )}

      <FormActions>
        <button className="btn btn-md btn-secondary" onClick={onClose}>Cancel</button>
        <button className="btn btn-md btn-primary" onClick={save} disabled={saving}>{saving ? <Spinner className="w-4 h-4" /> : null}{member ? 'Save' : 'Add'}</button>
      </FormActions>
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
        <input className="input" list="ben-rel" placeholder="Relationship" value={form.relationship} onChange={(e) => set('relationship', e.target.value)} />
        <datalist id="ben-rel">{RELATIONSHIPS.map((r) => <option key={r} value={r} />)}</datalist>
        <input className="input" placeholder="Phone" value={form.phone} onChange={(e) => set('phone', e.target.value)} />
        <input className="input" placeholder="Email" value={form.email} onChange={(e) => set('email', e.target.value)} />
        <input className="input sm:col-span-2" placeholder="Additional info" value={form.additional_info} onChange={(e) => set('additional_info', e.target.value)} />
      </div>
      <div className="flex justify-end mt-4"><button className="btn btn-md btn-primary" onClick={add} disabled={saving}>Add beneficiary</button></div>
    </Modal>
  );
}
