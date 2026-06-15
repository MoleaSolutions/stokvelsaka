import { type ReactNode, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { EmptyState, Spinner } from './ui';

export interface Column<T> {
  /** Header label. */
  header: ReactNode;
  /** Cell renderer. */
  cell: (row: T, index: number) => ReactNode;
  /** Tailwind alignment/extra classes for the cell + header. */
  className?: string;
  /** Right-align convenience. */
  align?: 'left' | 'right' | 'center';
}

interface DataTableProps<T> {
  rows: T[];
  columns: Column<T>[];
  rowKey: (row: T) => string;
  loading?: boolean;
  pageSize?: number;
  /** Shown when there are no rows. */
  empty?: ReactNode;
  onRowClick?: (row: T) => void;
}

/**
 * Uniform, paginated table used across the app. Pagination is client-side and
 * only renders its footer when there is more than one page.
 */
export function DataTable<T>({
  rows, columns, rowKey, loading = false, pageSize = 10, empty, onRowClick,
}: DataTableProps<T>) {
  const [page, setPage] = useState(0);

  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
  const safePage = Math.min(page, pageCount - 1);
  const pageRows = useMemo(
    () => rows.slice(safePage * pageSize, safePage * pageSize + pageSize),
    [rows, safePage, pageSize]
  );

  const alignClass = (a?: 'left' | 'right' | 'center') =>
    a === 'right' ? 'text-right' : a === 'center' ? 'text-center' : 'text-left';

  if (loading) return <div className="flex justify-center py-16"><Spinner className="w-7 h-7" /></div>;
  if (rows.length === 0) {
    return empty ? <>{empty}</> : <EmptyState title="Nothing here yet" />;
  }

  const from = safePage * pageSize + 1;
  const to = Math.min(rows.length, from + pageSize - 1);

  return (
    <div className="card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead className="bg-surface-sunken dark:bg-gray-900 border-b border-gray-100 dark:border-gray-700">
            <tr>
              {columns.map((c, i) => (
                <th key={i} className={`table-th ${alignClass(c.align)} ${c.className ?? ''}`}>{c.header}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50 dark:divide-gray-700/50">
            {pageRows.map((row, i) => (
              <tr
                key={rowKey(row)}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={`hover:bg-surface-raised dark:hover:bg-gray-800/50 ${onRowClick ? 'cursor-pointer' : ''}`}
              >
                {columns.map((c, ci) => (
                  <td key={ci} className={`table-td ${alignClass(c.align)} ${c.className ?? ''}`}>
                    {c.cell(row, safePage * pageSize + i)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {pageCount > 1 && (
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-t border-gray-100 dark:border-gray-700 text-xs text-gray-500 dark:text-gray-400">
          <span>Showing {from}–{to} of {rows.length}</span>
          <div className="flex items-center gap-1">
            <button
              className="btn btn-sm btn-ghost disabled:opacity-40"
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              disabled={safePage === 0}
            >
              <ChevronLeft className="w-4 h-4" /> Prev
            </button>
            <span className="px-2 font-medium text-gray-600 dark:text-gray-300">
              {safePage + 1} / {pageCount}
            </span>
            <button
              className="btn btn-sm btn-ghost disabled:opacity-40"
              onClick={() => setPage((p) => Math.min(pageCount - 1, p + 1))}
              disabled={safePage >= pageCount - 1}
            >
              Next <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
