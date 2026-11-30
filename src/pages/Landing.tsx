import { Link } from 'react-router-dom';
import { ArrowRight, Github, Eye, Users, PiggyBank, HeartHandshake, Code2, Rocket, GitPullRequest, MessageSquarePlus } from 'lucide-react';
import PublicNav from '../components/PublicNav';
import Footer from '../components/Footer';
import { GITHUB_URL, GITHUB_NEW_ISSUE_URL, GITHUB_CONTRIBUTING_URL } from '../lib/project';

const VALUES = [
  { icon: Eye, title: 'Transparency', text: 'Every member can see what was paid, what is owed and where the money went.' },
  { icon: HeartHandshake, title: 'Accountability', text: 'Clear records, penalties and meeting minutes mean everyone is held to the same rules.' },
  { icon: PiggyBank, title: 'Collective savings', text: 'Goals, contributions and payouts for weddings, funerals and other life ceremonies.' },
  { icon: Users, title: 'Community ownership', text: 'The code is public. Stokvels and developers can use it, check it and improve it.' },
];

const ACTIONS = [
  { icon: Code2, title: 'Explore the code', text: 'Read how it works. Nothing is hidden.', label: 'Open on GitHub', href: GITHUB_URL, external: true },
  { icon: Rocket, title: 'Deploy your own instance', text: 'Run Stokvelsaka yourself and keep control of your data.', label: 'How to deploy', to: '/open-source#deploy' },
  { icon: GitPullRequest, title: 'Contribute', text: 'Fix a bug, improve the wording, build a feature.', label: 'Contributing guide', href: GITHUB_CONTRIBUTING_URL, external: true },
  { icon: MessageSquarePlus, title: 'Get involved', text: 'Tell us what your stokvel needs. Report problems and suggest ideas.', label: 'Open an issue', href: GITHUB_NEW_ISSUE_URL, external: true },
] as const;

export default function Landing() {
  return (
    <div className="min-h-screen bg-white dark:bg-gray-950 flex flex-col">
      <PublicNav />

      {/* Hero */}
      <header>
        <div className="max-w-3xl mx-auto text-center px-6 pt-16 pb-14 sm:pt-20">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gray-400 mb-6">
            Free and open-source · Made for South African stokvels
          </p>
          <h1 className="text-4xl sm:text-6xl font-bold tracking-tight text-gray-900 dark:text-white leading-[1.08]">
            Stokvel software that belongs to{' '}
            <span className="underline-draw text-brand-600">the community</span>
          </h1>
          <p className="mt-6 text-lg sm:text-xl text-gray-500 dark:text-gray-400 max-w-2xl mx-auto">
            Stokvelsaka helps savings clubs keep honest records of members, contributions, penalties and meetings.
            It is free to use, free to deploy and open for anyone to improve.
          </p>

          <div className="mt-9 flex flex-col sm:flex-row items-center justify-center gap-3">
            <a href={GITHUB_URL} target="_blank" rel="noreferrer noopener" className="btn btn-lg btn-primary group w-full sm:w-auto">
              <Github className="w-4 h-4" /> View on GitHub
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
            </a>
            <Link to="/open-source" className="btn btn-lg btn-secondary w-full sm:w-auto">Deploy your own</Link>
          </div>
          <p className="mt-4 text-xs text-gray-400 break-all">
            <a href={GITHUB_URL} target="_blank" rel="noreferrer noopener" className="hover:text-brand-600 underline underline-offset-2">
              github.com/MoleaSolutions/stokvelsaka
            </a>
          </p>
          <p className="mt-6 text-sm text-gray-500 dark:text-gray-400">
            Already part of a stokvel on this site?{' '}
            <Link to="/login" className="font-semibold text-brand-600 hover:underline">Sign in</Link>
            {' '}or{' '}
            <Link to="/signup" className="font-semibold text-brand-600 hover:underline">register your stokvel</Link>.
          </p>
        </div>
      </header>

      {/* Our story */}
      <section id="our-story" className="bg-gray-50 dark:bg-gray-900/40 border-y border-gray-100 dark:border-gray-800">
        <div className="max-w-3xl mx-auto px-6 py-16">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-600 mb-3">Our story</p>
          <h2 className="text-2xl sm:text-4xl font-bold tracking-tight text-gray-900 dark:text-white">
            It started with a group of friends
          </h2>
          <div className="mt-6 space-y-4 text-base sm:text-lg text-gray-600 dark:text-gray-300 leading-relaxed">
            <p>
              Stokvelsaka began with a group of friends who wanted to start a savings club. We wanted to support one
              another financially for weddings and other important moments in life.
            </p>
            <p>
              Managing the money by hand quickly raised the questions every stokvel knows: who has paid, who is behind,
              what do the rules say, and where did the money go? We built Stokvelsaka to answer those questions in the
              open, so trust does not depend on one person’s notebook or memory.
            </p>
            <p>
              We believe this kind of tool should be accessible and affordable for every stokvel. So we are sharing it
              as open-source software, and inviting developers and stokvel members to use it, question it and make it better.
            </p>
          </div>
        </div>
      </section>

      {/* Values */}
      <section className="max-w-5xl w-full mx-auto px-6 py-16">
        <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-gray-900 dark:text-white">What we care about</h2>
        <div className="mt-8 grid sm:grid-cols-2 gap-4">
          {VALUES.map(({ icon: Icon, title, text }) => (
            <div key={title} className="card p-5 flex gap-4">
              <span className="shrink-0 inline-flex items-center justify-center w-10 h-10 rounded-xl bg-brand-50 dark:bg-brand-900/30 text-brand-600">
                <Icon className="w-5 h-5" />
              </span>
              <div>
                <h3 className="font-bold text-gray-900 dark:text-white">{title}</h3>
                <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">{text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Ways to take part */}
      <section className="max-w-5xl w-full mx-auto px-6 pb-16">
        <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-gray-900 dark:text-white">Take part</h2>
        <p className="mt-2 text-gray-500 dark:text-gray-400 max-w-2xl">
          You do not need to be a developer. Stokvel members who tell us what works and what does not are just as valuable.
        </p>
        <div className="mt-8 grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {ACTIONS.map((a) => {
            const Icon = a.icon;
            const cls = 'btn btn-md btn-secondary w-full mt-auto';
            return (
              <div key={a.title} className="card p-5 flex flex-col">
                <Icon className="w-5 h-5 text-brand-600" />
                <h3 className="mt-3 font-bold text-gray-900 dark:text-white">{a.title}</h3>
                <p className="mt-1 mb-4 text-sm text-gray-500 dark:text-gray-400">{a.text}</p>
                {'external' in a
                  ? <a href={a.href} target="_blank" rel="noreferrer noopener" className={cls}>{a.label}</a>
                  : <Link to={a.to} className={cls}>{a.label}</Link>}
              </div>
            );
          })}
        </div>
        <p className="mt-8 text-sm text-gray-500 dark:text-gray-400">
          Stokvelsaka has no software subscription. <Link to="/open-source" className="font-semibold text-brand-600 hover:underline">Read how access and deployment work</Link>.
        </p>
      </section>

      <Footer />
    </div>
  );
}
