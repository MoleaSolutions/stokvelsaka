import { useMemo, useState } from 'react';
import { ClipboardList, Plus, Pencil, Trash2, Sparkles, Users } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useAsync } from '../../hooks/useAsync';
import { PageHeader, Modal, Spinner, EmptyState } from '../../components/ui';
import { listOperations, listMembers, createOperation, updateOperation, deleteOperation } from '../../lib/api';
import { summarizeMinutes, isAIConfigured } from '../../services/aiService';
import { formatDate, memberName, todayISO } from '../../lib/format';
import type { Operation, Member } from '../../lib/types';

export default function Operations() {
  const { activeMembership, isAdmin } = useAuth();
  const toast = useToast();
  const clubId = activeMembership!.club_id;
  const { data, loading, reload } = useAsync(async () => {
    const [ops, members] = await Promise.all([listOperations(clubId), listMembers(clubId)]);
    return { ops, members };
  }, [clubId]);
  const [editing, setEditing] = useState<Operation | null>(null);
  const [show, setShow] = useState(false);

  const memberMap = useMemo(() => new Map((data?.members ?? []).map((m) => [m.id, m])), [data]);

  const remove = async (o: Operation) => {
    if (!confirm('Delete this meeting record?')) return;
    try { await deleteOperation(o.id); toast.success('Deleted'); reload(); } catch (e: any) { toast.error(e.message); }
  };

  return (
    <>
      <PageHeader title="Meetings" subtitle="Agenda, attendance and minutes"
        action={isAdmin ? <button className="btn btn-md btn-primary" onClick={() => { setEditing(null); setShow(true); }}><Plus className="w-4 h-4" /> New meeting</button> : undefined} />

      {loading ? <div className="flex justify-center py-16"><Spinner className="w-7 h-7" /></div>
        : (data?.ops ?? []).length === 0 ? (
          <EmptyState icon={<ClipboardList className="w-6 h-6" />} title="No meetings logged"
            hint={isAdmin ? 'Capture your agenda, who attended, and the minutes.' : 'No meeting records yet.'} />
        ) : (
          <div className="space-y-4">
            {(data?.ops ?? []).map((o) => (
              <div key={o.id} className="card p-5">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-bold text-gray-900 dark:text-gray-100">{o.title}</h3>
                    <p className="text-xs text-gray-500">{formatDate(o.meeting_date)}{o.location ? ` · ${o.location}` : ''}</p>
                  </div>
                  <span className="badge badge-gray"><Users className="w-3 h-3" /> {(o.attendance ?? []).length} present</span>
                </div>
                {o.agenda && <div className="mt-3"><p className="text-2xs uppercase tracking-wider text-gray-400">Agenda</p><p className="text-sm text-gray-600 dark:text-gray-300 whitespace-pre-line">{o.agenda}</p></div>}
                {o.minutes && <div className="mt-3"><p className="text-2xs uppercase tracking-wider text-gray-400">Minutes</p><p className="text-sm text-gray-600 dark:text-gray-300 whitespace-pre-line">{o.minutes}</p></div>}
                {o.ai_summary && <div className="mt-3 bg-brand-50 dark:bg-brand-900/20 rounded-lg p-3"><p className="text-2xs uppercase tracking-wider text-brand-600 flex items-center gap-1 mb-1"><Sparkles className="w-3 h-3" /> AI summary</p><p className="text-sm text-gray-700 dark:text-gray-200 whitespace-pre-line">{o.ai_summary}</p></div>}
                {(o.attendance ?? []).length > 0 && <p className="text-xs text-gray-400 mt-3">Attended: {o.attendance.map((id) => memberName(memberMap.get(id))).join(', ')}</p>}
                {o.next_meeting_date && <p className="text-xs text-gray-500 mt-2">Next meeting: {formatDate(o.next_meeting_date)}</p>}
                {isAdmin && (
                  <div className="flex justify-end gap-1 mt-3 border-t border-gray-50 dark:border-gray-700/50 pt-3">
                    <button className="btn btn-sm btn-ghost" onClick={() => { setEditing(o); setShow(true); }}><Pencil className="w-4 h-4" /></button>
                    <button className="btn btn-sm btn-ghost text-red-500" onClick={() => remove(o)}><Trash2 className="w-4 h-4" /></button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

      {show && isAdmin && (
        <OperationForm clubId={clubId} op={editing} members={data?.members ?? []}
          onClose={() => setShow(false)} onSaved={() => { setShow(false); reload(); }} />
      )}
    </>
  );
}

function OperationForm({ clubId, op, members, onClose, onSaved }: {
  clubId: string; op: Operation | null; members: Member[]; onClose: () => void; onSaved: () => void;
}) {
  const toast = useToast();
  const [f, setF] = useState({
    title: op?.title ?? 'Club meeting', meeting_date: op?.meeting_date ?? todayISO(),
    location: op?.location ?? '', agenda: op?.agenda ?? '', minutes: op?.minutes ?? '',
    ai_summary: op?.ai_summary ?? '', next_meeting_date: op?.next_meeting_date ?? '',
  });
  const [attendance, setAttendance] = useState<string[]>(op?.attendance ?? []);
  const [saving, setSaving] = useState(false);
  const [summarizing, setSummarizing] = useState(false);
  const set = (k: string, v: string) => setF((p) => ({ ...p, [k]: v }));
  const toggle = (id: string) => setAttendance((a) => a.includes(id) ? a.filter((x) => x !== id) : [...a, id]);

  const summarize = async () => {
    if (!isAIConfigured()) { toast.error('Add VITE_DEEPSEEK_API_KEY to enable AI summaries'); return; }
    if (!f.minutes.trim()) { toast.error('Add minutes first'); return; }
    setSummarizing(true);
    try { set('ai_summary', await summarizeMinutes(f.minutes)); toast.success('Summarized'); }
    catch (e: any) { toast.error(e.message); } finally { setSummarizing(false); }
  };

  const save = async () => {
    setSaving(true);
    const payload = { club_id: clubId, ...f, meeting_date: f.meeting_date || null, next_meeting_date: f.next_meeting_date || null, attendance };
    try { if (op) await updateOperation(op.id, payload as any); else await createOperation(payload as any); toast.success('Saved'); onSaved(); }
    catch (e: any) { toast.error(e.message); setSaving(false); }
  };

  return (
    <Modal open onClose={onClose} title={op ? 'Edit meeting' : 'New meeting'} wide>
      <div className="grid sm:grid-cols-2 gap-3">
        <div><label className="label">Title</label><input className="input" value={f.title} onChange={(e) => set('title', e.target.value)} /></div>
        <div><label className="label">Date</label><input className="input" type="date" value={f.meeting_date} onChange={(e) => set('meeting_date', e.target.value)} /></div>
        <div><label className="label">Location</label><input className="input" value={f.location} onChange={(e) => set('location', e.target.value)} /></div>
        <div><label className="label">Next meeting</label><input className="input" type="date" value={f.next_meeting_date} onChange={(e) => set('next_meeting_date', e.target.value)} /></div>
      </div>
      <div className="mt-3"><label className="label">Agenda</label><textarea className="input min-h-[70px]" value={f.agenda} onChange={(e) => set('agenda', e.target.value)} /></div>
      <div className="mt-3"><label className="label">Minutes</label><textarea className="input min-h-[110px]" value={f.minutes} onChange={(e) => set('minutes', e.target.value)} /></div>
      <div className="mt-2 flex items-center gap-2">
        <button className="btn btn-sm btn-secondary" onClick={summarize} disabled={summarizing}>{summarizing ? <Spinner className="w-4 h-4" /> : <Sparkles className="w-4 h-4" />} Summarize with AI</button>
      </div>
      {f.ai_summary && <div className="mt-2"><label className="label">AI summary</label><textarea className="input min-h-[70px]" value={f.ai_summary} onChange={(e) => set('ai_summary', e.target.value)} /></div>}

      <div className="mt-4">
        <label className="label">Attendance ({attendance.length})</label>
        <div className="flex flex-wrap gap-2 max-h-32 overflow-y-auto">
          {members.map((m) => (
            <button key={m.id} type="button" onClick={() => toggle(m.id)}
              className={`badge ${attendance.includes(m.id) ? 'badge-brand' : 'badge-gray'} cursor-pointer`}>{memberName(m)}</button>
          ))}
        </div>
      </div>
      <div className="flex justify-end gap-2 mt-5">
        <button className="btn btn-md btn-secondary" onClick={onClose}>Cancel</button>
        <button className="btn btn-md btn-primary" onClick={save} disabled={saving}>{saving ? <Spinner className="w-4 h-4" /> : null}Save</button>
      </div>
    </Modal>
  );
}
