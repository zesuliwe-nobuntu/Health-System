import type { ReactNode } from 'react';

// A column can show a row field directly or format it with a render function.
export type DataTableColumn<TRow> = {
  key: keyof TRow;
  header: string;
  render?: (_row: TRow) => ReactNode;
};

type DataTableProps<TRow> = {
  columns: DataTableColumn<TRow>[];
  rows: TRow[];
  getRowKey: (_row: TRow) => string;
  emptyMessage?: string;
};

// TRow keeps the table and every column tied to the actual row data type.
export function DataTable<TRow>({
  columns,
  rows,
  getRowKey,
  emptyMessage = 'No records to show.',
}: DataTableProps<TRow>) {
  return (
    <div className="overflow-x-auto rounded-xl border border-care-border bg-care-surface">
      <table className="w-full min-w-[36rem] border-collapse text-left text-sm">
        <thead className="bg-care-canvas text-xs uppercase tracking-wide text-care-muted">
          <tr>
            {columns.map((column) => (
              <th key={String(column.key)} scope="col" className="px-4 py-3 font-semibold">
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-care-border">
          {rows.length > 0 ? rows.map((row) => (
            <tr key={getRowKey(row)} className="text-care-ink">
              {columns.map((column) => (
                <td key={String(column.key)} className="px-4 py-3">
                  {column.render ? column.render(row) : String(row[column.key] ?? '—')}
                </td>
              ))}
            </tr>
          )) : (
            <tr>
              <td colSpan={columns.length} className="px-4 py-8 text-center text-care-muted">
                {emptyMessage}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
