import { useRef, useState } from 'react';
import { Save, Building2, Landmark, Bell, CreditCard, ImageUp, Trash2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useAsync } from '../../hooks/useAsync';
import { PageHeader, Spinner } from '../../components/ui';
import { updateClub, getClubBilling, uploadClubLogo, removeClubLogo } from '../../lib/clubs';
import { PRICING_TIERS, formatRand, CURRENCIES } from '../../lib/pricing';
import { ComboBox } from '../../components/Form';
import { SA_BANKS } from '../../lib/constants';

export default function Settings() {
  const { activeMembership, refreshMemberships } = useAuth();
  const toast = useToast();
  const club = activeMembership!.club;
  const { data: billing } = useAsync(() => getClubBilling(club.id), [club.id]);

  const [f, setF] = useState({
    name: club.name, vision: club.vision ?? '', mission: club.mission ?? '', constitution: club.constitution ?? '',
    default_currency: club.default_currency ?? 'ZAR',
    bank_account_name: club.bank_account_name ?? '', bank_name: club.bank_name ?? '',
    bank_account_number: club.bank_account_number ?? '', bank_branch_code: club.bank_branch_code ?? '',
  });
  const [notif, setNotif] = useState(club.notification_settings);
  const [saving, setSaving] = useState(false);
  const set = (k: string, v: string) => setF((p) => ({ ...p, [k]: v }));

  // ── Logo ───────────────────────────────────────────────────────
  const fileRef = useRef<HTMLInputElement>(null);
  const [logoUrl, setLogoUrl] = useState<string | null>(club.logo_url);
  const [logoBusy, setLogoBusy] = useState(false);

  const onPickLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // let the same file be re-selected after a failure
    if (!file) return;
    setLogoBusy(true);
    try {
      const url = await uploadClubLogo(club.id, file);
      setLogoUrl(url);
      await refreshMemberships();
      toast.success('Logo updated');
    } catch (err: any) { toast.error(err.message); } finally { setLogoBusy(false); }
  };

  const onRemoveLogo = async () => {
    setLogoBusy(true);
    try {
      await removeClubLogo(club.id, logoUrl);
      setLogoUrl(null);
      await refreshMemberships();
      toast.success('Logo removed');
    } catch (err: any) { toast.error(err.message); } finally { setLogoBusy(false); }
  };

  const save = async () => {
    setSaving(true);
    try {
      await updateClub(club.id, { ...f, notification_settings: notif } as any);
      await refreshMemberships();
      toast.success('Settings saved');
    } catch (e: any) { toast.error(e.message); } finally { setSaving(false); }
  };

  return (
    <>
      <PageHeader title="Settings" subtitle="Club profile, banking, notifications and plan"
        action={<button className="btn btn-md btn-primary" onClick={save} disabled={saving}>{saving ? <Spinner className="w-4 h-4" /> : <Save className="w-4 h-4" />} Save</button>} />

      <div className="grid lg:grid-cols-2 gap-6">
        <section className="card p-5">
          <h2 className="font-bold flex items-center gap-2 mb-4"><Building2 className="w-4 h-4 text-brand-600" /> Club profile</h2>
          <div className="space-y-3">
            <div>
              <label className="label">Logo</label>
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-xl border border-gray-100 dark:border-gray-700 bg-surface-raised dark:bg-gray-800 flex items-center justify-center overflow-hidden shrink-0">
                  {logoUrl
                    ? <img src={logoUrl} alt={`${club.name} logo`} className="w-full h-full object-contain" />
                    : <span className="text-2xl font-bold text-brand-600">{club.name?.[0]?.toUpperCase() ?? 'S'}</span>}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" className="hidden" onChange={onPickLogo} />
                    <button type="button" className="btn btn-sm btn-secondary" onClick={() => fileRef.current?.click()} disabled={logoBusy}>
                      {logoBusy ? <Spinner className="w-4 h-4" /> : <ImageUp className="w-4 h-4" />} {logoUrl ? 'Replace' : 'Upload'}
                    </button>
                    {logoUrl && (
                      <button type="button" className="btn btn-sm btn-ghost text-gray-400" onClick={onRemoveLogo} disabled={logoBusy}>
                        <Trash2 className="w-4 h-4" /> Remove
                      </button>
                    )}
                  </div>
                  <p className="text-2xs text-gray-400 mt-1">PNG, JPG, WEBP or SVG · max 2 MB. Saved instantly.</p>
                </div>
              </div>
            </div>
            <div><label className="label">Name</label><input className="input" value={f.name} onChange={(e) => set('name', e.target.value)} /></div>
            <div>
              <label className="label">Currency</label>
              <select className="input" value={f.default_currency} onChange={(e) => set('default_currency', e.target.value)}>
                {CURRENCIES.map((c) => <option key={c.code} value={c.code}>{c.code} — {c.name}</option>)}
              </select>
              <p className="text-2xs text-gray-400 mt-1">Used to display all club amounts. SaaS billing is always in ZAR.</p>
            </div>
            <div><label className="label">Vision</label><textarea className="input min-h-[60px]" value={f.vision} onChange={(e) => set('vision', e.target.value)} /></div>
            <div><label className="label">Mission</label><textarea className="input min-h-[60px]" value={f.mission} onChange={(e) => set('mission', e.target.value)} /></div>
            <div><label className="label">Constitution</label><textarea className="input min-h-[100px]" value={f.constitution} onChange={(e) => set('constitution', e.target.value)} placeholder="Paste your constitution or a link to it" /></div>
          </div>
        </section>

        <div className="space-y-6">
          <section className="card p-5">
            <h2 className="font-bold flex items-center gap-2 mb-1"><Landmark className="w-4 h-4 text-brand-600" /> Bank account</h2>
            <p className="text-xs text-gray-500 mb-4">Required by Ozow EFT. No card details are ever stored.</p>
            <div className="grid sm:grid-cols-2 gap-3">
              <div><label className="label">Account name</label><input className="input" value={f.bank_account_name} onChange={(e) => set('bank_account_name', e.target.value)} /></div>
              <div><label className="label">Bank</label><ComboBox listId="sa-banks" options={SA_BANKS} value={f.bank_name} onChange={(v) => set('bank_name', v)} placeholder="Select or type a bank" /></div>
              <div><label className="label">Account number</label><input className="input" value={f.bank_account_number} onChange={(e) => set('bank_account_number', e.target.value)} /></div>
              <div><label className="label">Branch code</label><input className="input" value={f.bank_branch_code} onChange={(e) => set('bank_branch_code', e.target.value)} /></div>
            </div>
          </section>

          <section className="card p-5">
            <h2 className="font-bold flex items-center gap-2 mb-4"><Bell className="w-4 h-4 text-brand-600" /> Notifications</h2>
            <div className="space-y-2">
              <Toggle label="Email reminders" checked={notif.email} onChange={(v) => setNotif({ ...notif, email: v })} />
              <Toggle label="SMS reminders" checked={false} disabled comingSoon onChange={() => {}} />
              <Toggle label="Penalty notices" checked={notif.penalty_notices} onChange={(v) => setNotif({ ...notif, penalty_notices: v })} />
              <div className="flex items-center justify-between pt-1">
                <span className="text-sm text-gray-600 dark:text-gray-300">Remind days before due</span>
                <input type="number" className="input input-sm w-20" value={notif.reminders_days_before}
                  onChange={(e) => setNotif({ ...notif, reminders_days_before: Number(e.target.value) })} />
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* Billing */}
      <section className="card p-5 mt-6">
        <h2 className="font-bold flex items-center gap-2 mb-4"><CreditCard className="w-4 h-4 text-brand-600" /> Plan & billing</h2>
        <p className="text-sm text-gray-500 mb-4">
          You're on the <strong className="text-gray-900 dark:text-gray-100 capitalize">{billing?.tier ?? 'free'}</strong> plan
          {billing ? ` — ${formatRand(billing.monthly_price)}/month for ${billing.active_members} active members.` : '.'}
          {' '}Pricing scales automatically with membership.
        </p>
        <div className="grid sm:grid-cols-3 gap-3">
          {PRICING_TIERS.map((t) => (
            <div key={t.id} className={`rounded-xl border p-4 ${billing?.tier === t.id ? 'border-brand-500 ring-1 ring-brand-500 bg-brand-50/40 dark:bg-brand-900/20' : 'border-gray-100 dark:border-gray-700'}`}>
              <p className="text-xs uppercase tracking-wider text-gray-400">{t.label}</p>
              <p className="text-2xl font-bold text-gray-900 dark:text-gray-100">{t.price === 0 ? 'Free' : `${formatRand(t.price)}`}<span className="text-xs font-normal text-gray-400">{t.price ? '/mo' : ''}</span></p>
              <p className="text-xs text-gray-500 mt-1">{t.blurb}</p>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}

function Toggle({ label, checked, onChange, disabled, comingSoon }: {
  label: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean; comingSoon?: boolean;
}) {
  return (
    <label className={`flex items-center justify-between ${disabled ? 'cursor-not-allowed' : 'cursor-pointer'}`}>
      <span className="text-sm text-gray-600 dark:text-gray-300 flex items-center gap-2">
        {label}
        {comingSoon && <span className="badge badge-gray">Coming soon</span>}
      </span>
      <button type="button" onClick={() => !disabled && onChange(!checked)} disabled={disabled}
        className={`w-10 h-6 rounded-full transition-colors relative ${checked ? 'bg-brand-600' : 'bg-gray-300 dark:bg-gray-600'} ${disabled ? 'opacity-50' : ''}`}>
        <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white transition-transform ${checked ? 'translate-x-4' : ''}`} />
      </button>
    </label>
  );
}
