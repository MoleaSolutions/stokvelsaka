import { Link } from 'react-router-dom';
import { Github } from 'lucide-react';
import { Logo } from './ui';
import { ThemeButton } from './ThemeToggle';
import { GITHUB_URL } from '../lib/project';

/** Top bar for public (signed-out) pages. */
export default function PublicNav({ wide = false }: { wide?: boolean }) {
  return (
    <nav className={`${wide ? 'max-w-6xl' : 'max-w-5xl'} w-full mx-auto flex items-center justify-between gap-2 px-6 py-5`}>
      <Link to="/" aria-label="Stokvelsaka home"><Logo className="text-xl" /></Link>
      <div className="flex items-center gap-1 sm:gap-2">
        <ThemeButton />
        <Link to="/open-source" className="btn btn-md btn-ghost hidden sm:inline-flex">Open source</Link>
        <a href={GITHUB_URL} target="_blank" rel="noreferrer noopener" className="btn btn-md btn-ghost" aria-label="Stokvelsaka on GitHub">
          <Github className="w-4 h-4" /> <span className="hidden sm:inline">GitHub</span>
        </a>
        <Link to="/login" className="btn btn-md btn-primary">Member sign in</Link>
      </div>
    </nav>
  );
}
