import {
  createContext, useContext, useEffect, useState, useCallback, type ReactNode,
} from 'react';

export type ThemeMode = 'light' | 'dark' | 'system';
const STORAGE_KEY = 'stokvelsaka.theme';

interface ThemeState {
  mode: ThemeMode;          // what the user chose
  resolved: 'light' | 'dark'; // what is actually applied
  setMode: (m: ThemeMode) => void;
  toggle: () => void;       // quick light ⇄ dark
}

const ThemeContext = createContext<ThemeState | null>(null);

function systemPrefersDark() {
  return typeof window !== 'undefined'
    && window.matchMedia?.('(prefers-color-scheme: dark)').matches;
}

function resolve(mode: ThemeMode): 'light' | 'dark' {
  if (mode === 'system') return systemPrefersDark() ? 'dark' : 'light';
  return mode;
}

function apply(resolved: 'light' | 'dark') {
  const root = document.documentElement;
  root.classList.toggle('dark', resolved === 'dark');
  root.style.colorScheme = resolved;
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<ThemeMode>(
    () => (localStorage.getItem(STORAGE_KEY) as ThemeMode) || 'light'
  );
  const [resolved, setResolved] = useState<'light' | 'dark'>(() => resolve(mode));

  // Apply whenever the chosen mode changes.
  useEffect(() => {
    const r = resolve(mode);
    setResolved(r);
    apply(r);
    localStorage.setItem(STORAGE_KEY, mode);
  }, [mode]);

  // Track OS changes while in "system" mode.
  useEffect(() => {
    if (mode !== 'system' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => { const r = resolve('system'); setResolved(r); apply(r); };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [mode]);

  const setMode = useCallback((m: ThemeMode) => setModeState(m), []);
  const toggle = useCallback(
    () => setModeState((prev) => (resolve(prev) === 'dark' ? 'light' : 'dark')),
    []
  );

  return (
    <ThemeContext.Provider value={{ mode, resolved, setMode, toggle }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeState {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider');
  return ctx;
}
