import type { ComponentType } from 'react';
import { Link } from 'react-router-dom';
import { Globe } from 'lucide-react';
import { FacebookIcon, InstagramIcon, LinkedInIcon, XIcon } from './icons/social-icons';

type IconType = ComponentType<{ className?: string }>;

/**
 * Footer socials. Instagram is the live Stokvelsaka handle. The Facebook /
 * LinkedIn / X URLs are placeholders — swap in the real Stokvelsaka handles when
 * they exist. Globe (Contact) points at the site.
 */
const SOCIALS: { name: string; href: string; Icon: IconType }[] = [
  { name: 'Facebook', href: 'https://www.facebook.com/share/1B9xAeP7Wp/?mibextid=wwXIfr', Icon: FacebookIcon },
  { name: 'Instagram', href: 'https://www.instagram.com/stokvelsaka/', Icon: InstagramIcon },
  { name: 'LinkedIn', href: 'https://www.linkedin.com/company/arezame/about/?viewAsMember=true', Icon: LinkedInIcon },
  { name: 'X', href: 'https://x.com/arezameng', Icon: XIcon },
  { name: 'Contact', href: 'https://www.arezame.com/contact', Icon: Globe },
];

export default function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-slate-200/70 px-5 py-10 dark:border-brand-900/70">
      <div className="mx-auto flex max-w-6xl flex-col items-center gap-5">
        {/* Socials + contact */}
        <div className="flex items-center gap-3">
          {SOCIALS.map(({ name, href, Icon }) => (
            <a
              key={name}
              href={href}
              target="_blank"
              rel="noreferrer noopener"
              aria-label={name}
              title={name}
              className="grid h-9 w-9 place-items-center rounded-xl border border-slate-200/80 bg-white/70 text-slate-600 shadow-soft transition-all hover:text-brand-600 hover:border-brand-300 active:scale-[0.98] dark:border-brand-800/80 dark:bg-brand-900/60 dark:text-slate-300 dark:hover:text-brand-200"
            >
              <Icon className="h-4 w-4" />
            </a>
          ))}
        </div>

        {/* Keep the pricing link in the footer 
        <div className="flex items-center gap-2 text-xs">
          <Link to="/pricing" className="text-slate-500 hover:text-brand-600 dark:text-slate-400">Pricing</Link>
        </div>*/}

        <p className="font-mono text-xs text-slate-500 dark:text-slate-400">
          © {year} Product of Arezame.
        </p>
      </div>
    </footer>
  );
}
