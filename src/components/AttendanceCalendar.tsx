import { useMemo } from 'react';

export type AttendanceState = 'present' | 'apology' | 'absent';

export interface AttendanceDay {
  date: string;            // YYYY-MM-DD
  state: AttendanceState;
  title: string;           // meeting title (tooltip)
}

const COLORS: Record<AttendanceState, string> = {
  present: '#0d9488',  // brand-600
  apology: '#f59e0b',  // amber-500
  absent: '#ef4444',   // red-500
};
const STATE_LABEL: Record<AttendanceState, string> = {
  present: 'Present', apology: 'Apology', absent: 'Absent',
};
const PRIORITY: Record<AttendanceState, number> = { present: 3, apology: 2, absent: 1 };
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKS = 53;

const dayOfYear = (d: Date) => {
  const start = new Date(d.getFullYear(), 0, 1);
  return Math.floor((d.getTime() - start.getTime()) / 86400000);
};

interface WeekCell { state?: AttendanceState; title?: string; date?: string; }

/** Attendance heatmap with one row per year and one cell per ISO-ish week. */
export function AttendanceCalendar({ days, showLegend = true }: { days: AttendanceDay[]; showLegend?: boolean }) {
  const { years, grid } = useMemo(() => {
    const byYear = new Map<number, WeekCell[]>();
    const currentYear = new Date().getFullYear();
    for (const d of days) {
      const dt = new Date(d.date + 'T00:00:00');
      const y = dt.getFullYear();
      const wk = Math.min(WEEKS - 1, Math.floor(dayOfYear(dt) / 7));
      if (!byYear.has(y)) byYear.set(y, Array.from({ length: WEEKS }, () => ({} as WeekCell)));
      const cells = byYear.get(y)!;
      const existing = cells[wk];
      // keep the highest-priority status if several meetings fall in one week
      if (!existing.state || PRIORITY[d.state] > PRIORITY[existing.state]) {
        cells[wk] = { state: d.state, title: d.title, date: d.date };
      }
    }
    if (!byYear.has(currentYear)) byYear.set(currentYear, Array.from({ length: WEEKS }, () => ({} as WeekCell)));
    const ys = [...byYear.keys()].sort((a, b) => b - a); // newest first
    return { years: ys, grid: byYear };
  }, [days]);

  // month labels: which week index starts each month (reference: a non-leap layout)
  const monthLabels = useMemo(() => {
    const labels: { week: number; name: string }[] = [];
    for (let m = 0; m < 12; m++) {
      const doy = dayOfYear(new Date(2025, m, 1));
      labels.push({ week: Math.floor(doy / 7), name: MONTHS[m] });
    }
    return labels;
  }, []);

  const counts = days.reduce((acc, d) => { acc[d.state]++; return acc; }, { present: 0, apology: 0, absent: 0 } as Record<AttendanceState, number>);
  const cellW = 12; // px including gap

  return (
    <div>
      <div className="overflow-x-auto pb-1">
        <div className="inline-block">
          {/* month axis */}
          <div className="flex mb-1" style={{ paddingLeft: 34 }}>
            <div className="relative" style={{ width: WEEKS * cellW, height: 14 }}>
              {monthLabels.map((m) => (
                <span key={m.name} className="absolute text-2xs text-gray-400" style={{ left: m.week * cellW }}>{m.name}</span>
              ))}
            </div>
          </div>
          {/* year rows */}
          <div className="space-y-[3px]">
            {years.map((y) => (
              <div key={y} className="flex items-center gap-[3px]">
                <span className="text-2xs text-gray-400 w-[31px] shrink-0 text-right pr-1">{y}</span>
                {grid.get(y)!.map((cell, wi) => (
                  <div
                    key={wi}
                    title={cell.state ? `${STATE_LABEL[cell.state]} · ${cell.title} · ${cell.date}` : ''}
                    className="w-[9px] h-[9px] rounded-[2px]"
                    style={{ background: cell.state ? COLORS[cell.state] : undefined }}
                    data-empty={!cell.state}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>

      {showLegend && (
        <div className="flex flex-wrap items-center gap-4 mt-3 text-xs text-gray-500">
          {(['present', 'apology', 'absent'] as AttendanceState[]).map((s) => (
            <span key={s} className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-[3px]" style={{ background: COLORS[s] }} />
              {STATE_LABEL[s]} ({counts[s]})
            </span>
          ))}
        </div>
      )}

      <style>{`[data-empty="true"]{background:#e2e8f0}.dark [data-empty="true"]{background:#1e293b}`}</style>
    </div>
  );
}

/** Standalone legend so callers can place it wherever it looks best. */
export function AttendanceLegend({ counts }: { counts?: Partial<Record<AttendanceState, number>> }) {
  return (
    <div className="flex flex-wrap items-center gap-3 text-2xs text-gray-500">
      {(['present', 'apology', 'absent'] as AttendanceState[]).map((s) => (
        <span key={s} className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-[3px]" style={{ background: COLORS[s] }} />
          {STATE_LABEL[s]}{counts && counts[s] != null ? ` (${counts[s]})` : ''}
        </span>
      ))}
    </div>
  );
}
