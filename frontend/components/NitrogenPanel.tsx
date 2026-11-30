"use client";

import { latestMetricReading, type Snapshot } from "@/lib/operations-types";
import { nitrogenValues } from "@/lib/nitrogen";
import { formatDashboardTimestamp, formatMetricValue } from "@/lib/utils";
import { Text } from "./PreferencesProvider";

export default function NitrogenPanel({ data, pondId, sourceId }: { data: Snapshot; pondId: string; sourceId: string }) {
  const ammonia = latestMetricReading(data.readings, pondId, sourceId, "ammonia");
  const nitrate = latestMetricReading(data.readings, pondId, sourceId, "nitrate");
  const nitrite = latestMetricReading(data.readings, pondId, sourceId, "nitrite");
  const computed = nitrogenValues(ammonia);
  const device = data.devices.find((device) => device.id === sourceId && device.pondId === pondId);
  const temporary = ammonia?.nitrogen?.temporary && !ammonia.nitrogen.verified;
  const verified = ammonia?.nitrogen?.temporary && ammonia.nitrogen.verified;
  const rows = [
    { key: "nitrateN", label: "NO₃-N · Nitrat nitrogen", value: nitrogenValues(nitrate).nitrateN, reading: nitrate },
    { key: "nitriteN", label: "NO₂-N · Nitrit nitrogen", value: nitrogenValues(nitrite).nitriteN, reading: nitrite },
    { key: "nh3N", label: "NH₃-N · Amonia tak terionisasi", value: computed.nh3N, reading: ammonia },
    { key: "tan", label: "TAN · Amonia total", value: computed.tan, reading: ammonia },
  ];
  return <section data-testid="nitrogen-panel" className="dashboard-card">
    <h2 className="text-base font-bold text-slate-900"><Text>Konversi nitrogen</Text></h2>
    <p className="mt-1 text-xs text-slate-500"><Text>NO₃ dan NO₂ dihitung sebagai massa nitrogen. TAN dihitung dari kesetimbangan amonia, pH, dan suhu pada paket yang sama.</Text></p>
    {temporary && <p role="status" className="dashboard-alert dashboard-tone-warning mt-4">
      <Text>NH₃ memakai nilai sementara aplikasi</Text> {formatMetricValue(ammonia.values.ammonia, "ammonia")} mg/L.
      {" "}<Text>Kiriman alat</Text> {formatMetricValue(ammonia.rawValues?.ammonia, "ammonia")} mg/L.
      {" "}<Text>Turunan amonia mengikuti nilai sementara ini. Pengukuran nonnol berikutnya menggantikan nilai tersebut.</Text>
    </p>}
    {verified && <p data-testid="nitrogen-reference-verified" className="mt-3 text-xs text-slate-600"><Text>Acuan NH₃ telah diverifikasi melalui uji air.</Text></p>}
    <div className="mt-4 grid gap-2.5 min-[360px]:grid-cols-2 sm:gap-3">
      {rows.map(({ key, label, value, reading }) => <div key={key} data-testid={`nitrogen-${key}`} className="dashboard-panel">
        <p className="text-[11.5px] font-semibold leading-snug text-slate-600 sm:text-xs"><Text>{label}</Text></p>
        <p className="mt-1.5 flex flex-wrap items-baseline gap-x-1 gap-y-0.5 text-sm font-bold leading-snug tabular-nums text-slate-900 sm:text-base lg:text-lg">
          <span className="break-all">{value === undefined ? "—" : `≈ ${formatMetricValue(value, key, 8)}`}</span>
          <span className="whitespace-nowrap text-[11px] font-medium text-slate-500">mg N/L</span>
        </p>
        <p className="mt-1 text-[11px] text-slate-500 sm:text-xs"><Text>{temporary && (key === "nh3N" || key === "tan") ? "Turunan nilai sementara" : "Hasil perhitungan"}</Text></p>
        {reading && <p className="mt-0.5 text-[10.5px] leading-snug text-slate-500 sm:text-xs">{formatDashboardTimestamp(reading.timestamp)} · <Text>{Date.parse(data.now) - Date.parse(reading.timestamp) > (device?.staleAfterSeconds ?? 900) * 1000 ? "Data lama" : "Terbaru"}</Text></p>}
      </div>)}
    </div>
    {nitrite?.rawValues?.nitrite !== undefined && <p className="mt-3 text-xs text-slate-600">
      NO₂ · <Text>Kiriman alat</Text> {formatMetricValue(nitrite.rawValues.nitrite, "nitrite")} → <Text>Nilai aplikasi</Text> {formatMetricValue(nitrite.values.nitrite, "nitrite")} mg/L.
    </p>}
    {computed.reason && <p className="mt-3 text-xs text-amber-800"><Text>{computed.reason}</Text></p>}
    {computed.fraction !== undefined && <p className="mt-3 text-xs text-slate-500"><Text>{computed.assumedFreshwater ? "Salinitas belum terukur. Estimasi TAN memakai asumsi air tawar." : "Kesetimbangan amonia memperhitungkan salinitas dari paket yang sama."}</Text></p>}
    {data.user.role === "admin" && <p className="mt-3 text-xs text-slate-500"><Text>Atur jenis amonia, pengali nitrit, dan nilai acuan melalui Perangkat → Atur nitrogen.</Text></p>}
    <details className="dashboard-disclosure mt-4 text-xs leading-relaxed">
      <summary className="cursor-pointer font-semibold"><Text>Rumus dan satuan nitrogen</Text></summary>
      <p className="mt-2">NO₃-N = NO₃ × 14/62. NO₂-N = NO₂ × 14/46. NH₃-N = NH₃ × 14/17. TAN = NH₃-N / f.</p>
      <p className="mt-2">f = 1 / (1 + 10^(pKa − pH)). pKa = 0,0901821 + 2729,92/(273,2 + T) + (0,1552 − 0,0003142T)I. I = 19,9273S/(1000 − 1,005109S).</p>
      <p className="mt-2"><Text>T dalam °C dan S dalam ppt. Hasil bertanda ≈ merupakan estimasi. Angka turunan ditampilkan hingga delapan desimal.</Text></p>
      <p className="mt-2"><a href="https://floridadep.gov/sites/default/files/unnh3sop.pdf" target="_blank" rel="noreferrer" className="dashboard-link underline">Florida DEP · Kesetimbangan amonia</a> · <a href="https://in.hach.com/Parameter-FAQ" target="_blank" rel="noreferrer" className="dashboard-link underline">Hach · Bentuk nitrogen</a></p>
    </details>
  </section>;
}
