"use client";
import { useState } from "react";
import { Text, usePreferences } from "./PreferencesProvider";
import { resolveDateRange } from "@/lib/date-range";

const style = "mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 focus:border-teal-500";
export function useDateRange(now: string, initial = "24") {
  const today = new Date(Date.parse(now) + 7 * 3600000).toISOString().slice(0, 10);
  const [selection, setSelection] = useState({ period: initial, start: today, end: today });
  return { ...resolveDateRange(now, selection), selection, setSelection,
    key: `${selection.period}:${selection.start}:${selection.end}` };
}
export default function DateRangeFilter({ range, label = "Periode" }: {
  range: ReturnType<typeof useDateRange>; label?: string;
}) {
  const { t } = usePreferences();
  return <div className="min-w-0 space-y-2">
    <div className="flex flex-wrap items-end gap-3">
      <label className="min-w-40 flex-1 text-xs font-semibold text-slate-500"><Text>{label}</Text>
        <select className={style} aria-label={t(label)} value={range.selection.period}
          onChange={(event) => range.setSelection({ ...range.selection, period: event.target.value })}>
          {[['24', '24 jam'], ['168', '7 hari'], ['720', '30 hari'], ['2160', '90 hari'], ['8760', '1 tahun'], ['all', 'Semua waktu'], ['custom', 'Custom']].map(([value, text]) =>
            <option key={value} value={value}><Text>{text}</Text></option>)}
        </select>
      </label>
      {range.selection.period === "custom" && <>
        <label className="min-w-40 flex-1 text-xs font-semibold text-slate-500"><Text>Dari tanggal</Text>
          <input type="date" className={style} aria-label={t("Dari tanggal")} value={range.selection.start}
            onChange={(event) => range.setSelection({ ...range.selection, start: event.target.value })} />
        </label>
        <label className="min-w-40 flex-1 text-xs font-semibold text-slate-500"><Text>Sampai tanggal</Text>
          <input type="date" className={style} aria-label={t("Sampai tanggal")} value={range.selection.end}
            onChange={(event) => range.setSelection({ ...range.selection, end: event.target.value })} />
        </label>
        <span className="pb-3 text-xs text-slate-500">WIB (UTC+7)</span>
      </>}
    </div>
    {range.error && <p role="alert" className="text-xs text-red-700"><Text>{range.error}</Text></p>}
  </div>;
}
