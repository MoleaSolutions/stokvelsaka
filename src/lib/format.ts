export {
  formatZAR, formatMoney, formatRand, setActiveCurrency, getActiveCurrency, CURRENCIES,
} from './currency';

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-ZA', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-ZA', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export const todayISO = () => new Date().toISOString().slice(0, 10);

export function memberName(m: { first_name: string; last_name?: string | null } | null | undefined): string {
  if (!m) return 'Unknown';
  return [m.first_name, m.last_name].filter(Boolean).join(' ');
}

export const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
