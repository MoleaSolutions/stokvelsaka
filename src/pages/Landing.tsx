import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Logo } from '../components/ui';
import { ThemeButton } from '../components/ThemeToggle';
import { ArrowRight } from 'lucide-react';

//const CAPABILITIES = ['Members', 'Goals', 'Contributions', 'Penalties', 'Events', 'Meetings'];
const ROTATING = ['organised', 'accountable', 'transparent', 'full of actionable insights','sustainable'];

/** Cycles through words with a redrawn underline on each change (mutarone-style). */
function RotatingText({ words }: { words: string[] }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setI((p) => (p + 1) % words.length), 2400);
    return () => clearInterval(id);
  }, [words.length]);
  return (
    <span key={i} className="underline-draw animate-fade-in inline-block font-semibold text-brand-600">
      {words[i]}
    </span>
  );
}

export default function Landing() {
  return (
    <div className="min-h-screen bg-white dark:bg-gray-950 flex flex-col">
      <nav className="max-w-5xl w-full mx-auto flex items-center justify-between px-6 py-5">
        <Logo className="text-xl" />
        <div className="flex items-center gap-2">
          <ThemeButton />
          <Link to="/pricing" className="btn btn-md btn-ghost">Pricing</Link>
          <Link to="/login" className="btn btn-md btn-primary">Sign in</Link>
        </div>
      </nav>

      {/* Hero — minimalist */}
      <header className="flex-1 flex items-center">
        <div className="max-w-3xl mx-auto text-center px-6 py-20">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gray-400 mb-6">
            Supercharge to your stokvel
          </p>
          <h1 className="text-4xl sm:text-6xl font-bold tracking-tight text-gray-900 dark:text-white leading-[1.08]">
            Run your stokvel like it{' '}
            <span className="underline-draw text-brand-600">runs itself</span>
          </h1>
    
          <div className="mt-9 flex items-center justify-center gap-3">
            <Link to="/signup" className="btn btn-lg btn-primary group">
              Register Yours <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
            <Link to="/login" className="btn btn-lg btn-secondary">Sign in</Link>
          </div>

           <p className="mt-6 text-lg sm:text-xl text-gray-500 dark:text-gray-400 max-w-xl mx-auto">
            Keep it <RotatingText words={ROTATING} />.
           </p>

          {/* Restrained capability line — text, not cards */}
          <div className="mt-14 flex flex-wrap items-center justify-center gap-x-3 gap-y-2 text-sm text-gray-400">
            {/*CAPABILITIES.map((c, i) => (
              <span key={c} className="flex items-center gap-3">
                <span className="text-gray-500 dark:text-gray-400">{c}</span>
                {i < CAPABILITIES.length - 1 && <span className="text-gray-200 dark:text-gray-700">·</span>}
              </span>
            ))*/}
          </div>
        </div>
      </header>

      <footer className="max-w-5xl w-full mx-auto px-6 py-8 border-t border-gray-100 dark:border-gray-800 text-center text-xs text-gray-400">
        <Link to="/pricing" className="hover:text-brand-600">Pricing</Link>
        <span className="mx-2">·</span>
        © {new Date().getFullYear()} Stokvelsaka
      </footer>
    </div>
  );
}
