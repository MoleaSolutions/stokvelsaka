import { useEffect, useMemo, useState } from 'react';
import {
  MailCheck, Send, FlaskConical, RefreshCw, AlertCircle, CheckCircle2,
  XCircle, Clock, Settings2, Mailbox, ListChecks,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { PageHeader, Spinner } from '../../components/ui';
import {
  getEmailConfig, testEmail, testInvite, runReminderSweep,
  listNotificationLog, type EmailKind,
} from '../../lib/api';

// ── Email kinds + sensible default merge variables for each template ──
const KINDS: { value: EmailKind; label: string; hint: string }[] = [
  { value: 'invite', label: 'Invite', hint: 'New member onboarding link' },
  { value: 'reminder', label: 'Reminder', hint: 'Contribution due soon' },
  { value: 'overdue', label: 'Overdue', hint: 'Contribution past due' },
  { value: 'penalty', label: 'Penalty', hint: 'Penalty notice' },
  { value: 'meeting', label: 'Meeting', hint: 'Meeting / event notice' },
  { value: 'meeting_reminder', label: 'Meeting reminder', hint: 'Upcoming meeting nudge' },
];

const SAMPLE_DATA: Record<EmailKind, Record<string, unknown>> = {
  invite: {
    first_name: 'Thabo', club_name: 'Test Stokvel', currency: 'R',
    action_link: 'https://example.com/invite?token=TEST', login_url: 'https://example.com/login',
  },
  reminder: {
    first_name: 'Thabo', club_name: 'Test Stokvel', currency: 'R',
    period: 'July 2026', due_date: '2026-07-05', amount_due: '500.00',
  },
  overdue: {
    first_name: 'Thabo', club_name: 'Test Stokvel', currency: 'R',
    period: 'June 2026', due_date: '2026-06-05', amount_due: '500.00', days_overdue: 19,
  },
  penalty: {
    first_name: 'Thabo', club_name: 'Test Stokvel', currency: 'R',
    amount: '150.00', reason: 'Late contribution',
  },
  meeting: {
    first_name: 'Thabo', club_name: 'Test Stokvel',
    title: 'Monthly Meeting', date: '2026-07-10', time: '18:00', location: 'Zoom',
  },
  meeting_reminder: {
    first_name: 'Thabo', club_name: 'Test Stokvel',
    title: 'Monthly Meeting', date: '2026-07-10', time: '18:00', location: 'Zoom', days_until: 2,
  },
};

function Result({ data }: { data: unknown }) {
  return (
    <pre className="mt-3 text-2xs leading-relaxed bg-gray-50 dark:bg-gray-800/60 border border-gray-100 dark:border-gray-700 rounded-lg p-3 overflow-auto max-h-72 text-gray-700 dark:text-gray-200">
      {JSON.stringify(data, null, 2)}
    </pre>
  );
}

export default function EmailTest() {
  const { user, activeMembership } = useAuth();
  const toast = useToast();

  // ── Config health ──────────────────────────────────────────────
  const [config, setConfig] = useState<any>(null);
  const [configBusy, setConfigBusy] = useState(false);
  const loadConfig = async () => {
    setConfigBusy(true);
    try { setConfig(await getEmailConfig()); }
    catch (e: any) { toast.error(e.message); }
    finally { setConfigBusy(false); }
  };
  useEffect(() => { loadConfig(); }, []);

  // ── Transactional tester ───────────────────────────────────────
  const [kind, setKind] = useState<EmailKind>('reminder');
  const [email, setEmail] = useState(user?.email ?? '');
  const [clubId, setClubId] = useState(activeMembership?.club_id ?? '');
  const [dataText, setDataText] = useState(JSON.stringify(SAMPLE_DATA['reminder'], null, 2));
  const [dryRun, setDryRun] = useState(true);
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<any>(null);

  const onKindChange = (k: EmailKind) => {
    setKind(k);
    setDataText(JSON.stringify(SAMPLE_DATA[k], null, 2));
    setResult(null);
  };

  const parsedData = useMemo(() => {
    try { return { ok: true, value: JSON.parse(dataText) }; }
    catch (e: any) { return { ok: false, error: e.message }; }
  }, [dataText]);

  const send = async () => {
    if (!email) return toast.error('Enter a recipient email.');
    if (!parsedData.ok) return toast.error('Merge variables are not valid JSON.');
    setSending(true);
    setResult(null);
    try {
      const res = await testEmail({ kind, email, data: parsedData.value, dry_run: dryRun, club_id: clubId || null });
      setResult(res);
      toast.success(dryRun ? 'Dry-run complete' : 'Email sent');
    } catch (e: any) {
      setResult({ error: e.message });
      toast.error(e.message);
    } finally { setSending(false); }
  };

  // ── Invite flow (end-to-end link generation) ───────────────────
  const [inviteEmail, setInviteEmail] = useState(user?.email ?? '');
  const [inviteClub, setInviteClub] = useState(activeMembership?.club_id ?? '');
  const [inviteDry, setInviteDry] = useState(true);
  const [inviteBusy, setInviteBusy] = useState(false);
  const [inviteResult, setInviteResult] = useState<any>(null);
  const runInvite = async () => {
    if (!inviteEmail || !inviteClub) return toast.error('Invite needs an email and a club id.');
    setInviteBusy(true); setInviteResult(null);
    try {
      const res = await testInvite({ email: inviteEmail, club_id: inviteClub, dry_run: inviteDry });
      setInviteResult(res);
      toast.success(inviteDry ? 'Dry-run complete' : 'Invite sent');
    } catch (e: any) { setInviteResult({ error: e.message }); toast.error(e.message); }
    finally { setInviteBusy(false); }
  };

  // ── Reminder sweep ─────────────────────────────────────────────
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

  // ── Notification log ───────────────────────────────────────────
  const [logs, setLogs] = useState<any[]>([]);
  const [logsBusy, setLogsBusy] = useState(false);
  const loadLogs = async () => {
    setLogsBusy(true);
    try { setLogs(await listNotificationLog(25)); }
    catch (e: any) { toast.error(e.message); }
    finally { setLogsBusy(false); }
  };
  useEffect(() => { loadLogs(); }, []);

  return (
    <div className="max-w-4xl">
      <PageHeader
        title={<span className="flex items-center gap-2"><MailCheck className="w-5 h-5 text-brand-600" /> Email test console</span>}
        subtitle="Super-admin only — simulate (dry-run) or send every transactional email feature."
      />

      {!dryRun && (
        <div className="card p-3 mb-5 flex items-start gap-2 border-amber-200 dark:border-amber-900/50 bg-amber-50/60 dark:bg-amber-900/20">
          <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <p className="text-xs text-amber-800 dark:text-amber-200">
            Live send is enabled. Real emails will be delivered via Loops and may incur provider cost.
          </p>
        </div>
      )}

      {/* ── Configuration health ── */}
      <section className="card p-4 mb-5">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-bold text-gray-900 dark:text-gray-100 flex items-center gap-2">
            <Settings2 className="w-4 h-4 text-gray-400" /> Provider configuration
          </h2>
          <button onClick={loadConfig} disabled={configBusy} className="btn btn-sm btn-ghost">
            {configBusy ? <Spinner className="w-4 h-4" /> : <RefreshCw className="w-3.5 h-3.5" />}
          </button>
        </div>
        {config ? (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              <Flag ok={config.loops_api_key} label="LOOPS_API_KEY" />
              <Flag ok={config.site_url} label="SITE_URL" />
              <Flag ok={config.cron_secret} label="CRON_SECRET" />
            </div>
            <div className="flex flex-wrap gap-2">
              {config.templates?.map((t: any) => (
                <Flag key={t.kind} ok={t.configured} label={t.env} />
              ))}
            </div>
            <p className="text-2xs text-gray-400">Signed in as operator: {config.caller}</p>
          </div>
        ) : (
          <p className="text-xs text-gray-400">Loading configuration…</p>
        )}
      </section>

      {/* ── Transactional tester ── */}
      <section className="card p-4 mb-5">
        <h2 className="text-sm font-bold text-gray-900 dark:text-gray-100 flex items-center gap-2 mb-3">
          <Mailbox className="w-4 h-4 text-gray-400" /> Transactional email tester
        </h2>

        <div className="grid sm:grid-cols-2 gap-3">
          <label className="block">
            <span className="text-2xs font-semibold uppercase tracking-wider text-gray-400">Email kind</span>
            <select className="input mt-1" value={kind} onChange={(e) => onKindChange(e.target.value as EmailKind)}>
              {KINDS.map((k) => <option key={k.value} value={k.value}>{k.label} — {k.hint}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="text-2xs font-semibold uppercase tracking-wider text-gray-400">Recipient</span>
            <input className="input mt-1" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
          </label>
          <label className="block sm:col-span-2">
            <span className="text-2xs font-semibold uppercase tracking-wider text-gray-400">Club id (optional — applies club settings + logs the attempt)</span>
            <input className="input mt-1 font-mono text-xs" value={clubId} onChange={(e) => setClubId(e.target.value)} placeholder="uuid (optional)" />
          </label>
        </div>

        <label className="block mt-3">
          <span className="text-2xs font-semibold uppercase tracking-wider text-gray-400">Merge variables (JSON)</span>
          <textarea
            className={`input mt-1 font-mono text-xs h-44 ${parsedData.ok ? '' : 'border-red-400 focus:border-red-400'}`}
            value={dataText} onChange={(e) => setDataText(e.target.value)} spellCheck={false}
          />
          {!parsedData.ok && <span className="text-2xs text-red-500">Invalid JSON: {parsedData.error}</span>}
        </label>

        <div className="flex flex-wrap items-center gap-3 mt-3">
          <ModeToggle dryRun={dryRun} onChange={setDryRun} />
          <button onClick={send} disabled={sending} className={`btn btn-md ${dryRun ? 'btn-primary' : 'btn-danger'}`}>
            {sending ? <Spinner className="w-4 h-4" /> : dryRun ? <FlaskConical className="w-4 h-4" /> : <Send className="w-4 h-4" />}
            {dryRun ? 'Run dry-run' : 'Send for real'}
          </button>
        </div>
        {result && <Result data={result} />}
      </section>

      {/* ── Invite flow (end-to-end) ── */}
      <section className="card p-4 mb-5">
        <h2 className="text-sm font-bold text-gray-900 dark:text-gray-100 flex items-center gap-2 mb-1">
          <Send className="w-4 h-4 text-gray-400" /> Invite flow (end-to-end)
        </h2>
        <p className="text-xs text-gray-500 dark:text-gray-400 mb-3">
          Exercises the real <code>invite_member</code> function — link generation + Loops delivery. Needs a club id.
        </p>
        <div className="grid sm:grid-cols-2 gap-3">
          <input className="input" type="email" value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} placeholder="invitee@example.com" />
          <input className="input font-mono text-xs" value={inviteClub} onChange={(e) => setInviteClub(e.target.value)} placeholder="club uuid" />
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

      {/* ── Reminder sweep ── */}
      <section className="card p-4 mb-5">
        <h2 className="text-sm font-bold text-gray-900 dark:text-gray-100 flex items-center gap-2 mb-1">
          <Clock className="w-4 h-4 text-gray-400" /> Scheduled reminder sweep
        </h2>
        <p className="text-xs text-gray-500 dark:text-gray-400 mb-3">
          Runs <code>send_reminder</code> across every club — the same job the cron schedule fires daily.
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
          <p className="text-xs text-gray-400">No notifications logged yet.</p>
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
