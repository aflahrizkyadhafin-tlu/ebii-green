"use client";
import { useState } from "react";
import DashboardSelect from "./DashboardSelect";
import { Text, usePreferences } from "./PreferencesProvider";
import { resolveDateRange } from "@/lib/date-range";
import type { DateRangeSelection } from "@/lib/date-range";

const style = "dashboard-field mt-1";
export function useDateRange(now: string, initial = "24", includeTime = false) {
  const today = new Date(Date.parse(now) + 7 * 3600000).toISOString().slice(0, 10);
  const [selection, setSelection] = useState<DateRangeSelection>({ period: initial, start: today, end: today,
    ...(includeTime ? { startTime: "00:00", endTime: "23:59" } : {}),
  });
  return { ...resolveDateRange(now, selection), selection, setSelection,
    key: `${selection.period}:${selection.start}:${selection.end}:${selection.startTime ?? ""}:${selection.endTime ?? ""}` };
}
export default function DateRangeFilter({ range, label = "Periode" }: {
  range: ReturnType<typeof useDateRange>; label?: string;
}) {
  const { t } = usePreferences();
  const includeTime = range.selection.startTime !== undefined || range.selection.endTime !== undefined;
  return <div className="min-w-0 space-y-2">
    <div className="flex flex-wrap items-end gap-3">
      <div className="min-w-40 flex-1 text-xs font-semibold text-slate-500">
        <span><Text>{label}</Text></span>
        <DashboardSelect
          className="mt-1"
          ariaLabel={t(label)}
          value={range.selection.period}
          onChange={(period) => range.setSelection({ ...range.selection, period })}
          options={[
            { value: "24", label: t("24 jam") },
            { value: "168", label: t("7 hari") },
            { value: "720", label: t("30 hari") },
            { value: "2160", label: t("90 hari") },
            { value: "8760", label: t("1 tahun") },
            { value: "all", label: t("Semua waktu") },
            { value: "custom", label: t("Custom") },
          ]}
        />
      </div>
      {range.selection.period === "custom" && <>
        <label className="min-w-40 flex-1 text-xs font-semibold text-slate-500"><Text>Dari tanggal</Text>
          <input type="date" className={style} aria-label={t("Dari tanggal")} value={range.selection.start}
            onChange={(event) => range.setSelection({ ...range.selection, start: event.target.value })} />
        </label>
        {includeTime && <label className="min-w-40 flex-1 text-xs font-semibold text-slate-500"><Text>Waktu mulai (WIB)</Text>
          <input type="time" step={60} className={style} aria-label={t("Waktu mulai (WIB)")} value={range.selection.startTime ?? "00:00"}
            onChange={(event) => range.setSelection({ ...range.selection, startTime: event.target.value })} />
        </label>}
        <label className="min-w-40 flex-1 text-xs font-semibold text-slate-500"><Text>Sampai tanggal</Text>
          <input type="date" className={style} aria-label={t("Sampai tanggal")} value={range.selection.end}
            onChange={(event) => range.setSelection({ ...range.selection, end: event.target.value })} />
        </label>
        {includeTime && <label className="min-w-40 flex-1 text-xs font-semibold text-slate-500"><Text>Waktu akhir (WIB)</Text>
          <input type="time" step={60} className={style} aria-label={t("Waktu akhir (WIB)")} value={range.selection.endTime ?? "23:59"}
            onChange={(event) => range.setSelection({ ...range.selection, endTime: event.target.value })} />
        </label>}
        <span className="pb-3 text-xs text-slate-500">WIB (UTC+7)</span>
      </>}
    </div>
    {includeTime && <p className="text-xs text-slate-500"><Text>{range.selection.period === "custom"
      ? "Waktu akhir mencakup seluruh menit yang dipilih. Rentang waktu menggunakan WIB."
      : "Pilih Custom untuk mengatur tanggal, waktu mulai, dan waktu akhir dalam WIB."}</Text></p>}
    {range.error && <p role="alert" className="text-xs text-red-700"><Text>{range.error}</Text></p>}
  </div>;
}
