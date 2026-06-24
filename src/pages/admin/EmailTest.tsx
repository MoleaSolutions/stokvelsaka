import { useEffect, useMemo, useState } from 'react';
import {
  MailCheck, Send, FlaskConical, RefreshCw, AlertCircle, CheckCircle2,
  XCircle, Clock, Settings2, Mailbox, ListChecks, Users,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { PageHeader, Spinner } from '../../components/ui';
import {
  probeEmailConfig, testInvite, testNotification, runReminderSweep,
  listNotificationLog, listMembers,
} from '../../lib/api';
import type { Member } from '../../lib/types';

// Kinds that send_notification handles (invite has its own dedicated flow).
type NotifKind = 'reminder' | 'overdue' | 'penalty' | 'meeting' | 'meeting_reminder';

const NOTIF_KINDS: { value: NotifKind; label: string; hint: string }[] = [
  { value: 'reminder', label: 'Reminder', hint: 'Contribution due soon' },
  { value: 'overdue', label: 'Overdue', hint: 'Contribution past due' },
  { value: 'penalty', label: 'Penalty', hint: 'Penalty notice' },
  { value: 'meeting', label: 'Meeting', hint: 'Meeting / event notice' },
  { value: 'meeting_reminder', label: 'Meeting reminder', hint: 'Upcoming meeting nudge' },
];

// Extra merge variables per kind (first_name / club_name / currency are added
// automatically by send_notification from each member + club record).
const NOTIF_SAMPLE: Record<NotifKind, Record<string, unknown>> = {
  reminder: { period: 'July 2026', due_date: '2026-07-05', amount_due: '500.00' },
  overdue: { period: 'June 2026', due_date: '2026-06-05', amount_due: '500.00', days_overdue: 19 },
  penalty: { amount: '150.00', reason: 'Late contribution' },
  meeting: { meeting_title: 'Monthly Meeting', meeting_date: '2026-07-10', meeting_time: '18:00', location: 'Zoom' },
  meeting_reminder: { meeting_title: 'Monthly Meeting', meeting_date: '2026-07-10', meeting_time: '18:00', location: 'Zoom' },
};

function Result({ data }: { data: unknown }) {
  return (
    <pre className="mt-3 text-2xs leading-relaxed bg-gray-50 dark:bg-gray-800/60 border border-gray-100 dark:border-gray-700 rounded-lg p-3 overflow-auto max-h-72 text-gray-700 dark:text-gray-200">
      {JSON.stringify(data, null, 2)}
    </pre>
  );
}

export default function EmailTest() {
  const { user, activeMembership, memberships } = useAuth();
  const toast = useToast();

  const clubOptions = memberships.map((m) => ({ id: m.club_id, name: m.club?.name ?? m.club_id }));
  const defaultClub = activeMembership?.club_id ?? clubOptions[0]?.id ?? '';

  // ── Config probe (via invite dry-run — no dedicated function) ────
  const [cfgClub, setCfgClub] = useState(defaultClub);
  const [config, setConfig] = useState<any>(null);
  const [configBusy, setConfigBusy] = useState(false);
  const loadConfig = async () => {
    if (!cfgClub) return toast.error('Pick a club to probe configuration.');
    setConfigBusy(true);
    try { setConfig(await probeEmailConfig(cfgClub)); }
    catch (e: any) { toast.error(e.message); setConfig({ error: e.message }); }
    finally { setConfigBusy(false); }
  };

  // ── Invite flow (end-to-end) ────────────────────────────────────
  const [inviteEmail, setInviteEmail] = useState(user?.email ?? '');
  const [inviteClub, setInviteClub] = useState(defaultClub);
  const [inviteDry, setInviteDry] = useState(true);
  const [inviteBusy, setInviteBusy] = useState(false);
  const [inviteResult, setInviteResult] = useState<any>(null);
  const runInvite = async () => {
    if (!inviteEmail || !inviteClub) return toast.error('Invite needs an email and a club.');
    setInviteBusy(true); setInviteResult(null);
    try {
      const res = await testInvite({ email: inviteEmail, club_id: inviteClub, dry_run: inviteDry });
      setInviteResult(res);
      toast.success(inviteDry ? 'Dry-run complete' : 'Invite sent');
    } catch (e: any) { setInviteResult({ error: e.message }); toast.error(e.message); }
    finally { setInviteBusy(false); }
  };

  // ── Notification tester (send_notification → real members) ──────
  const [notifClub, setNotifClub] = useState(defaultClub);
  const [members, setMembers] = useState<Member[]>([]);
  const [membersBusy, setMembersBusy] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [kind, setKind] = useState<NotifKind>('reminder');
  const [dataText, setDataText] = useState(JSON.stringify(NOTIF_SAMPLE['reminder'], null, 2));
  const [notifDry, setNotifDry] = useState(true);
  const [notifBusy, setNotifBusy] = useState(false);
  const [notifResult, setNotifResult] = useState<any>(null);

  const loadMembers = async (clubId: string) => {
    if (!clubId) { setMembers([]); return; }
    setMembersBusy(true);
    try { setMembers(await listMembers(clubId)); }
    catch (e: any) { toast.error(e.message); setMembers([]); }
    finally { setMembersBusy(false); }
  };
  useEffect(() => { if (notifClub) loadMembers(notifClub); }, [notifClub]);

  const onKindChange = (k: NotifKind) => {
    setKind(k);
    setDataText(JSON.stringify(NOTIF_SAMPLE[k], null, 2));
    setNotifResult(null);
  };
  const togglePick = (id: string) => setPicked((prev) => {
    const next = new Set(prev);
    next.has(id) ? next.delete(id) : next.add(id);
    return next;
  });
  const pickMe = () => {
    const mine = members.find((m) => (m.email ?? '').toLowerCase() === (user?.email ?? '').toLowerCase());
    if (mine) setPicked(new Set([mine.id]));
    else toast.info('Your email is not a member of this club.');
  };

  const parsedData = useMemo(() => {
    try { return { ok: true, value: JSON.parse(dataText) }; }
    catch (e: any) { return { ok: false, error: e.message }; }
  }, [dataText]);

  const sendNotif = async () => {
    if (!notifClub) return toast.error('Pick a club.');
    if (picked.size === 0) return toast.error('Select at least one member.');
    if (!parsedData.ok) return toast.error('Merge variables are not valid JSON.');
    setNotifBusy(true); setNotifResult(null);
    try {
      const res = await testNotification({
        club_id: notifClub, kind, member_ids: [...picked],
        data: parsedData.value, dry_run: notifDry,
      });
      setNotifResult(res);
      // The patched function returns a `dry_run`/`preview` shape; the old one
      // returns sent/skipped/failed. Warn if a dry-run looks like a real send.
      if (notifDry && res && res.dry_run !== true) {
        toast.error('Heads up: this function ignored dry-run — it may have sent real emails. Update send_notification.');
      } else {
        toast.success(notifDry ? 'Dry-run complete' : 'Notification sent');
      }
    } catch (e: any) { setNotifResult({ error: e.message }); toast.error(e.message); }
    finally { setNotifBusy(false); }
  };

  // ── Reminder sweep ──────────────────────────────────────────────
  const [sweepBusy, setSweepBusy] = useState(false);
  const [sweepResult, setSweepResult] = useState<any>(null);
  const runSweep = async (dry: boolean) => {
    setSweepBusy(true); setSweepResult(null);
    try {
      const res = await runReminderSweep(dry);
      setSweepResult(res);
      toast.success(dry ? 'Sweep dry-run complete' : 'Sweep executed');
    } catch (e: any) { setSweepResult({ error: e.message }); toast.error(e.message); }
    finally { setSweepBusy(false); }
  };

  // ── Notification log ────────────────────────────────────────────
  const [logs, setLogs] = useState<any[]>([]);
  const [logsBusy, setLogsBusy] = useState(false);
  const loadLogs = async () => {
    setLogsBusy(true);
    try { setLogs(await listNotificationLog(25)); }
    catch (e: any) { toast.error(e.message); }
    finally { setLogsBusy(false); }
  };
  useEffect(() => { loadLogs(); }, []);

  const anyLive = !inviteDry || !notifDry;

  return (
    <div className="max-w-4xl">
      <PageHeader
        title={<span className="flex items-center gap-2"><MailCheck className="w-5 h-5 text-brand-600" /> Email test console</span>}
        subtitle="Super-admin only — drives the live invite_member, send_notification and send_reminder functions. No extra function to deploy."
      />

      <div className="card p-3 mb-5 flex items-start gap-2 border-brand-100 dark:border-brand-900/40 bg-brand-50/50 dark:bg-brand-900/15">
        <AlertCircle className="w-4 h-4 text-brand-600 shrink-0 mt-0.5" />
        <p className="text-xs text-gray-600 dark:text-gray-300">
          Dry-run safety for notifications and the sweep needs the updated <code>send_notification</code> and
          <code> send_reminder</code> code deployed. If a dry-run result is missing <code>"dry_run": true</code>,
          that function is still the old version and may have sent real email.
        </p>
      </div>

      {anyLive && (
        <div className="card p-3 mb-5 flex items-start gap-2 border-amber-200 dark:border-amber-900/50 bg-amber-50/60 dark:bg-amber-900/20">
          <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <p className="text-xs text-amber-800 dark:text-amber-200">
            Live mode is selected somewhere below. Real emails will be delivered via Loops.
          </p>
        </div>
      )}

      {/* ── Configuration probe ── */}
      <section className="card p-4 mb-5">
        <div className="flex items-center justify-between mb-3 gap-2 flex-wrap">
          <h2 className="text-sm font-bold text-gray-900 dark:text-gray-100 flex items-center gap-2">
            <Settings2 className="w-4 h-4 text-gray-400" /> Provider configuration
          </h2>
          <div className="flex items-center gap-2">
            <ClubSelect value={cfgClub} onChange={setCfgClub} options={clubOptions} />
            <button onClick={loadConfig} disabled={configBusy} className="btn btn-sm btn-secondary">
              {configBusy ? <Spinner className="w-4 h-4" /> : <RefreshCw className="w-3.5 h-3.5" />} Probe
            </button>
          </div>
        </div>
        <p className="text-2xs text-gray-400 mb-3">
          Runs an invite dry-run to read server config (no email sent). Reveals the API key, site URL and invite template.
        </p>
        {config && !config.error ? (
          <div className="space-y-2">
            <div className="flex flex-wrap gap-2">
              <Flag ok={!!config.loops_api_key} label="LOOPS_API_KEY" />
              <Flag ok={!!config.site_url_set} label="SITE_URL" />
              <Flag ok={!!config.template_configured} label="LOOPS_TID_INVITE" />
            </div>
            <p className="text-2xs text-gray-400">
              Delivery path: <span className="font-mono">{config.via ?? '—'}</span>
              {config.template_id ? <> · invite template <span className="font-mono">{config.template_id}</span></> : null}
            </p>
          </div>
        ) : config?.error ? (
          <p className="text-xs text-red-500">{config.error}</p>
        ) : (
          <p className="text-xs text-gray-400">Pick a club and press Probe.</p>
        )}
      </section>

      {/* ── Invite flow ── */}
      <section className="card p-4 mb-5">
        <h2 className="text-sm font-bold text-gray-900 dark:text-gray-100 flex items-center gap-2 mb-1">
          <Send className="w-4 h-4 text-gray-400" /> Invite flow (end-to-end)
        </h2>
        <p className="text-xs text-gray-500 dark:text-gray-400 mb-3">
          Exercises <code>invite_member</code> — real link generation + Loops delivery to any address.
        </p>
        <div className="grid sm:grid-cols-2 gap-3">
          <label className="block">
            <span className="text-2xs font-semibold uppercase tracking-wider text-gray-400">Recipient</span>
            <input className="input mt-1" type="email" value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} placeholder="invitee@example.com" />
          </label>
          <label className="block">
            <span className="text-2xs font-semibold uppercase tracking-wider text-gray-400">Club</span>
            <ClubSelect value={inviteClub} onChange={setInviteClub} options={clubOptions} className="mt-1 w-full" />
          </label>
        </div>
        <div className="flex flex-wrap items-center gap-3 mt-3">
          <ModeToggle dryRun={inviteDry} onChange={setInviteDry} />
          <button onClick={runInvite} disabled={inviteBusy} className={`btn btn-md ${inviteDry ? 'btn-primary' : 'btn-danger'}`}>
            {inviteBusy ? <Spinner className="w-4 h-4" /> : inviteDry ? <FlaskConical className="w-4 h-4" /> : <Send className="w-4 h-4" />}
            {inviteDry ? 'Run dry-run' : 'Send invite'}
          </button>
        </div>
        {inviteResult && <Result data={inviteResult} />}
      </section>

      {/* ── Notification tester ── */}
      <section className="card p-4 mb-5">
        <h2 className="text-sm font-bold text-gray-900 dark:text-gray-100 flex items-center gap-2 mb-1">
          <Mailbox className="w-4 h-4 text-gray-400" /> Notification tester
        </h2>
        <p className="text-xs text-gray-500 dark:text-gray-400 mb-3">
          Drives <code>send_notification</code>. Emails go to the selected members' recorded addresses — pick yourself to test safely.
        </p>

        <div className="grid sm:grid-cols-2 gap-3">
          <label className="block">
            <span className="text-2xs font-semibold uppercase tracking-wider text-gray-400">Club</span>
            <ClubSelect value={notifClub} onChange={(v) => { setNotifClub(v); setPicked(new Set()); }} options={clubOptions} className="mt-1 w-full" />
          </label>
          <label className="block">
            <span className="text-2xs font-semibold uppercase tracking-wider text-gray-400">Email kind</span>
            <select className="input mt-1" value={kind} onChange={(e) => onKindChange(e.target.value as NotifKind)}>
              {NOTIF_KINDS.map((k) => <option key={k.value} value={k.value}>{k.label} — {k.hint}</option>)}
            </select>
          </label>
        </div>

        <div className="mt-3">
          <div className="flex items-center justify-between mb-1">
            <span className="text-2xs font-semibold uppercase tracking-wider text-gray-400 flex items-center gap-1"><Users className="w-3.5 h-3.5" /> Recipients</span>
            <button onClick={pickMe} className="btn btn-sm btn-ghost">Select me</button>
          </div>
          <div className="border border-gray-100 dark:border-gray-700 rounded-lg max-h-44 overflow-y-auto divide-y divide-gray-50 dark:divide-gray-800">
            {membersBusy ? (
              <div className="p-3 text-xs text-gray-400 flex items-center gap-2"><Spinner className="w-4 h-4" /> Loading members…</div>
            ) : members.length === 0 ? (
              <div className="p-3 text-xs text-gray-400">No members in this club.</div>
            ) : members.map((m) => (
              <label key={m.id} className="flex items-center gap-2 px-3 py-2 text-xs cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800/60">
                <input type="checkbox" checked={picked.has(m.id)} onChange={() => togglePick(m.id)} />
                <span className="font-medium text-gray-700 dark:text-gray-200">{m.first_name} {m.last_name ?? ''}</span>
                <span className="text-gray-400">{m.email ?? 'no email'}</span>
              </label>
            ))}
          </div>
        </div>

        <label className="block mt-3">
          <span className="text-2xs font-semibold uppercase tracking-wider text-gray-400">Extra merge variables (JSON)</span>
          <textarea
            className={`input mt-1 font-mono text-xs h-32 ${parsedData.ok ? '' : 'border-red-400 focus:border-red-400'}`}
            value={dataText} onChange={(e) => setDataText(e.target.value)} spellCheck={false}
          />
          {!parsedData.ok && <span className="text-2xs text-red-500">Invalid JSON: {parsedData.error}</span>}
        </label>

        <div className="flex flex-wrap items-center gap-3 mt-3">
          <ModeToggle dryRun={notifDry} onChange={setNotifDry} />
          <button onClick={sendNotif} disabled={notifBusy} className={`btn btn-md ${notifDry ? 'btn-primary' : 'btn-danger'}`}>
            {notifBusy ? <Spinner className="w-4 h-4" /> : notifDry ? <FlaskConical className="w-4 h-4" /> : <Send className="w-4 h-4" />}
            {notifDry ? 'Run dry-run' : `Send to ${picked.size || 0}`}
          </button>
        </div>
        {notifResult && <Result data={notifResult} />}
      </section>

      {/* ── Reminder sweep ── */}
      <section className="card p-4 mb-5">
        <h2 className="text-sm font-bold text-gray-900 dark:text-gray-100 flex items-center gap-2 mb-1">
          <Clock className="w-4 h-4 text-gray-400" /> Scheduled reminder sweep
        </h2>
        <p className="text-xs text-gray-500 dark:text-gray-400 mb-3">
          Runs <code>send_reminder</code> across every club — the job the cron schedule fires daily.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <button onClick={() => runSweep(true)} disabled={sweepBusy} className="btn btn-md btn-primary">
            {sweepBusy ? <Spinner className="w-4 h-4" /> : <FlaskConical className="w-4 h-4" />} Dry-run sweep
          </button>
          <button onClick={() => runSweep(false)} disabled={sweepBusy} className="btn btn-md btn-danger">
            <Send className="w-4 h-4" /> Run live sweep
          </button>
        </div>
        {sweepResult && <Result data={sweepResult} />}
      </section>

      {/* ── Notification log ── */}
      <section className="card p-4">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-bold text-gray-900 dark:text-gray-100 flex items-center gap-2">
            <ListChecks className="w-4 h-4 text-gray-400" /> Recent delivery log
          </h2>
          <button onClick={loadLogs} disabled={logsBusy} className="btn btn-sm btn-ghost">
            {logsBusy ? <Spinner className="w-4 h-4" /> : <RefreshCw className="w-3.5 h-3.5" />}
          </button>
        </div>
        {logs.length === 0 ? (
          <p className="text-xs text-gray-400">No notifications logged yet (or RLS hides clubs you don't admin).</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-gray-400 border-b border-gray-100 dark:border-gray-700">
                  <th className="py-1.5 pr-3 font-semibold">When</th>
                  <th className="py-1.5 pr-3 font-semibold">Kind</th>
                  <th className="py-1.5 pr-3 font-semibold">Recipient</th>
                  <th className="py-1.5 pr-3 font-semibold">Status</th>
                  <th className="py-1.5 font-semibold">Detail</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((l) => (
                  <tr key={l.id} className="border-b border-gray-50 dark:border-gray-800">
                    <td className="py-1.5 pr-3 text-gray-500 whitespace-nowrap">{new Date(l.sent_at).toLocaleString()}</td>
                    <td className="py-1.5 pr-3"><span className="badge badge-gray">{l.kind}</span></td>
                    <td className="py-1.5 pr-3 text-gray-600 dark:text-gray-300">{l.recipient ?? '—'}</td>
                    <td className="py-1.5 pr-3"><LogStatus status={l.status} /></td>
                    <td className="py-1.5 text-gray-400 max-w-xs truncate">{l.error ?? l.provider_id ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function ClubSelect({ value, onChange, options, className = '' }: {
  value: string; onChange: (v: string) => void; options: { id: string; name: string }[]; className?: string;
}) {
  if (options.length === 0) {
    return <input className={`input input-sm font-mono ${className}`} value={value} onChange={(e) => onChange(e.target.value)} placeholder="club uuid" />;
  }
  return (
    <select className={`input input-sm ${className}`} value={value} onChange={(e) => onChange(e.target.value)}>
      {options.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
    </select>
  );
}

function Flag({ ok, label }: { ok: boolean; label: string }) {
  return (
    <span className={`badge ${ok ? 'badge-green' : 'badge-gray'} font-mono`}>
      {ok ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />} {label}
    </span>
  );
}

function LogStatus({ status }: { status: string }) {
  const map: Record<string, string> = { sent: 'badge-green', skipped: 'badge-gray', failed: 'badge-red' };
  return <span className={`badge ${map[status] ?? 'badge-gray'} capitalize`}>{status}</span>;
}

function ModeToggle({ dryRun, onChange }: { dryRun: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center gap-1 p-0.5 rounded-lg bg-gray-100 dark:bg-gray-800 text-xs font-medium">
      <button
        onClick={() => onChange(true)}
        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md transition-colors ${
          dryRun ? 'bg-white dark:bg-gray-700 text-brand-600 dark:text-brand-300 shadow-xs' : 'text-gray-500'
        }`}>
        <FlaskConical className="w-3.5 h-3.5" /> Dry-run
      </button>
      <button
        onClick={() => onChange(false)}
        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md transition-colors ${
          !dryRun ? 'bg-white dark:bg-gray-700 text-red-600 dark:text-red-300 shadow-xs' : 'text-gray-500'
        }`}>
        <Send className="w-3.5 h-3.5" /> Live
      </button>
    </div>
  );
}
