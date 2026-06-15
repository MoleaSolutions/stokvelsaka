import { Link } from 'react-router-dom';
import { Logo } from '../components/ui';
import { ThemeButton } from '../components/ThemeToggle';
import { PRICING_TIERS, formatRand } from '../lib/pricing';
import { Check, Sparkles, ArrowRight } from 'lucide-react';

export default function Pricing() {
  return (
    <div className="min-h-screen bg-white dark:bg-gray-950 flex flex-col">
      <nav className="max-w-5xl w-full mx-auto flex items-center justify-between px-6 py-5">
        <Link to="/"><Logo className="text-xl" /></Link>
        <div className="flex items-center gap-2">
          <ThemeButton />
          <Link to="/login" className="btn btn-md btn-ghost">Sign in</Link>
          <Link to="/signup" className="btn btn-md btn-primary">Register Yours</Link>
        </div>
      </nav>

      <header className="max-w-3xl mx-auto text-center px-6 pt-16 pb-10">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gray-400 mb-4">Pricing</p>
        <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-gray-900 dark:text-white">
          Simple pricing, <span className="underline-draw text-brand-600">by size</span>
        </h1>
        <p className="mt-5 text-lg text-gray-500 dark:text-gray-400">
          Per club, per month. Every plan includes all features — you only move up as your membership grows.
          Payment processing is not included.
        </p>
      </header>

      <section className="max-w-5xl w-full mx-auto px-6 pb-12">
        <div className="grid sm:grid-cols-3 gap-4">
          {PRICING_TIERS.map((t) => (
            <div key={t.id} className={`card p-6 flex flex-col ${t.id === 'standard' ? 'ring-2 ring-brand-500' : ''}`}>
              {t.id === 'standard' && <span className="badge badge-brand self-start mb-2">Most popular</span>}
              <p className="text-xs uppercase tracking-wider text-gray-400">{t.label}</p>
              <p className="text-3xl font-bold text-gray-900 dark:text-white mt-1">
                {t.price === 0 ? 'Free' : formatRand(t.price)}
                {t.price !== 0 && <span className="text-sm font-normal text-gray-400">/mo</span>}
              </p>
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">{t.blurb}</p>
              <ul className="mt-4 space-y-2 text-sm text-gray-600 dark:text-gray-300 flex-1">
                <li className="flex gap-2"><Check className="w-4 h-4 text-brand-500 shrink-0" /> All features included</li>
                <li className="flex gap-2"><Check className="w-4 h-4 text-brand-500 shrink-0" /> Proof of payment storage</li>
                <li className="flex gap-2"><Check className="w-4 h-4 text-brand-500 shrink-0" /> Members, goals, contributions & penalties</li>
                <li className="flex gap-2"><Sparkles className="w-4 h-4 text-brand-500 shrink-0" /> Analytics & forecasting</li>
              </ul>
              <Link to="/signup" className={`btn btn-md w-full mt-5 ${t.id === 'standard' ? 'btn-primary' : 'btn-secondary'}`}>
                Register Yours <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          ))}
        </div>
        <p className="text-center text-xs text-gray-400 mt-6">Pricing scales automatically with your active membership — no manual upgrades needed.</p>
      </section>

      <footer className="max-w-5xl w-full mx-auto px-6 py-8 border-t border-gray-100 dark:border-gray-800 text-center text-xs text-gray-400">
        <Link to="/" className="hover:text-brand-600">← Back to home</Link>
        <span className="mx-2">·</span>
        © {new Date().getFullYear()} Stokvelsaka
      </footer>
    </div>
  );
}
