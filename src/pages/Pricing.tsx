import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Logo } from '../components/ui';
import { ThemeButton } from '../components/ThemeToggle';
import Footer from '../components/Footer';
import {
  PRICING_PLANS,
  CURRENCIES,
  estimateInCurrency,
  currencySymbol,
  FX_UPDATED,
} from '../lib/pricing';
import { Check, Sparkles, ArrowRight, Ticket, Coins, ChevronDown } from 'lucide-react';

// Where "Apply for a code" sends people (Arezame contact form).
const APPLY_URL = 'https://www.arezame.com/contact';

export default function Pricing() {
  const [currency, setCurrency] = useState('ZAR');
  const isZAR = currency === 'ZAR';

  function priceParts(priceZAR: number | null) {
    if (priceZAR === 0) return { main: 'Free', suffix: '', tbc: false };
    if (priceZAR === null) return { main: `${currencySymbol(currency)} —`, suffix: '/mo', tbc: true };
    return {
      main: `${isZAR ? '' : '≈ '}${estimateInCurrency(priceZAR, currency)}`,
      suffix: '/mo',
      tbc: false,
    };
  }

  return (
    <div className="min-h-screen bg-white dark:bg-gray-950 flex flex-col">
      <nav className="max-w-6xl w-full mx-auto flex items-center justify-between px-6 py-5">
        <Link to="/"><Logo className="text-xl" /></Link>
        <div className="flex items-center gap-2">
          <ThemeButton />
          <Link to="/login" className="btn btn-md btn-ghost">Sign in</Link>
          <Link to="/signup" className="btn btn-md btn-primary">Register Yours</Link>
        </div>
      </nav>

      {/* Hero — left aligned, inspired by the 21st.dev pricing layout */}
      <header className="max-w-6xl w-full mx-auto px-6 pt-12 pb-8">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gray-400 mb-4 animate-slide-left">
          Pricing
        </p>
        <h1 className="text-4xl sm:text-6xl font-bold tracking-tight text-gray-900 dark:text-white max-w-3xl animate-slide-left">
          A plan that grows <span className="underline-draw text-brand-600">with your stokvel</span>
        </h1>
        <p className="mt-5 text-lg text-gray-500 dark:text-gray-400 max-w-2xl animate-slide-left">
          Priced by club size, billed per month. Every plan includes all features — you only move up a
          tier as your membership grows. Payment processing is not included.
        </p>

        {/* Currency picker + estimate note */}
        <div className="mt-7 flex flex-col sm:flex-row sm:items-center gap-3 animate-slide-left">
          <div className="inline-flex items-center gap-2">
            <span className="text-xs font-medium text-gray-500 dark:text-gray-400">Show prices in</span>
            <label className="relative inline-flex items-center">
              <span className="pointer-events-none absolute left-3 text-brand-600">
                <Coins className="w-4 h-4" />
              </span>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                aria-label="Show prices in currency"
                className="appearance-none rounded-xl border border-gray-200 dark:border-gray-700 bg-neutral-50 dark:bg-gray-900 pl-9 pr-9 h-11 text-sm font-medium text-gray-800 dark:text-gray-100 shadow-sm focus:outline-none focus:ring-2 focus:ring-brand-400 cursor-pointer"
              >
                {CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>{c.code} — {c.name}</option>
                ))}
              </select>
              <span className="pointer-events-none absolute right-3 text-gray-400">
                <ChevronDown className="w-4 h-4" />
              </span>
            </label>
          </div>
          <p className="text-2xs text-gray-400 sm:border-l sm:border-gray-200 sm:dark:border-gray-700 sm:pl-3">
            {isZAR
              ? 'All plans are billed in South African Rand (ZAR).'
              : `Estimate only — billed in ZAR. Rates approx. ${FX_UPDATED}.`}
          </p>
        </div>
      </header>

      {/* Plan cards */}
      <section className="max-w-6xl w-full mx-auto px-6 pb-14">
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
          {PRICING_PLANS.map((plan, i) => {
            const p = priceParts(plan.priceZAR);
            return (
              <div
                key={plan.id}
                className={`card p-5 flex flex-col animate-slide-left ${plan.popular ? 'ring-2 ring-brand-500' : ''}`}
                style={{ animationDelay: `${i * 80}ms` }}
              >
                {plan.popular && (
                  <span className="badge badge-brand self-start mb-2">
                    <Sparkles className="w-3 h-3" /> Most popular
                  </span>
                )}
                <p className="text-2xs uppercase tracking-wider text-gray-400">{plan.band}</p>
                <h3 className="text-xl font-bold text-gray-900 dark:text-white mt-0.5">{plan.name}</h3>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 min-h-[2.5rem]">{plan.blurb}</p>

                <div className="mt-3 flex items-baseline gap-1">
                  <span className="text-3xl font-bold text-gray-900 dark:text-white">{p.main}</span>
                  {p.suffix && <span className="text-sm text-gray-400">{p.suffix}</span>}
                </div>
                {p.tbc && <p className="text-2xs text-gray-400 mt-0.5">Price to be confirmed</p>}

                {plan.promo && (
                  <div className="mt-3 rounded-lg border border-brand-200 dark:border-brand-800 bg-brand-50/70 dark:bg-brand-900/20 px-3 py-2">
                    <p className="flex items-start gap-1.5 text-2xs font-medium text-brand-700 dark:text-brand-300">
                      <Ticket className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      {plan.promo.label}
                    </p>
                    <a
                      href={APPLY_URL}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="mt-1 inline-flex items-center gap-1 text-2xs font-semibold text-brand-700 dark:text-brand-300 hover:underline"
                    >
                      Apply for a code <ArrowRight className="w-3 h-3" />
                    </a>
                  </div>
                )}

                <Link
                  to="/signup"
                  className={`btn btn-md w-full mt-4 ${plan.popular ? 'btn-primary' : 'btn-secondary'}`}
                >
                  Register Yours <ArrowRight className="w-4 h-4" />
                </Link>

                <ul className="mt-4 space-y-2 text-xs text-gray-600 dark:text-gray-300 flex-1">
                  {plan.features.map((f, fi) => (
                    <li key={fi} className="flex gap-2">
                      <Check className="w-4 h-4 text-brand-500 shrink-0" /> {f}
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>

        <p className="text-center text-xs text-gray-400 mt-8 max-w-3xl mx-auto">
          Pricing scales automatically with your active membership — no manual upgrades needed.
          Prices shown in other currencies are estimates for guidance only; all plans are billed in
          South African Rand (ZAR).
        </p>
      </section>

      <Footer />
    </div>
  );
}
