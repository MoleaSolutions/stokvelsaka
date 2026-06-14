import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { signIn } from '../lib/auth';
import { Logo } from '../components/ui';

const FEATURES = [
  { icon: '👥', title: 'members', desc: 'roles & beneficiaries' },
  { icon: '🎯', title: 'goals', desc: 'weekly · monthly · yearly' },
  { icon: '💸', title: 'contributions', desc: 'advance & late tracking' },
  { icon: '⚠️', title: 'penalties', desc: 'auto from your rules' },
  { icon: '🧾', title: 'proof of payment', desc: 'upload & retain' },
  { icon: '🏦', title: 'ozow eft', desc: 'no card data stored' },
  { icon: '📅', title: 'events', desc: 'weddings to funerals' },
  { icon: '📝', title: 'meetings', desc: 'agenda & minutes' },
  { icon: '🔮', title: 'ai forecast', desc: 'growth vs actuals' },
];

export default function Login() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await signIn(email, password);
      // Routing decides: no club → /setup, else dashboard.
      navigate('/app');
    } catch (err: any) {
      setError(err.message || 'Failed to sign in');
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-surface-raised dark:bg-gray-900 flex flex-col">
      {/* Scrolling feature strip (from the zama login journey) */}
      <div className="w-full overflow-hidden py-5 border-b border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900">
        <div className="flex animate-scroll space-x-4">
          {[...FEATURES, ...FEATURES, ...FEATURES].map((f, i) => (
            <div key={i} className="flex-shrink-0 w-60 px-5 py-3 bg-gray-50 dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 mx-1">
              <div className="flex items-center gap-3">
                <span className="text-2xl">{f.icon}</span>
                <div>
                  <div className="text-sm text-gray-900 dark:text-white font-medium">{f.title}</div>
                  <div className="text-xs text-gray-500 dark:text-gray-400">{f.desc}</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center p-4">
        <div className="w-full max-w-md">
          <div className="text-center mb-8">
            <Logo className="text-3xl justify-center" />
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-2 tracking-widest uppercase">
              power to your stokvel
            </p>
          </div>

          <div className="card p-8">
            <div className="text-center mb-6">
              <h2 className="text-lg font-bold text-gray-900 dark:text-white">Welcome back</h2>
              <p className="text-xs text-gray-500 dark:text-gray-400">Sign in to manage your stokvel</p>
            </div>

            {error && (
              <div className="mb-4 p-3 bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20 rounded-lg text-xs text-red-600 dark:text-red-400">
                {error}
              </div>
            )}

            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="label">Email</label>
                <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
                  className="input" placeholder="you@example.com" />
              </div>
              <div>
                <label className="label">Password</label>
                <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)}
                  className="input" placeholder="••••••••" />
              </div>
              <button type="submit" disabled={loading} className="btn btn-md btn-primary w-full mt-2">
                {loading ? 'Signing in…' : 'Sign in'}
              </button>
            </form>

            <div className="mt-6 flex items-center justify-between text-xs border-t border-gray-100 dark:border-gray-700 pt-5">
              <Link to="/signup" className="text-gray-600 dark:text-gray-300 hover:text-brand-600">Create account</Link>
              <Link to="/" className="text-gray-600 dark:text-gray-300 hover:text-brand-600">← Home</Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
