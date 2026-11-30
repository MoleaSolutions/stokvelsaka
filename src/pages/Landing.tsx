import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Github } from 'lucide-react';
import PublicNav from '../components/PublicNav';
import Footer from '../components/Footer';
import { GITHUB_URL, GITHUB_NEW_ISSUE_URL, GITHUB_CONTRIBUTING_URL } from '../lib/project';

const ROTATING = ['transparent', 'accountable', 'organised', 'data driven', 'community owned', 'sustainable'];

/** Cycles through words with a redrawn underline on each change. */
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
      <PublicNav />

      {/* Hero — minimalist */}
      <header className="flex-1 flex items-center">
        <div className="max-w-3xl mx-auto text-center px-6 py-20">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gray-400 mb-6">
            Free and open-source · For South African stokvels
          </p>
          <h1 className="text-4xl sm:text-6xl font-bold tracking-tight text-gray-900 dark:text-white leading-[1.08]">
            Run your stokvel like it{' '}
            <span className="underline-draw text-brand-600">runs itself</span>
          </h1>

          <div className="mt-9 flex flex-col sm:flex-row items-center justify-center gap-3">
            <a href={GITHUB_URL} target="_blank" rel="noreferrer noopener" className="btn btn-lg btn-primary group w-full sm:w-auto">
              <Github className="w-4 h-4" /> View on GitHub
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
            </a>
            <Link to="/signup" className="btn btn-lg btn-secondary w-full sm:w-auto">Register your stokvel</Link>
          </div>

          <p className="mt-6 text-lg sm:text-xl text-gray-500 dark:text-gray-400 max-w-xl mx-auto">
            Keep it <RotatingText words={ROTATING} />.
          </p>

          {/* Our story — short */}
          <p id="our-story" className="mt-14 text-sm sm:text-base text-gray-500 dark:text-gray-400 max-w-xl mx-auto leading-relaxed">
            <span className="font-semibold text-gray-700 dark:text-gray-200">Our story: </span>
            Stokvelsaka began with a group of friends saving together to support one another through weddings
            and other life ceremonies. We built it so everyone can see where the money goes, and we share it
            freely so any stokvel can use it.
          </p>

          {/* Take part — one sentence */}
          <p className="mt-5 text-sm text-gray-500 dark:text-gray-400">
            <a href={GITHUB_URL} target="_blank" rel="noreferrer noopener" className="font-semibold text-brand-600 hover:underline">Explore the code</a>,{' '}
            <Link to="/open-source" className="font-semibold text-brand-600 hover:underline">deploy your own instance</Link>,{' '}
            <a href={GITHUB_CONTRIBUTING_URL} target="_blank" rel="noreferrer noopener" className="font-semibold text-brand-600 hover:underline">contribute</a>{' '}
            or <a href={GITHUB_NEW_ISSUE_URL} target="_blank" rel="noreferrer noopener" className="font-semibold text-brand-600 hover:underline">get involved</a>.
          </p>
        </div>
      </header>

      <Footer />
    </div>
  );
}
