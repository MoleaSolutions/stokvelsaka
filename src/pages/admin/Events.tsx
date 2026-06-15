import { useMemo, useState } from 'react';
import { CalendarHeart, Plus, Pencil, Trash2, List, CalendarDays, Hand } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useAsync } from '../../hooks/useAsync';
import { PageHeader, Modal, Spinner, EmptyState, StatusBadge } from '../../components/ui';
import { DataTable, type Column } from '../../components/DataTable';
import { MonthCalendar, type CalendarItem } from '../../components/MonthCalendar';
import { listEvents, listEventTypes, listMembers, createEvent, updateEvent, deleteEvent, toggleEventApology } from '../../lib/api';
import { formatDate, memberName, todayISO } from '../../lib/format';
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
  const [initialDate, setInitialDate] = useState<string | undefined>(undefined);
  const [view, setView] = useState<'calendar' | 'list'>('calendar');

  const myMemberId = activeMembership!.id;
  const typeMap = useMemo(() => new Map((data?.types ?? []).map((t) => [t.id, t])), [data]);
  const memberMap = useMemo(() => new Map((data?.members ?? []).map((m) => [m.id, m])), [data]);

  const events = data?.events ?? [];

  const sendApology = async (e: ClubEvent) => {
    try {
      const updated = await toggleEventApology(e.id);
      toast.success((updated.apologies ?? []).includes(myMemberId) ? 'Apology sent' : 'Apology withdrawn');
      reload();
    } catch (err: any) { toast.error(err.message); }
  };
  const calItems: CalendarItem[] = events
    .filter((e) => e.event_date)
    .map((e) => ({
      id: e.id, date: e.event_date as string, title: e.title,
      color: (e.event_type_id ? typeMap.get(e.event_type_id)?.color : null) ?? '#14b8a6',
    }));
  const upcoming = [...events]
    .filter((e) => e.event_date && (e.event_date as string) >= todayISO())
    .sort((a, b) => (a.event_date as string).localeCompare(b.event_date as string));

  const openNew = (date?: string) => { setEditing(null); setInitialDate(date); setShow(true); };
  const openEdit = (e: ClubEvent) => { setEditing(e); setInitialDate(undefined); setShow(true); };
  const openItem = (id: string) => { const e = events.find((x) => x.id === id); if (e) openEdit(e); };

  const remove = async (e: ClubEvent) => {
    if (!confirm(`Delete "${e.title}"?`)) return;
    try { await deleteEvent(e.id); toast.success('Deleted'); reload(); } catch (err: any) { toast.error(err.message); }
  };

  return (
    <>
      <PageHeader title="Events" subtitle="What's coming up — and what we learned from the past"
        action={
          <div className="flex items-center gap-2">
            <div className="hidden sm:flex items-center gap-0.5 p-0.5 rounded-lg bg-gray-100 dark:bg-gray-800">
              <button onClick={() => setView('calendar')} title="Calendar"
                className={`flex items-center justify-center w-8 h-8 rounded-md ${view === 'calendar' ? 'bg-white dark:bg-gray-700 text-brand-600 shadow-xs' : 'text-gray-400'}`}><CalendarDays className="w-4 h-4" /></button>
              <button onClick={() => setView('list')} title="List"
                className={`flex items-center justify-center w-8 h-8 rounded-md ${view === 'list' ? 'bg-white dark:bg-gray-700 text-brand-600 shadow-xs' : 'text-gray-400'}`}><List className="w-4 h-4" /></button>
            </div>
            {isAdmin && <button className="btn btn-md btn-primary" onClick={() => openNew()}><Plus className="w-4 h-4" /> New event</button>}
          </div>
        } />

      {loading ? <div className="flex justify-center py-16"><Spinner className="w-7 h-7" /></div>
        : events.length === 0 ? (
          <EmptyState icon={<CalendarHeart className="w-6 h-6" />} title="No events yet"
            hint={isAdmin ? 'Plan weddings, funerals, payouts and socials here.' : 'Your admin hasn’t added events yet.'} />
        ) : view === 'calendar' ? (
          <div className="grid lg:grid-cols-3 gap-5">
            <div className="lg:col-span-2">
              <MonthCalendar items={calItems} onItemClick={(it) => openItem(it.id)}
                onDayClick={isAdmin ? (date) => openNew(date) : undefined} />
            </div>
            <div className="card p-5">
              <h3 className="font-bold text-gray-900 dark:text-gray-100 mb-3">Upcoming</h3>
              {upcoming.length === 0 ? <p className="text-sm text-gray-500">Nothing planned.</p> : (
                <div className="space-y-2">
                  {upcoming.slice(0, 8).map((e) => {
                    const apologised = (e.apologies ?? []).includes(myMemberId);
                    return (
                      <div key={e.id} className="bg-surface-sunken dark:bg-gray-900 rounded-lg px-3 py-2">
                        <div className="flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full shrink-0" style={{ background: (e.event_type_id ? typeMap.get(e.event_type_id)?.color : null) ?? '#14b8a6' }} />
                          <button onClick={() => isAdmin && openEdit(e)} className="min-w-0 flex-1 text-left">
                            <span className="text-sm font-medium text-gray-900 dark:text-gray-100 block truncate">{e.title}</span>
                            <span className="text-xs text-gray-500">{formatDate(e.event_date)}</span>
                          </button>
                          <StatusBadge status={e.status} />
                        </div>
                        <div className="flex items-center justify-between mt-1.5">
                          <span className="text-2xs text-gray-400">{(e.apologies ?? []).length} apolog{(e.apologies ?? []).length === 1 ? 'y' : 'ies'}</span>
                          <button className={`btn btn-sm ${apologised ? 'btn-secondary' : 'btn-ghost'} text-amber-600`} onClick={() => sendApology(e)}>
                            <Hand className="w-3.5 h-3.5" /> {apologised ? 'Withdraw' : 'Send apologies'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        ) : (
          <EventList events={events} typeMap={typeMap} memberMap={memberMap} isAdmin={isAdmin} onEdit={openEdit} onRemove={remove} />
        )}

      {show && isAdmin && (
        <EventForm clubId={clubId} event={editing} initialDate={initialDate} types={data?.types ?? []} members={data?.members ?? []}
          onClose={() => setShow(false)} onSaved={() => { setShow(false); reload(); }} />
      )}
    </>
  );
}

function EventList({ events, typeMap, memberMap, isAdmin, onEdit, onRemove }: {
  events: ClubEvent[]; typeMap: Map<string, EventType>; memberMap: Map<string, Member>;
  isAdmin: boolean; onEdit: (e: ClubEvent) => void; onRemove: (e: ClubEvent) => void;
}) {
  const columns: Column<ClubEvent>[] = [
    {
      header: 'Event', cell: (e) => {
        const t = e.event_type_id ? typeMap.get(e.event_type_id) : null;
        return (
          <span className="flex items-center gap-2 font-medium text-gray-900 dark:text-gray-100">
            <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: t?.color ?? '#14b8a6' }} />
            {e.title}
          </span>
        );
      },
    },
    { header: 'Type', className: 'text-xs', cell: (e) => (e.event_type_id ? typeMap.get(e.event_type_id)?.name : null) ?? '—' },
    { header: 'Date', className: 'text-xs whitespace-nowrap', cell: (e) => formatDate(e.event_date) },
    { header: 'Location', className: 'text-xs', cell: (e) => e.location ?? '—' },
    { header: 'Beneficiary', className: 'text-xs', cell: (e) => e.beneficiary_member_id ? memberName(memberMap.get(e.beneficiary_member_id)) : '—' },
    { header: 'Status', cell: (e) => <StatusBadge status={e.status} /> },
    ...(isAdmin ? [{
      header: '', align: 'right' as const, cell: (e: ClubEvent) => (
        <div className="flex items-center justify-end gap-1">
          <button className="btn btn-sm btn-ghost" onClick={() => onEdit(e)}><Pencil className="w-4 h-4" /></button>
          <button className="btn btn-sm btn-ghost text-red-500" onClick={() => onRemove(e)}><Trash2 className="w-4 h-4" /></button>
        </div>
      ),
    }] : []),
  ];
  return <DataTable rows={events} columns={columns} rowKey={(e) => e.id} pageSize={12} onRowClick={isAdmin ? onEdit : undefined} />;
}

function EventForm({ clubId, event, initialDate, types, members, onClose, onSaved }: {
  clubId: string; event: ClubEvent | null; initialDate?: string; types: EventType[]; members: Member[]; onClose: () => void; onSaved: () => void;
}) {
  const toast = useToast();
  const [f, setF] = useState({
    title: event?.title ?? '', description: event?.description ?? '',
    event_type_id: event?.event_type_id ?? (types[0]?.id ?? ''), status: event?.status ?? 'planned',
    event_date: event?.event_date ?? initialDate ?? todayISO(), location: event?.location ?? '',
    beneficiary_member_id: event?.beneficiary_member_id ?? '',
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
        <div className="sm:col-span-2 text-2xs text-gray-400 bg-surface-sunken dark:bg-gray-900 rounded-lg px-3 py-2">Any money paid out for this event is tracked under <span className="font-semibold">Deductions</span>, so pledged/disbursed amounts are no longer captured here.</div>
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
