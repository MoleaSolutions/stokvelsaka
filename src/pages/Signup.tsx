import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { signUp } from '../lib/auth';
import { Logo } from '../components/ui';

export default function Signup() {
  const navigate = useNavigate();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const data = await signUp(email, password, fullName);
      // If email confirmation is off, a session exists → go straight in.
      if (data.session) navigate('/setup');
      else setDone(true);
    } catch (err: any) {
      setError(err.message || 'Failed to create account');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-surface-raised dark:bg-gray-900 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <Logo className="text-3xl justify-center" />
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-2 tracking-widest uppercase">
            create your account
          </p>
        </div>

        <div className="card p-8">
          {done ? (
            <div className="text-center py-4">
              <p className="font-semibold text-gray-900 dark:text-white mb-2">Check your email</p>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                We sent a confirmation link to <strong>{email}</strong>. Confirm it, then sign in.
              </p>
              <Link to="/login" className="btn btn-md btn-primary mt-5 inline-flex">Go to sign in</Link>
            </div>
          ) : (
            <>
              <div className="text-center mb-6">
                <h2 className="text-lg font-bold text-gray-900 dark:text-white">Get started</h2>
                <p className="text-xs text-gray-500 dark:text-gray-400">It's free for up to 19 members</p>
              </div>

              {error && (
                <div className="mb-4 p-3 bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20 rounded-lg text-xs text-red-600 dark:text-red-400">
                  {error}
                </div>
              )}

              <form onSubmit={handleSignup} className="space-y-4">
                <div>
                  <label className="label">Full name</label>
                  <input required value={fullName} onChange={(e) => setFullName(e.target.value)}
                    className="input" placeholder="Thabo Mokoena" />
                </div>
                <div>
                  <label className="label">Email</label>
                  <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
                    className="input" placeholder="you@example.com" />
                </div>
                <div>
                  <label className="label">Password</label>
                  <input type="password" required minLength={6} value={password}
                    onChange={(e) => setPassword(e.target.value)} className="input" placeholder="At least 6 characters" />
                </div>
                <button type="submit" disabled={loading} className="btn btn-md btn-primary w-full mt-2">
                  {loading ? 'Creating…' : 'Create account'}
                </button>
              </form>

              <div className="mt-6 flex items-center justify-between text-xs border-t border-gray-100 dark:border-gray-700 pt-5">
                <Link to="/login" className="text-gray-600 dark:text-gray-300 hover:text-brand-600">Have an account? Sign in</Link>
                <Link to="/" className="text-gray-600 dark:text-gray-300 hover:text-brand-600">← Home</Link>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
