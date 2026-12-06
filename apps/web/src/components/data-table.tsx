import type { Key, ReactNode } from "react";
import styles from "./table.module.css";

export type TableColumn<Row> = {
  id: string;
  header: ReactNode;
  cell: (row: Row) => ReactNode;
  align?: "start" | "end";
  sortControl?: ReactNode;
};

type DataTableProps<Row> = {
  caption: string;
  rows: readonly Row[];
  getRowId: (row: Row) => Key;
  columns: readonly [TableColumn<Row>, ...TableColumn<Row>[]];
  sort?: { columnId: string; direction: "ascending" | "descending" };
  busy?: boolean;
  loading?: ReactNode;
  empty?: ReactNode;
};

export function DataTable<Row>({
  caption,
  rows,
  getRowId,
  columns,
  sort,
  busy = false,
  loading = "Loading…",
  empty = "No results",
}: DataTableProps<Row>) {
  return (
    <div className={styles.scroll} role="region" aria-label={caption} tabIndex={0}>
      <table className={styles.table} aria-busy={busy || undefined}>
        <caption className={styles.caption}>{caption}</caption>
        <thead>
          <tr>
            {columns.map((column) => (
              <th
                key={column.id}
                scope="col"
                data-align={column.align}
                aria-sort={sort?.columnId === column.id ? sort.direction : undefined}
              >
                {column.sortControl ?? column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={getRowId(row)}>
              {columns.map((column) => (
                <td key={column.id} data-align={column.align}>
                  {column.cell(row)}
                </td>
              ))}
            </tr>
          ))}
          {rows.length === 0 && (
            <tr>
              <td colSpan={columns.length} className={styles.message}>
                {busy ? loading : empty}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
