import { Sun, Moon, Monitor } from 'lucide-react';
import { useTheme, type ThemeMode } from '../context/ThemeContext';

const OPTIONS: { mode: ThemeMode; icon: any; label: string }[] = [
  { mode: 'light', icon: Sun, label: 'Light' },
  { mode: 'dark', icon: Moon, label: 'Dark' },
  { mode: 'system', icon: Monitor, label: 'System' },
];

/** Segmented light / dark / system control. */
export function ThemeToggle({ className = '' }: { className?: string }) {
  const { mode, setMode } = useTheme();
  return (
    <div className={`inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-gray-100 dark:bg-gray-800 ${className}`}>
      {OPTIONS.map((o) => {
        const active = mode === o.mode;
        return (
          <button
            key={o.mode}
            type="button"
            onClick={() => setMode(o.mode)}
            aria-label={o.label}
            title={o.label}
            className={`flex items-center justify-center w-7 h-7 rounded-md transition-colors ${
              active
                ? 'bg-white dark:bg-gray-700 text-brand-600 dark:text-brand-300 shadow-xs'
                : 'text-gray-400 hover:text-gray-600 dark:hover:text-gray-200'
            }`}
          >
            <o.icon className="w-4 h-4" />
          </button>
        );
      })}
    </div>
  );
}

/** Single-button icon toggle for compact spots (landing/login nav). */
export function ThemeButton({ className = '' }: { className?: string }) {
  const { resolved, toggle } = useTheme();
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label="Toggle theme"
      title="Toggle theme"
      className={`inline-flex items-center justify-center w-9 h-9 rounded-lg text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-gray-100 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors ${className}`}
    >
      {resolved === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
    </button>
  );
}
