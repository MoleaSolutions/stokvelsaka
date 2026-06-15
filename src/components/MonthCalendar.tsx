import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export interface CalendarItem {
  id: string;
  date: string;       // YYYY-MM-DD
  title: string;
  color?: string;     // dot/chip colour
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Monday-first month grid that plots items on their dates. */
export function MonthCalendar({
  items, onItemClick, onDayClick, initialMonth,
}: {
  items: CalendarItem[];
  onItemClick?: (item: CalendarItem) => void;
  onDayClick?: (date: string) => void;
  initialMonth?: Date;
}) {
  const [cursor, setCursor] = useState(() => {
    const d = initialMonth ?? new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });

  const today = ymd(new Date());
  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const monthName = cursor.toLocaleDateString('en-ZA', { month: 'long', year: 'numeric' });

  // Monday-first offset
  const first = new Date(year, month, 1);
  const startOffset = (first.getDay() + 6) % 7;
  const gridStart = new Date(year, month, 1 - startOffset);

  const byDate = new Map<string, CalendarItem[]>();
  for (const it of items) {
    const arr = byDate.get(it.date) ?? [];
    arr.push(it); byDate.set(it.date, arr);
  }

  const cells = Array.from({ length: 42 }, (_, i) => {
    const d = new Date(gridStart);
    d.setDate(gridStart.getDate() + i);
    return d;
  });

  return (
    <div className="card p-4">
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-bold text-gray-900 dark:text-gray-100">{monthName}</h3>
        <div className="flex items-center gap-1">
          <button className="btn btn-sm btn-ghost" onClick={() => setCursor(new Date(year, month - 1, 1))}><ChevronLeft className="w-4 h-4" /></button>
          <button className="btn btn-sm btn-secondary" onClick={() => setCursor(new Date(new Date().getFullYear(), new Date().getMonth(), 1))}>Today</button>
          <button className="btn btn-sm btn-ghost" onClick={() => setCursor(new Date(year, month + 1, 1))}><ChevronRight className="w-4 h-4" /></button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-px text-center mb-1">
        {WEEKDAYS.map((w) => (
          <div key={w} className="text-2xs font-semibold uppercase tracking-wider text-gray-400 py-1">{w}</div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-px bg-gray-100 dark:bg-gray-800 rounded-lg overflow-hidden">
        {cells.map((d, i) => {
          const key = ymd(d);
          const inMonth = d.getMonth() === month;
          const isToday = key === today;
          const dayItems = byDate.get(key) ?? [];
          return (
            <button
              key={i}
              onClick={() => onDayClick?.(key)}
              className={`min-h-[76px] sm:min-h-[92px] p-1.5 text-left align-top transition-colors ${
                inMonth ? 'bg-white dark:bg-gray-900' : 'bg-gray-50 dark:bg-gray-900/40'
              } hover:bg-surface-raised dark:hover:bg-gray-800/60`}
            >
              <span className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-xs ${
                isToday ? 'bg-brand-600 text-white font-bold' : inMonth ? 'text-gray-700 dark:text-gray-300' : 'text-gray-300 dark:text-gray-600'
              }`}>{d.getDate()}</span>
              <div className="mt-1 space-y-0.5">
                {dayItems.slice(0, 3).map((it) => (
                  <span
                    key={it.id}
                    onClick={(e) => { e.stopPropagation(); onItemClick?.(it); }}
                    className="flex items-center gap-1 text-2xs rounded px-1 py-0.5 truncate bg-brand-50 dark:bg-brand-900/30 text-brand-700 dark:text-brand-300 cursor-pointer"
                    title={it.title}
                  >
                    <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: it.color ?? '#14b8a6' }} />
                    <span className="truncate">{it.title}</span>
                  </span>
                ))}
                {dayItems.length > 3 && <span className="text-2xs text-gray-400 pl-1">+{dayItems.length - 3} more</span>}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
