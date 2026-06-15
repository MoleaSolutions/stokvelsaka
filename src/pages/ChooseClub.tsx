import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Logo } from '../components/ui';
import { ThemeButton } from '../components/ThemeToggle';
import { signOut as doSignOut } from '../lib/auth';
import { ChevronRight, Shield, User } from 'lucide-react';

export const CLUB_CHOSEN_KEY = 'stokvelsaka.clubChosen';

/**
 * Shown only when a signed-in user belongs to more than one club, so they can
 * pick which stokvel to open. Single-club users never see this.
 */
export default function ChooseClub() {
  const navigate = useNavigate();
  const { memberships, setActiveClub } = useAuth();

  const choose = (clubId: string) => {
    setActiveClub(clubId);
    sessionStorage.setItem(CLUB_CHOSEN_KEY, '1');
    navigate('/app', { replace: true });
  };

  return (
    <div className="min-h-screen bg-surface-raised dark:bg-gray-900 flex flex-col">
      <header className="flex items-center justify-between px-6 py-4 border-b border-gray-100 dark:border-gray-800">
        <Logo />
        <div className="flex items-center gap-2">
          <ThemeButton />
          <button onClick={() => doSignOut().then(() => navigate('/login'))} className="text-xs text-gray-500 hover:text-gray-800">
            Sign out
          </button>
        </div>
      </header>

      <div className="flex-1 flex items-center justify-center p-4">
        <div className="w-full max-w-md">
          <div className="text-center mb-6">
            <h1 className="text-xl font-bold text-gray-900 dark:text-white">Choose a stokvel</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
              You belong to {memberships.length} clubs. Pick one to continue — you can switch any time from the sidebar.
            </p>
          </div>

          <div className="space-y-2">
            {memberships.map((m) => (
              <button
                key={m.club_id}
                onClick={() => choose(m.club_id)}
                className="card-interactive w-full p-4 flex items-center gap-3 text-left"
              >
                <div className="w-10 h-10 rounded-xl bg-brand-600 text-white flex items-center justify-center font-bold">
                  {m.club?.name?.[0]?.toUpperCase() ?? 'S'}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-gray-900 dark:text-gray-100 truncate">{m.club?.name}</p>
                  <span className={`badge ${m.role === 'admin' ? 'badge-brand' : 'badge-gray'} mt-0.5`}>
                    {m.role === 'admin' ? <><Shield className="w-3 h-3" /> Admin</> : <><User className="w-3 h-3" /> Member</>}
                  </span>
                </div>
                <ChevronRight className="w-5 h-5 text-gray-300" />
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
