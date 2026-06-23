import { useMemo, useState } from 'react';
import { ClipboardList, Plus, Pencil, Trash2, Sparkles, Users, UserX, Hand, CalendarClock, Mail } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useAsync } from '../../hooks/useAsync';
import { PageHeader, Modal, Spinner, EmptyState } from '../../components/ui';
import { Field, FieldGrid, Select } from '../../components/Form';
import { AttendanceCalendar, AttendanceLegend, type AttendanceDay } from '../../components/AttendanceCalendar';
import { listOperations, listMembers, createOperation, updateOperation, deleteOperation, toggleApology, notify } from '../../lib/api';
import { summarizeMinutes, isAIConfigured, type SummaryStyle } from '../../services/aiService';
import { formatDate, formatDateTime, memberName, todayISO } from '../../lib/format';
import { MEETING_LOCATIONS } from '../../lib/constants';
import type { Operation, Member } from '../../lib/types';

export default function Operations() {
  const { activeMembership, isAdmin } = useAuth();
  const toast = useToast();
  const clubId = activeMembership!.club_id;
  const myMemberId = activeMembership!.id;
  const { data, loading, reload } = useAsync(async () => {
    const [ops, members] = await Promise.all([listOperations(clubId), listMembers(clubId)]);
    return { ops, members };
  }, [clubId]);
  const [editing, setEditing] = useState<Operation | null>(null);
  const [show, setShow] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const memberMap = useMemo(() => new Map((data?.members ?? []).map((m) => [m.id, m])), [data]);

  // My attendance history for the GitHub-style heatmap (past meetings only).
  const myAttendance: AttendanceDay[] = useMemo(() => {
    const todayStr = new Date().toISOString().slice(0, 10);
    return (data?.ops ?? [])
      .filter((o) => o.meeting_date && (o.meeting_date as string) <= todayStr)
      .map((o) => {
        const present = (o.attendance ?? []).includes(myMemberId);
        const apology = (o.apologies ?? []).includes(myMemberId);
        return {
          date: o.meeting_date as string,
          state: present ? 'present' : apology ? 'apology' : 'absent',
          title: o.title,
        } as AttendanceDay;
      });
  }, [data, myMemberId]);

  const remove = async (o: Operation) => {
    if (!confirm('Delete this meeting record?')) return;
    try { await deleteOperation(o.id); toast.success('Deleted'); reload(); } catch (e: any) { toast.error(e.message); }
  };

  const sendApology = async (o: Operation) => {
    try {
      const updated = await toggleApology(o.id);
      const isApologising = (updated.apologies ?? []).includes(myMemberId);
      toast.success(isApologising ? 'Apology sent' : 'Apology withdrawn');
      reload();
    } catch (e: any) { toast.error(e.message); }
  };

  // Email the minutes to all active members with an email address (kind: 'meeting').
  const sendMinutes = async (o: Operation) => {
    const recipients = (data?.members ?? []).filter((m) => m.status === 'active' && m.email);
    if (recipients.length === 0) { toast.error('No members with an email address to send to.'); return; }
    const res = await notify({
      club_id: clubId, kind: 'meeting', member_ids: recipients.map((m) => m.id), ref_id: o.id,
      data: {
        meeting_title: o.title,
        meeting_date: formatDate(o.meeting_date),
        minutes: o.minutes ?? '',
        location: o.location ?? '',
        next_meeting_date: o.next_meeting_date ? formatDate(o.next_meeting_date) : '',
      },
    });
    if (res.sent > 0) {
      toast.success(`Minutes emailed to ${res.sent} member${res.sent === 1 ? '' : 's'}${res.skipped ? ` (${res.skipped} skipped)` : ''}.`);
    } else {
      toast.error('Nothing sent — enable email notifications in Settings, and confirm members have email addresses.');
    }
  };

  // Email an upcoming-meeting reminder (with the join link) to active members.
  const sendReminder = async (o: Operation) => {
    const recipients = (data?.members ?? []).filter((m) => m.status === 'active' && m.email);
    if (recipients.length === 0) { toast.error('No members with an email address to send to.'); return; }
    const res = await notify({
      club_id: clubId, kind: 'meeting_reminder', member_ids: recipients.map((m) => m.id), ref_id: o.id,
      data: {
        meeting_title: o.title,
        meeting_date: formatDate(o.meeting_date),
        meeting_time: o.meeting_time ? o.meeting_time.slice(0, 5) : '',
        location: o.location ?? '',
        meeting_link: o.meeting_link ?? '',
        agenda: o.agenda ?? '',
      },
    });
    if (res.sent > 0) {
      toast.success(`Reminder emailed to ${res.sent} member${res.sent === 1 ? '' : 's'}${res.skipped ? ` (${res.skipped} skipped)` : ''}.`);
    } else {
      toast.error('Nothing sent — enable email notifications in Settings, and confirm members have email addresses.');
    }
  };

  return (
    <>
      <PageHeader title="Meetings" subtitle="Agenda, attendance, apologies and minutes"
        action={isAdmin ? <button className="btn btn-md btn-primary" onClick={() => { setEditing(null); setShow(true); }}><Plus className="w-4 h-4" /> New meeting</button> : undefined} />

      {loading ? <div className="flex justify-center py-16"><Spinner className="w-7 h-7" /></div>
        : (data?.ops ?? []).length === 0 ? (
          <EmptyState icon={<ClipboardList className="w-6 h-6" />} title="No meetings logged"
            hint={isAdmin ? 'Capture your agenda, who attended, and the minutes.' : 'No meeting records yet.'} />
        ) : (() => {
          const ops = [...(data?.ops ?? [])].sort((a, b) => (b.meeting_date ?? '').localeCompare(a.meeting_date ?? ''));
          const selected = ops.find((o) => o.id === selectedId) ?? ops[0];
          return (
            <div className="space-y-4">
              {/* Attendance heatmap + meeting picker */}
              <div className="card p-5">
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div>
                    <h3 className="font-bold text-gray-900 dark:text-gray-100">My attendance</h3>
                    <p className="text-xs text-gray-500">Your attendance per year</p>
                  </div>
                  <AttendanceLegend />
                </div>
                {myAttendance.length > 0
                  ? <AttendanceCalendar days={myAttendance} showLegend={false} />
                  : <p className="text-sm text-gray-500">No past meetings to chart yet.</p>}

                {/* Meeting date badges — click to load below */}
                <div className="mt-4 pt-4 border-t border-gray-100 dark:border-gray-700">
                  <p className="text-2xs uppercase tracking-wider text-gray-400 mb-2">Meetings — tap to view</p>
                  <div className="flex flex-wrap gap-1.5">
                    {ops.map((o) => {
                      const active = o.id === selected?.id;
                      return (
                        <button key={o.id} onClick={() => setSelectedId(o.id)}
                          className={`badge cursor-pointer ${active ? 'badge-brand ring-1 ring-brand-400' : 'badge-gray'}`}
                          title={o.title}>
                          <CalendarClock className="w-3 h-3" /> {formatDate(o.meeting_date)}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Selected meeting detail */}
              {selected && <MeetingDetail o={selected} memberMap={memberMap} myMemberId={myMemberId}
                isAdmin={isAdmin} onApology={sendApology} onSendMinutes={sendMinutes} onSendReminder={sendReminder}
                onEdit={() => { setEditing(selected); setShow(true); }} onRemove={() => remove(selected)} />}
            </div>
          );
        })()}

      {show && isAdmin && (
        <OperationForm clubId={clubId} op={editing} members={data?.members ?? []}
          onClose={() => setShow(false)} onSaved={() => { setShow(false); reload(); }} />
      )}
    </>
  );
}

function MeetingDetail({ o, memberMap, myMemberId, isAdmin, onApology, onSendMinutes, onSendReminder, onEdit, onRemove }: {
  o: Operation; memberMap: Map<string, Member>; myMemberId: string; isAdmin: boolean;
  onApology: (o: Operation) => void; onSendMinutes: (o: Operation) => Promise<void>;
  onSendReminder: (o: Operation) => Promise<void>; onEdit: () => void; onRemove: () => void;
}) {
  const apologies = o.apologies ?? [];
  const iApologised = apologies.includes(myMemberId);
  const isAttendee = (o.attendance ?? []).includes(myMemberId);
  const isUpcoming = !!o.meeting_date && (o.meeting_date as string) >= todayISO();
  const [sendingMinutes, setSendingMinutes] = useState(false);
  const [sendingReminder, setSendingReminder] = useState(false);
  const emailMinutes = async () => {
    setSendingMinutes(true);
    try { await onSendMinutes(o); } finally { setSendingMinutes(false); }
  };
  const emailReminder = async () => {
    setSendingReminder(true);
    try { await onSendReminder(o); } finally { setSendingReminder(false); }
  };
  return (
    <div className="card p-5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="font-bold text-gray-900 dark:text-gray-100">{o.title}</h3>
          <p className="text-xs text-gray-500">
            {formatDate(o.meeting_date)}{o.meeting_time ? ` · ${o.meeting_time.slice(0, 5)}` : ''}
            {o.duration_minutes ? ` · ${o.duration_minutes} min` : ''}{o.location ? ` · ${o.location}` : ''}
          </p>
        </div>
        <div className="flex flex-wrap gap-1 justify-end">
          <span className="badge badge-gray"><Users className="w-3 h-3" /> {(o.attendance ?? []).length} present</span>
          {apologies.length > 0 && <span className="badge badge-amber"><UserX className="w-3 h-3" /> {apologies.length} apologies</span>}
        </div>
      </div>
      {o.agenda && <div className="mt-3"><p className="text-2xs uppercase tracking-wider text-gray-400">Agenda</p><p className="text-sm text-gray-600 dark:text-gray-300 whitespace-pre-line">{o.agenda}</p></div>}
      {o.minutes && <div className="mt-3"><p className="text-2xs uppercase tracking-wider text-gray-400">Minutes</p><p className="text-sm text-gray-600 dark:text-gray-300 whitespace-pre-line">{o.minutes}</p></div>}
      {o.ai_summary && <div className="mt-3 bg-brand-50 dark:bg-brand-900/20 rounded-lg p-3"><p className="text-2xs uppercase tracking-wider text-brand-600 flex items-center gap-1 mb-1"><Sparkles className="w-3 h-3" /> AI summary</p><p className="text-sm text-gray-700 dark:text-gray-200 whitespace-pre-line">{o.ai_summary}</p></div>}
      {(o.attendance ?? []).length > 0 && <p className="text-xs text-gray-400 mt-3">Attended: {o.attendance.map((id) => memberName(memberMap.get(id))).join(', ')}</p>}
      {apologies.length > 0 && (
        <div className="text-xs text-gray-400 mt-1">
          <span className="font-medium text-gray-500 dark:text-gray-400">Apologies:</span>
          <ul className="mt-0.5 space-y-0.5">
            {apologies.map((id) => {
              const at = o.apology_times?.[id];
              return (
                <li key={id}>
                  {memberName(memberMap.get(id))}
                  {at && <span className="text-gray-400"> · {formatDateTime(at)}</span>}
                </li>
              );
            })}
          </ul>
        </div>
      )}
      {o.next_meeting_date && <p className="text-xs text-gray-500 mt-2">Next meeting: {formatDate(o.next_meeting_date)}</p>}

      <div className="flex justify-end gap-1 mt-3 border-t border-gray-50 dark:border-gray-700/50 pt-3">
        {!isAttendee && (
          <button className={`btn btn-sm ${iApologised ? 'btn-secondary' : 'btn-ghost'}`} onClick={() => onApology(o)}>
            <Hand className="w-4 h-4" /> {iApologised ? 'Withdraw apology' : 'Send apologies'}
          </button>
        )}
        {isAdmin && (
          <>
            {isUpcoming && (
              <button className="btn btn-sm btn-ghost" onClick={emailReminder} disabled={sendingReminder} title="Email a reminder (with link) to members">
                {sendingReminder ? <Spinner className="w-4 h-4" /> : <CalendarClock className="w-4 h-4" />} Send reminder
              </button>
            )}
            {o.minutes && (
              <button className="btn btn-sm btn-ghost" onClick={emailMinutes} disabled={sendingMinutes} title="Email minutes to members">
                {sendingMinutes ? <Spinner className="w-4 h-4" /> : <Mail className="w-4 h-4" />} Email minutes
              </button>
            )}
            <button className="btn btn-sm btn-ghost" onClick={onEdit}><Pencil className="w-4 h-4" /></button>
            <button className="btn btn-sm btn-ghost text-red-500" onClick={onRemove}><Trash2 className="w-4 h-4" /></button>
          </>
        )}
      </div>
    </div>
  );
}

function OperationForm({ clubId, op, members, onClose, onSaved }: {
  clubId: string; op: Operation | null; members: Member[]; onClose: () => void; onSaved: () => void;
}) {
  const toast = useToast();
  const [f, setF] = useState({
    title: op?.title ?? 'Club meeting',
    meeting_date: op?.meeting_date ?? todayISO(),
    meeting_time: op?.meeting_time?.slice(0, 5) ?? '18:00',
    duration_minutes: String(op?.duration_minutes ?? 60),
    location: op?.location ?? 'Virtual',
    meeting_link: op?.meeting_link ?? '',
    agenda: op?.agenda ?? '', minutes: op?.minutes ?? '',
    ai_summary: op?.ai_summary ?? '', next_meeting_date: op?.next_meeting_date ?? '',
  });
  const [attendance, setAttendance] = useState<string[]>(op?.attendance ?? []);
  const [apologies, setApologies] = useState<string[]>(op?.apologies ?? []);
  const [summaryStyle, setSummaryStyle] = useState<SummaryStyle>('concise');
  const [saving, setSaving] = useState(false);
  const [summarizing, setSummarizing] = useState(false);
  const set = (k: string, v: string) => setF((p) => ({ ...p, [k]: v }));
  const togglePresent = (id: string) => {
    setAttendance((a) => a.includes(id) ? a.filter((x) => x !== id) : [...a, id]);
    setApologies((a) => a.filter((x) => x !== id)); // present ⇒ not an apology
  };
  const toggleApologyLocal = (id: string) => {
    setApologies((a) => a.includes(id) ? a.filter((x) => x !== id) : [...a, id]);
    setAttendance((a) => a.filter((x) => x !== id));
  };

  const summarize = async () => {
    if (!isAIConfigured()) { toast.error('Add VITE_DEEPSEEK_API_KEY to enable AI summaries'); return; }
    if (!f.minutes.trim()) { toast.error('Add minutes first'); return; }
    setSummarizing(true);
    try { set('ai_summary', await summarizeMinutes(f.minutes, summaryStyle)); toast.success('Structured & summarized'); }
    catch (e: any) { toast.error(e.message); } finally { setSummarizing(false); }
  };

  const save = async () => {
    setSaving(true);
    const payload = {
      club_id: clubId, ...f,
      duration_minutes: Number(f.duration_minutes || 60),
      meeting_time: f.meeting_time || null,
      meeting_date: f.meeting_date || null,
      next_meeting_date: f.next_meeting_date || null,
      meeting_link: f.meeting_link.trim() || null,
      attendance, apologies,
    };
    try { if (op) await updateOperation(op.id, payload as any); else await createOperation(payload as any); toast.success('Saved'); onSaved(); }
    catch (e: any) { toast.error(e.message); setSaving(false); }
  };

  return (
    <Modal open onClose={onClose} title={op ? 'Edit meeting' : 'New meeting'} wide>
      <FieldGrid cols={2}>
        <Field label="Title" full><input className="input" value={f.title} onChange={(e) => set('title', e.target.value)} /></Field>
        <Field label="Date"><input className="input" type="date" value={f.meeting_date} onChange={(e) => set('meeting_date', e.target.value)} /></Field>
        <Field label="Start time"><input className="input" type="time" value={f.meeting_time} onChange={(e) => set('meeting_time', e.target.value)} /></Field>
        <Field label="Duration">
          <Select value={f.duration_minutes} onChange={(v) => set('duration_minutes', v)}>
            <option value="30">30 minutes</option>
            <option value="60">1 hour</option>
            <option value="90">1.5 hours</option>
            <option value="120">2 hours</option>
          </Select>
        </Field>
        <Field label="Location" hint="Defaults to Virtual">
          <Select value={f.location} onChange={(v) => set('location', v)}>
            {MEETING_LOCATIONS.map((l) => <option key={l} value={l}>{l}</option>)}
          </Select>
        </Field>
        <Field label="Next meeting"><input className="input" type="date" value={f.next_meeting_date} onChange={(e) => set('next_meeting_date', e.target.value)} /></Field>
        <Field label="Meeting link" full hint="Video call or details URL — included in reminder emails">
          <input className="input" type="url" inputMode="url" placeholder="https://meet.google.com/…"
            value={f.meeting_link} onChange={(e) => set('meeting_link', e.target.value)} />
        </Field>
      </FieldGrid>

      <div className="mt-3"><label className="label">Agenda</label><textarea className="input min-h-[70px]" value={f.agenda} onChange={(e) => set('agenda', e.target.value)} /></div>
      <div className="mt-3"><label className="label">Minutes</label><textarea className="input min-h-[110px]" value={f.minutes} onChange={(e) => set('minutes', e.target.value)} /></div>

      {/* AI summary — temporarily disabled (Coming soon). Logic kept below for re-enable. */}
      <div className="mt-2 flex flex-wrap items-center gap-2 opacity-70">
        <div className="w-32 pointer-events-none"><Select value={summaryStyle} onChange={(v) => setSummaryStyle(v as SummaryStyle)} disabled>
          <option value="concise">Concise</option>
          <option value="detailed">Detailed</option>
        </Select></div>
        <button className="btn btn-sm btn-secondary cursor-not-allowed" disabled title="Coming soon">
          <Sparkles className="w-4 h-4" /> Structure & summarize
        </button>
        <span className="badge badge-gray">Coming soon</span>
      </div>
      {f.ai_summary && <div className="mt-2"><label className="label">AI summary</label><textarea className="input min-h-[90px]" value={f.ai_summary} onChange={(e) => set('ai_summary', e.target.value)} /></div>}

      <div className="mt-4 grid sm:grid-cols-2 gap-4">
        <div>
          <label className="label">Present ({attendance.length})</label>
          <div className="flex flex-wrap gap-2 max-h-32 overflow-y-auto">
            {members.map((m) => (
              <button key={m.id} type="button" onClick={() => togglePresent(m.id)}
                className={`badge ${attendance.includes(m.id) ? 'badge-green' : 'badge-gray'} cursor-pointer`}>{memberName(m)}</button>
            ))}
          </div>
        </div>
        <div>
          <label className="label">Apologies ({apologies.length})</label>
          <div className="flex flex-wrap gap-2 max-h-32 overflow-y-auto">
            {members.map((m) => (
              <button key={m.id} type="button" onClick={() => toggleApologyLocal(m.id)}
                className={`badge ${apologies.includes(m.id) ? 'badge-amber' : 'badge-gray'} cursor-pointer`}>{memberName(m)}</button>
            ))}
          </div>
        </div>
      </div>

      <div className="flex justify-end gap-2 mt-5">
        <button className="btn btn-md btn-secondary" onClick={onClose}>Cancel</button>
        <button className="btn btn-md btn-primary" onClick={save} disabled={saving}>{saving ? <Spinner className="w-4 h-4" /> : null}Save</button>
      </div>
    </Modal>
  );
}
