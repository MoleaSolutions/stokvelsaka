import { useMemo, useState } from 'react';
import { CalendarHeart, Plus, Pencil, Trash2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useAsync } from '../../hooks/useAsync';
import { PageHeader, Modal, Spinner, EmptyState, StatusBadge } from '../../components/ui';
import { listEvents, listEventTypes, listMembers, createEvent, updateEvent, deleteEvent } from '../../lib/api';
import { formatZAR, formatDate, memberName, todayISO } from '../../lib/format';
import type { ClubEvent, EventType, Member } from '../../lib/types';

export default function Events() {
  const { activeMembership, isAdmin } = useAuth();
  const toast = useToast();
  const clubId = activeMembership!.club_id;
  const { data, loading, reload } = useAsync(async () => {
    const [events, types, members] = await Promise.all([listEvents(clubId), listEventTypes(clubId), listMembers(clubId)]);
    return { events, types, members };
  }, [clubId]);
  const [editing, setEditing] = useState<ClubEvent | null>(null);
  const [show, setShow] = useState(false);

  const typeMap = useMemo(() => new Map((data?.types ?? []).map((t) => [t.id, t])), [data]);
  const memberMap = useMemo(() => new Map((data?.members ?? []).map((m) => [m.id, m])), [data]);

  const remove = async (e: ClubEvent) => {
    if (!confirm(`Delete "${e.title}"?`)) return;
    try { await deleteEvent(e.id); toast.success('Deleted'); reload(); } catch (err: any) { toast.error(err.message); }
  };

  return (
    <>
      <PageHeader title="Events" subtitle="What's coming up — and what we learned from the past"
        action={isAdmin ? <button className="btn btn-md btn-primary" onClick={() => { setEditing(null); setShow(true); }}><Plus className="w-4 h-4" /> New event</button> : undefined} />

      {loading ? <div className="flex justify-center py-16"><Spinner className="w-7 h-7" /></div>
        : (data?.events ?? []).length === 0 ? (
          <EmptyState icon={<CalendarHeart className="w-6 h-6" />} title="No events yet"
            hint={isAdmin ? 'Plan weddings, funerals, payouts and socials here.' : 'Your admin hasn’t added events yet.'} />
        ) : (
          <div className="grid md:grid-cols-2 gap-4">
            {(data?.events ?? []).map((e) => {
              const t = e.event_type_id ? typeMap.get(e.event_type_id) : null;
              return (
                <div key={e.id} className="card p-5">
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        {t && <span className="w-2.5 h-2.5 rounded-full" style={{ background: t.color ?? '#14b8a6' }} />}
                        <h3 className="font-bold text-gray-900 dark:text-gray-100">{e.title}</h3>
                      </div>
                      <p className="text-xs text-gray-500">{t?.name ?? 'Event'} · {formatDate(e.event_date)}</p>
                    </div>
                    <StatusBadge status={e.status} />
                  </div>
                  {e.description && <p className="text-sm text-gray-500 dark:text-gray-400 mt-2">{e.description}</p>}
                  <div className="text-xs text-gray-500 mt-2 space-y-0.5">
                    {e.location && <p>📍 {e.location}</p>}
                    {e.beneficiary_member_id && <p>🎁 For: {memberName(memberMap.get(e.beneficiary_member_id))}</p>}
                    {(e.amount_pledged ?? 0) > 0 && <p>💰 Pledged: {formatZAR(e.amount_pledged)} · Disbursed: {formatZAR(e.amount_disbursed)}</p>}
                  </div>
                  {(e.what_went_well || e.lessons_learned) && (
                    <div className="mt-3 grid gap-2 text-xs">
                      {e.what_went_well && <div className="bg-emerald-50 dark:bg-emerald-900/20 rounded-lg p-2"><span className="font-semibold text-emerald-700 dark:text-emerald-300">Went well: </span>{e.what_went_well}</div>}
                      {e.lessons_learned && <div className="bg-amber-50 dark:bg-amber-900/20 rounded-lg p-2"><span className="font-semibold text-amber-700 dark:text-amber-300">Lessons: </span>{e.lessons_learned}</div>}
                    </div>
                  )}
                  {isAdmin && (
                    <div className="flex justify-end gap-1 mt-3">
                      <button className="btn btn-sm btn-ghost" onClick={() => { setEditing(e); setShow(true); }}><Pencil className="w-4 h-4" /></button>
                      <button className="btn btn-sm btn-ghost text-red-500" onClick={() => remove(e)}><Trash2 className="w-4 h-4" /></button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

      {show && isAdmin && (
        <EventForm clubId={clubId} event={editing} types={data?.types ?? []} members={data?.members ?? []}
          onClose={() => setShow(false)} onSaved={() => { setShow(false); reload(); }} />
      )}
    </>
  );
}

function EventForm({ clubId, event, types, members, onClose, onSaved }: {
  clubId: string; event: ClubEvent | null; types: EventType[]; members: Member[]; onClose: () => void; onSaved: () => void;
}) {
  const toast = useToast();
  const [f, setF] = useState({
    title: event?.title ?? '', description: event?.description ?? '',
    event_type_id: event?.event_type_id ?? (types[0]?.id ?? ''), status: event?.status ?? 'planned',
    event_date: event?.event_date ?? todayISO(), location: event?.location ?? '',
    beneficiary_member_id: event?.beneficiary_member_id ?? '',
    amount_pledged: String(event?.amount_pledged ?? '0'), amount_disbursed: String(event?.amount_disbursed ?? '0'),
    what_went_well: event?.what_went_well ?? '', lessons_learned: event?.lessons_learned ?? '',
  });
  const [saving, setSaving] = useState(false);
  const set = (k: string, v: string) => setF((p) => ({ ...p, [k]: v }));

  const save = async () => {
    if (!f.title.trim()) { toast.error('Title required'); return; }
    setSaving(true);
    const payload = {
      club_id: clubId, title: f.title.trim(), description: f.description || null,
      event_type_id: f.event_type_id || null, status: f.status, event_date: f.event_date || null,
      location: f.location || null, beneficiary_member_id: f.beneficiary_member_id || null,
      amount_pledged: Number(f.amount_pledged || 0), amount_disbursed: Number(f.amount_disbursed || 0),
      what_went_well: f.what_went_well || null, lessons_learned: f.lessons_learned || null,
    };
    try { if (event) await updateEvent(event.id, payload as any); else await createEvent(payload as any); toast.success('Saved'); onSaved(); }
    catch (e: any) { toast.error(e.message); setSaving(false); }
  };

  return (
    <Modal open onClose={onClose} title={event ? 'Edit event' : 'New event'} wide>
      <div className="grid sm:grid-cols-2 gap-3">
        <div className="sm:col-span-2"><label className="label">Title *</label><input className="input" value={f.title} onChange={(e) => set('title', e.target.value)} /></div>
        <div><label className="label">Type</label><select className="input" value={f.event_type_id} onChange={(e) => set('event_type_id', e.target.value)}>{types.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></div>
        <div><label className="label">Status</label><select className="input" value={f.status} onChange={(e) => set('status', e.target.value)}><option value="planned">Planned</option><option value="unplanned">Unplanned</option><option value="completed">Completed</option><option value="cancelled">Cancelled</option></select></div>
        <div><label className="label">Date</label><input className="input" type="date" value={f.event_date} onChange={(e) => set('event_date', e.target.value)} /></div>
        <div><label className="label">Location</label><input className="input" value={f.location} onChange={(e) => set('location', e.target.value)} /></div>
        <div><label className="label">Beneficiary member</label><select className="input" value={f.beneficiary_member_id} onChange={(e) => set('beneficiary_member_id', e.target.value)}><option value="">— none —</option>{members.map((m) => <option key={m.id} value={m.id}>{memberName(m)}</option>)}</select></div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label">Pledged (R)</label><input className="input" type="number" value={f.amount_pledged} onChange={(e) => set('amount_pledged', e.target.value)} /></div>
          <div><label className="label">Disbursed (R)</label><input className="input" type="number" value={f.amount_disbursed} onChange={(e) => set('amount_disbursed', e.target.value)} /></div>
        </div>
        <div className="sm:col-span-2"><label className="label">Description</label><textarea className="input min-h-[60px]" value={f.description} onChange={(e) => set('description', e.target.value)} /></div>
        <div><label className="label">What went well</label><textarea className="input min-h-[60px]" value={f.what_went_well} onChange={(e) => set('what_went_well', e.target.value)} /></div>
        <div><label className="label">Lessons learned</label><textarea className="input min-h-[60px]" value={f.lessons_learned} onChange={(e) => set('lessons_learned', e.target.value)} /></div>
      </div>
      <div className="flex justify-end gap-2 mt-5">
        <button className="btn btn-md btn-secondary" onClick={onClose}>Cancel</button>
        <button className="btn btn-md btn-primary" onClick={save} disabled={saving}>{saving ? <Spinner className="w-4 h-4" /> : null}{event ? 'Save' : 'Create'}</button>
      </div>
    </Modal>
  );
}
