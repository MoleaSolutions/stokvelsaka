import { Link } from 'react-router-dom';
import { Github, Server, Cloud, LifeBuoy, Check, Clock, ArrowRight, Info } from 'lucide-react';
import PublicNav from '../components/PublicNav';
import Footer from '../components/Footer';
import {
  GITHUB_URL, GITHUB_ISSUES_URL, GITHUB_NEW_ISSUE_URL, GITHUB_DEPLOY_DOCS_URL,
  GITHUB_CONTRIBUTING_URL, GITHUB_ROADMAP_URL, CONTACT_URL,
} from '../lib/project';

const THIRD_PARTY_COSTS = [
  { item: 'Hosting', note: 'Where the website runs (currently Vercel).' },
  { item: 'Database and storage', note: 'Where club records and proof-of-payment files are kept (currently Supabase).' },
  { item: 'Email and SMS', note: 'Reminders and invitations sent to members (currently Loops for email).' },
  { item: 'Payment processing', note: 'Bank or payment-provider fees. Online payments are not built yet. Members upload proof of payment today.' },
  { item: 'Your own domain name', note: 'Optional, if you want your own web address.' },
];

const FUTURE = [
  'Cloudflare as a possible hosting and edge option',
  'Relying less on Supabase and Vercel over time',
  'Offline-first use, for places with poor connectivity',
  'A desktop app (Electron) for stokvels that need to run locally or offline',
  'Lower running costs for small stokvels',
];

export default function OpenSource() {
  return (
    <div className="min-h-screen bg-white dark:bg-gray-950 flex flex-col">
      <PublicNav wide />

      <header className="max-w-6xl w-full mx-auto px-6 pt-10 pb-8">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gray-400 mb-4">Open source · Access &amp; deployment</p>
        <h1 className="text-4xl sm:text-6xl font-bold tracking-tight text-gray-900 dark:text-white max-w-3xl">
          Free software. <span className="underline-draw text-brand-600">Your stokvel, your data.</span>
        </h1>
        <p className="mt-5 text-lg text-gray-500 dark:text-gray-400 max-w-2xl">
          Stokvelsaka has no subscription and no pricing tiers. Every feature is available to every stokvel.
          This page explains the ways you can use it, and what you may still have to pay for to keep it running.
        </p>
        <div className="mt-7 flex flex-col sm:flex-row gap-3">
          <a href={GITHUB_URL} target="_blank" rel="noreferrer noopener" className="btn btn-lg btn-primary">
            <Github className="w-4 h-4" /> Explore the code
          </a>
          <a href={GITHUB_DEPLOY_DOCS_URL} target="_blank" rel="noreferrer noopener" className="btn btn-lg btn-secondary">
            Deployment guide
          </a>
        </div>
      </header>

      {/* Three ways to use it */}
      <section id="deploy" className="max-w-6xl w-full mx-auto px-6 pb-12">
        <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Three ways to use Stokvelsaka</h2>
        <div className="mt-6 grid lg:grid-cols-3 gap-4">
          {/* Self-hosted */}
          <div className="card p-6 flex flex-col ring-2 ring-brand-500">
            <span className="badge badge-brand self-start mb-3">Available now</span>
            <Server className="w-6 h-6 text-brand-600" />
            <h3 className="mt-3 text-xl font-bold text-gray-900 dark:text-white">Self-hosted</h3>
            <p className="text-2xl font-bold text-gray-900 dark:text-white mt-1">Free</p>
            <ul className="mt-4 space-y-2 text-sm text-gray-600 dark:text-gray-300 flex-1">
              {[
                'Get the source code from GitHub',
                'Deploy your own instance',
                'You manage your own infrastructure and data',
                'No Stokvelsaka software subscription',
              ].map((t) => (
                <li key={t} className="flex gap-2"><Check className="w-4 h-4 text-brand-500 shrink-0 mt-0.5" /> {t}</li>
              ))}
            </ul>
            <p className="mt-4 text-xs text-gray-500 dark:text-gray-400">
              Setting it up takes some technical skill today. Ask a developer in your stokvel or community to help.
            </p>
            <a href={GITHUB_DEPLOY_DOCS_URL} target="_blank" rel="noreferrer noopener" className="btn btn-md btn-primary w-full mt-4">
              Read the deployment guide <ArrowRight className="w-4 h-4" />
            </a>
          </div>

          {/* Managed hosting */}
          <div className="card p-6 flex flex-col">
            <span className="badge badge-gray self-start mb-3"><Clock className="w-3 h-3" /> Future · Not available yet</span>
            <Cloud className="w-6 h-6 text-gray-400" />
            <h3 className="mt-3 text-xl font-bold text-gray-900 dark:text-white">Managed hosting</h3>
            <p className="text-sm font-medium text-gray-500 dark:text-gray-400 mt-1">Not offered at the moment</p>
            <ul className="mt-4 space-y-2 text-sm text-gray-600 dark:text-gray-300 flex-1">
              {[
                'An optional service for stokvels that do not want to run their own servers',
                'If it is introduced, prices would reflect the real cost of hosting and running it',
                'No plans, prices or sign-up exist yet',
              ].map((t) => (
                <li key={t} className="flex gap-2"><Clock className="w-4 h-4 text-gray-400 shrink-0 mt-0.5" /> {t}</li>
              ))}
            </ul>
            <a href={GITHUB_ISSUES_URL} target="_blank" rel="noreferrer noopener" className="btn btn-md btn-secondary w-full mt-4">
              Tell us if you would use this
            </a>
          </div>

          {/* Professional support */}
          <div className="card p-6 flex flex-col">
            <span className="badge badge-gray self-start mb-3">Optional · By arrangement</span>
            <LifeBuoy className="w-6 h-6 text-brand-600" />
            <h3 className="mt-3 text-xl font-bold text-gray-900 dark:text-white">Professional support</h3>
            <p className="text-sm font-medium text-gray-500 dark:text-gray-400 mt-1">No standard packages or prices</p>
            <ul className="mt-4 space-y-2 text-sm text-gray-600 dark:text-gray-300 flex-1">
              {[
                'Installation and configuration',
                'Maintenance and technical support',
                'Customisation and integrations',
              ].map((t) => (
                <li key={t} className="flex gap-2"><Check className="w-4 h-4 text-brand-500 shrink-0 mt-0.5" /> {t}</li>
              ))}
            </ul>
            <p className="mt-4 text-xs text-gray-500 dark:text-gray-400">
              Help from a developer is never required. The software and the community guides are free.
            </p>
            <a href={CONTACT_URL} target="_blank" rel="noreferrer noopener" className="btn btn-md btn-secondary w-full mt-4">
              Get in touch
            </a>
          </div>
        </div>
      </section>

      {/* Free software vs third-party costs */}
      <section className="bg-gray-50 dark:bg-gray-900/40 border-y border-gray-100 dark:border-gray-800">
        <div className="max-w-6xl mx-auto px-6 py-12">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white">What is free, and what is not</h2>
          <div className="mt-6 grid md:grid-cols-2 gap-4">
            <div className="card p-6">
              <h3 className="font-bold text-gray-900 dark:text-white flex items-center gap-2"><Check className="w-4 h-4 text-brand-500" /> Free</h3>
              <p className="mt-2 text-sm text-gray-600 dark:text-gray-300">
                The Stokvelsaka software itself: reading it, running it, changing it and sharing it. There is no licence fee
                and no per-member or per-club charge.
              </p>
            </div>
            <div className="card p-6">
              <h3 className="font-bold text-gray-900 dark:text-white flex items-center gap-2"><Info className="w-4 h-4 text-amber-500" /> Paid to other companies</h3>
              <p className="mt-2 text-sm text-gray-600 dark:text-gray-300">
                Running software costs money. If you deploy it yourself, these costs go to the providers you choose, not to Stokvelsaka.
                Many providers have free starter allowances, but their terms can change.
              </p>
              <ul className="mt-3 space-y-2 text-sm text-gray-600 dark:text-gray-300">
                {THIRD_PARTY_COSTS.map((c) => (
                  <li key={c.item}><strong className="text-gray-900 dark:text-gray-100">{c.item}.</strong> {c.note}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Community */}
      <section className="max-w-6xl w-full mx-auto px-6 py-12">
        <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Join the community</h2>
        <p className="mt-2 text-gray-500 dark:text-gray-400 max-w-2xl">
          Stokvelsaka improves when the people who use it help shape it.
        </p>
        <div className="mt-6 grid sm:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
          {[
            { t: 'Contribute', d: 'Fix bugs, improve wording, add features or translations.', l: 'Contributing guide', h: GITHUB_CONTRIBUTING_URL },
            { t: 'Report an issue', d: 'Found something broken or confusing? Tell us.', l: 'Open an issue', h: GITHUB_NEW_ISSUE_URL },
            { t: 'Request a feature', d: 'Describe what your stokvel needs and why.', l: 'Suggest an idea', h: GITHUB_NEW_ISSUE_URL },
            { t: 'Install and deploy', d: 'Step-by-step setup notes for the current stack.', l: 'Deployment guide', h: GITHUB_DEPLOY_DOCS_URL },
          ].map((x) => (
            <div key={x.t} className="card p-5 flex flex-col">
              <h3 className="font-bold text-gray-900 dark:text-white">{x.t}</h3>
              <p className="mt-1 mb-4 text-gray-500 dark:text-gray-400">{x.d}</p>
              <a href={x.h} target="_blank" rel="noreferrer noopener" className="btn btn-md btn-secondary w-full mt-auto">{x.l}</a>
            </div>
          ))}
        </div>
      </section>

      {/* Future direction */}
      <section className="max-w-6xl w-full mx-auto px-6 pb-16">
        <div className="card p-6">
          <span className="badge badge-gray mb-3"><Clock className="w-3 h-3" /> Ideas for the future, none of this is built yet</span>
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">Where we would like to go</h2>
          <p className="mt-2 text-sm text-gray-600 dark:text-gray-300 max-w-3xl">
            Stokvelsaka currently runs on Supabase and Vercel, and that will not change until anything new has been properly tested.
            These are goals we want to explore with the community:
          </p>
          <ul className="mt-3 space-y-1.5 text-sm text-gray-600 dark:text-gray-300">
            {FUTURE.map((f) => <li key={f} className="flex gap-2"><Clock className="w-4 h-4 text-gray-400 shrink-0 mt-0.5" /> {f}</li>)}
          </ul>
          <a href={GITHUB_ROADMAP_URL} target="_blank" rel="noreferrer noopener" className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-brand-600 hover:underline">
            Read the full direction document <ArrowRight className="w-3.5 h-3.5" />
          </a>
        </div>
        <p className="mt-6 text-xs text-gray-400">
          Already have an account? <Link to="/login" className="text-brand-600 hover:underline">Sign in</Link>.
        </p>
      </section>

      <Footer />
    </div>
  );
}
