"use client";
import { useState, type ReactNode } from "react";
import { Text, usePreferences } from "./PreferencesProvider";
import TablePagination from "./TablePagination";

export default function DataTable<T>({ head, rows, resetKey = "", renderRow }: {
  head: string[]; rows: T[]; resetKey?: string; renderRow?: (row: T, index: number) => ReactNode[];
}) {
  const [paging, setPaging] = useState({ key: resetKey, page: 1 });
  const { t } = usePreferences();
  const size = 8, page = paging.key === resetKey ? paging.page : 1;
  const active = Math.min(page, Math.max(1, Math.ceil(rows.length / size)));
  return <>
    <div className="overflow-x-auto">
      <table data-mobile-cards className="w-full text-left text-sm">
        <thead><tr className="border-b border-slate-200 bg-slate-50">
          {head.map((heading) => <th key={heading} scope="col" className="whitespace-nowrap px-3 py-3 text-xs font-semibold text-slate-500"><Text>{heading}</Text></th>)}
        </tr></thead>
        <tbody>{rows.length ? rows.slice((active - 1) * size, active * size).map((row, i) =>
          <tr key={(active - 1) * size + i} className="border-b border-slate-100 align-top">
            {(renderRow ? renderRow(row, (active - 1) * size + i) : row as ReactNode[]).map((cell, j) => <td key={j} data-label={t(head[j] ?? "")} className="min-w-24 px-3 py-3 text-slate-700"><span aria-hidden="true" className="table-cell-label">{t(head[j] ?? "")}</span><div className="table-cell-value">{cell}</div></td>)}
          </tr>) : <tr><td colSpan={head.length} className="p-6 text-center text-slate-500"><Text>Belum ada data untuk tampilan ini.</Text></td></tr>}</tbody>
      </table>
    </div>
    <TablePagination page={active} pageSize={size} totalItems={rows.length} onPageChange={(next) => setPaging({ key: resetKey, page: next })} />
  </>;
}
