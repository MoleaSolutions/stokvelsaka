import { Link } from 'react-router-dom';
import { Logo } from '../components/ui';
import { PRICING_TIERS, formatZAR } from '../lib/pricing';
import { Users, Target, Wallet, AlertTriangle, CalendarHeart, FileText, Sparkles, Check } from 'lucide-react';

const FEATURES = [
  { icon: Users, title: 'Members & roles', desc: 'Profiles, society roles, beneficiaries — with member vs admin access control.' },
  { icon: Target, title: 'Goals', desc: 'Weekly, monthly or yearly contributions with increments and due dates.' },
  { icon: Wallet, title: 'Contributions', desc: 'Track payments, advances and arrears. Upload proof of payment or use Ozow EFT.' },
  { icon: AlertTriangle, title: 'Penalties', desc: 'Late fees applied automatically from the rules you set per goal.' },
  { icon: CalendarHeart, title: 'Events', desc: 'Weddings, funerals, payouts — plan ahead and capture lessons learned.' },
  { icon: FileText, title: 'Meetings', desc: 'Agenda, attendance and minutes, with AI summaries.' },
];

export default function Landing() {
  return (
    <div className="min-h-screen bg-white dark:bg-gray-900">
      <nav className="max-w-6xl mx-auto flex items-center justify-between px-6 py-5">
        <Logo className="text-xl" />
        <div className="flex items-center gap-3">
          <Link to="/login" className="btn btn-md btn-ghost">Sign in</Link>
          <Link to="/signup" className="btn btn-md btn-primary">Get started</Link>
        </div>
      </nav>

      {/* Hero */}
      <header className="max-w-4xl mx-auto text-center px-6 pt-16 pb-12">
        <span className="badge badge-brand mb-4">Stokvel management, simplified</span>
        <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-gray-900 dark:text-white leading-tight">
          Power to your stokvel to <span className="text-brand-600">manage itself</span>
        </h1>
        <p className="mt-5 text-lg text-gray-500 dark:text-gray-400 max-w-2xl mx-auto">
          One place for members, goals, contributions, penalties and events — with role-based access
          and an AI that forecasts your club's growth against actuals.
        </p>
        <div className="mt-8 flex items-center justify-center gap-3">
          <Link to="/signup" className="btn btn-lg btn-primary">Start free</Link>
          <Link to="/login" className="btn btn-lg btn-secondary">Sign in</Link>
        </div>
        <p className="mt-3 text-xs text-gray-400">Free for up to 19 members. No card required.</p>
      </header>

      {/* Features */}
      <section className="max-w-6xl mx-auto px-6 py-12 grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {FEATURES.map((f) => (
          <div key={f.title} className="card p-6">
            <div className="w-10 h-10 rounded-xl bg-brand-50 dark:bg-brand-900/30 flex items-center justify-center text-brand-600 mb-3">
              <f.icon className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-gray-900 dark:text-white">{f.title}</h3>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">{f.desc}</p>
          </div>
        ))}
      </section>

      {/* Pricing */}
      <section className="max-w-5xl mx-auto px-6 py-12">
        <div className="text-center mb-8">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Simple pricing by size</h2>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Per club, per month. Payment processing not included.</p>
        </div>
        <div className="grid sm:grid-cols-3 gap-4">
          {PRICING_TIERS.map((t) => (
            <div key={t.id} className={`card p-6 ${t.id === 'standard' ? 'ring-2 ring-brand-500' : ''}`}>
              <p className="text-xs uppercase tracking-wider text-gray-400">{t.label}</p>
              <p className="text-3xl font-bold text-gray-900 dark:text-white mt-1">
                {t.price === 0 ? 'Free' : formatZAR(t.price)}
                {t.price !== 0 && <span className="text-sm font-normal text-gray-400">/mo</span>}
              </p>
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">{t.blurb}</p>
              <ul className="mt-4 space-y-2 text-sm text-gray-600 dark:text-gray-300">
                <li className="flex gap-2"><Check className="w-4 h-4 text-brand-500" /> All features included</li>
                <li className="flex gap-2"><Check className="w-4 h-4 text-brand-500" /> Proof of payment storage</li>
                <li className="flex gap-2"><Sparkles className="w-4 h-4 text-brand-500" /> AI growth forecast</li>
              </ul>
            </div>
          ))}
        </div>
      </section>

      <footer className="max-w-6xl mx-auto px-6 py-10 border-t border-gray-100 dark:border-gray-800 text-center text-xs text-gray-400">
        © {new Date().getFullYear()} Stokvelsaka · Built on Supabase + React + Vercel
      </footer>
    </div>
  );
}
