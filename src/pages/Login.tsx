import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { signIn } from '../lib/auth';
import { Logo } from '../components/ui';
import { ThemeButton } from '../components/ThemeToggle';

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
    <div className="min-h-screen bg-surface-raised dark:bg-gray-950 flex flex-col">
      <nav className="max-w-5xl w-full mx-auto flex items-center justify-between px-6 py-5">
        <Link to="/"><Logo className="text-lg" /></Link>
        <div className="flex items-center gap-2">
          <ThemeButton />
          <Link to="/" className="btn btn-md btn-ghost">← Home</Link>
        </div>
      </nav>

      <div className="flex-1 flex items-center justify-center p-4">
        <div className="w-full max-w-md">
          <div className="text-center mb-8">
            <p className="text-xs text-gray-400 tracking-[0.2em] uppercase">Welcome back</p>
            <h1 className="text-3xl font-bold text-gray-900 dark:text-white mt-2">
              Sign in to <span className="underline-draw text-brand-600">your stokvel</span>
            </h1>
            <p className="mt-3 text-xs text-gray-500 dark:text-gray-400">
              This is the Stokvelsaka community site. Hosting your own copy? Your instance has its own sign-in.
            </p>
          </div>

          <div className="card p-8">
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
