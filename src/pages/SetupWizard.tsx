import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { createClub, markSetupCompleted } from '../lib/clubs';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Logo, Spinner } from '../components/ui';
import { signOut as doSignOut } from '../lib/auth';
import { Target, Building2, Sparkles, ArrowRight, ArrowLeft } from 'lucide-react';

export default function SetupWizard() {
  const navigate = useNavigate();
  const toast = useToast();
  const { refreshMemberships, setActiveClub, memberships } = useAuth();

  const [step, setStep] = useState(1);
  const [name, setName] = useState('');
  const [currency, setCurrency] = useState('ZAR');
  const [vision, setVision] = useState('');
  const [mission, setMission] = useState('');
  const [saving, setSaving] = useState(false);

  // Already has a club? Don't show the wizard.
  if (memberships.length > 0) {
    navigate('/app', { replace: true });
    return null;
  }

  const finish = async () => {
    if (!name.trim()) { toast.error('Give your stokvel a name'); setStep(1); return; }
    setSaving(true);
    try {
      const club = await createClub({ name: name.trim(), currency, vision: vision.trim() || undefined, mission: mission.trim() || undefined });
      await markSetupCompleted(club.id);
      await refreshMemberships();
      setActiveClub(club.id);
      toast.success(`${club.name} is ready 🎉`);
      navigate('/app', { replace: true });
    } catch (err: any) {
      toast.error(err.message || 'Could not create the club');
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-surface-raised dark:bg-gray-900 flex flex-col">
      <header className="flex items-center justify-between px-6 py-4 border-b border-gray-100 dark:border-gray-800">
        <Logo />
        <button onClick={() => doSignOut().then(() => navigate('/login'))} className="text-xs text-gray-500 hover:text-gray-800">
          Sign out
        </button>
      </header>

      <div className="flex-1 flex items-center justify-center p-4">
        <div className="w-full max-w-lg">
          {/* progress */}
          <div className="flex items-center gap-2 mb-6">
            {[1, 2].map((s) => (
              <div key={s} className={`h-1.5 flex-1 rounded-full ${s <= step ? 'bg-brand-500' : 'bg-gray-200 dark:bg-gray-700'}`} />
            ))}
          </div>

          <div className="card p-8 animate-slide-up">
            {step === 1 && (
              <>
                <div className="w-12 h-12 rounded-2xl bg-brand-50 dark:bg-brand-900/30 flex items-center justify-center text-brand-600 mb-4">
                  <Building2 className="w-6 h-6" />
                </div>
                <h1 className="text-xl font-bold text-gray-900 dark:text-white">Create your stokvel</h1>
                <p className="text-sm text-gray-500 dark:text-gray-400 mt-1 mb-6">
                  You'll be the administrator. You can invite members next.
                </p>

                <div className="space-y-4">
                  <div>
                    <label className="label">Stokvel name</label>
                    <input className="input" value={name} onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Masakhane Family Stokvel" autoFocus />
                  </div>
                  <div>
                    <label className="label">Currency</label>
                    <select className="input" value={currency} onChange={(e) => setCurrency(e.target.value)}>
                      <option value="ZAR">ZAR — South African Rand</option>
                      <option value="USD">USD — US Dollar</option>
                      <option value="GBP">GBP — Pound</option>
                      <option value="EUR">EUR — Euro</option>
                    </select>
                  </div>
                </div>

                <div className="flex justify-end mt-7">
                  <button className="btn btn-md btn-primary" disabled={!name.trim()} onClick={() => setStep(2)}>
                    Continue <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </>
            )}

            {step === 2 && (
              <>
                <div className="w-12 h-12 rounded-2xl bg-brand-50 dark:bg-brand-900/30 flex items-center justify-center text-brand-600 mb-4">
                  <Target className="w-6 h-6" />
                </div>
                <h1 className="text-xl font-bold text-gray-900 dark:text-white">Vision & mission</h1>
                <p className="text-sm text-gray-500 dark:text-gray-400 mt-1 mb-6">Optional — you can edit these any time in settings.</p>

                <div className="space-y-4">
                  <div>
                    <label className="label">Vision</label>
                    <textarea className="input min-h-[72px]" value={vision} onChange={(e) => setVision(e.target.value)}
                      placeholder="Where is the stokvel headed?" />
                  </div>
                  <div>
                    <label className="label">Mission</label>
                    <textarea className="input min-h-[72px]" value={mission} onChange={(e) => setMission(e.target.value)}
                      placeholder="How will you get there?" />
                  </div>
                </div>

                <div className="flex justify-between mt-7">
                  <button className="btn btn-md btn-secondary" onClick={() => setStep(1)} disabled={saving}>
                    <ArrowLeft className="w-4 h-4" /> Back
                  </button>
                  <button className="btn btn-md btn-primary" onClick={finish} disabled={saving}>
                    {saving ? <Spinner className="w-4 h-4" /> : <Sparkles className="w-4 h-4" />}
                    {saving ? 'Creating…' : 'Create stokvel'}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
