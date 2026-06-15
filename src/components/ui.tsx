import { type ReactNode, useEffect } from 'react';
import { X, PiggyBank } from 'lucide-react';

/** Wordmark logo */
export function Logo({ className = '', mark = true }: { className?: string; mark?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-2 font-bold tracking-snug ${className}`}>
      {mark && (
        <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-brand-600 text-white">
          <PiggyBank className="w-4 h-4" />
        </span>
      )}
      <span>
        Stokvel<span className="text-brand-600">saka</span>
      </span>
    </span>
  );
}

export function Spinner({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <div
      className={`${className} rounded-full border-2 border-gray-200 dark:border-gray-700 border-t-brand-500 animate-spin`}
    />
  );
}

export function LoadingScreen({ label = 'Loading your workspace…' }: { label?: string }) {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-surface-raised dark:bg-gray-900">
      <Spinner className="w-9 h-9" />
      <p className="mt-4 text-sm font-semibold text-gray-700 dark:text-gray-200">
        Stokvel<span className="text-brand-600">saka</span>
      </p>
      <p className="mt-1 text-xs text-gray-400">{label}</p>
    </div>
  );
}

export function PageHeader({
  title, subtitle, action,
}: { title: ReactNode; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 mb-6">
      <div>
        <h1 className="text-xl font-bold text-gray-900 dark:text-gray-100">{title}</h1>
        {subtitle && <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function Modal({
  open, onClose, title, children, wide,
}: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    if (open) document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm animate-fade-in" onClick={onClose} />
      <div
        className={`relative card shadow-modal w-full ${wide ? 'max-w-2xl' : 'max-w-md'} p-6 animate-scale-in max-h-[90vh] overflow-y-auto`}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-bold text-gray-900 dark:text-gray-100">{title}</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X className="w-5 h-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function EmptyState({
  icon, title, hint, action,
}: { icon?: ReactNode; title: string; hint?: string; action?: ReactNode }) {
  return (
    <div className="empty-state card">
      {icon && <div className="w-12 h-12 rounded-2xl bg-brand-50 dark:bg-brand-900/30 flex items-center justify-center text-brand-600 mb-3">{icon}</div>}
      <p className="font-semibold text-gray-800 dark:text-gray-100">{title}</p>
      {hint && <p className="text-sm text-gray-500 dark:text-gray-400 mt-1 max-w-sm">{hint}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    paid: 'badge-green', active: 'badge-green', completed: 'badge-green', outstanding: 'badge-amber',
    partial: 'badge-amber', pending: 'badge-gray', planned: 'badge-brand', unplanned: 'badge-amber',
    late: 'badge-red', overdue: 'badge-red', suspended: 'badge-red', cancelled: 'badge-gray',
    waived: 'badge-gray', draft: 'badge-gray', closed: 'badge-gray', invited: 'badge-brand',
  };
  return <span className={`badge ${map[status] ?? 'badge-gray'} capitalize`}>{status}</span>;
}
