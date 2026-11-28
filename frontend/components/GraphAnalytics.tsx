"use client";
import { useMemo, useState, type ReactNode } from "react";
import type { Metric, Reading, Snapshot } from "@/lib/operations-types";
import { METRICS, ENERGY_METRICS, DASHBOARD_QUALITY_METRICS } from "@/lib/operations-types";
import { ELECTRICAL_CONDITIONS, ELECTRICAL_LOAD, NITROGEN, WATER_CONDITIONS, meterConsumption, separateNitrate } from "@/lib/graph-analysis";
import { generateEnergySimulation } from "@/lib/energy-simulation";
import { chartExtent, type ChartDomain } from "@/lib/chart-viewport";
import DateRangeFilter, { useDateRange } from "./DateRangeFilter";
import MetricChart from "./MetricChart";
import EnergyConsumptionChart from "./EnergyConsumptionChart";
import DataTable from "./DataTable";
import DashboardSelect from "./DashboardSelect";
import { Text, usePreferences } from "./PreferencesProvider";

const time = new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", dateStyle: "medium", timeStyle: "medium" });
const number = (value: number) => value.toLocaleString("id-ID", { maximumFractionDigits: 4 });
function Panel({ id, title, description, children }: { id: string; title: string; description: string; children: ReactNode }) {
  return <section data-testid={`graph-panel-${id}`} className="dashboard-card">
    <h2 className="text-base font-bold text-slate-900"><Text>{title}</Text></h2>
    <p className="mb-5 mt-1 text-xs leading-relaxed text-slate-500"><Text>{description}</Text></p>{children}
  </section>;
}
export default function GraphAnalytics({ data, pondId }: { data: Snapshot; pondId: string }) {
  const { t } = usePreferences();
  const range = useDateRange(data.now, "24", true);
  const [waterChoice, setWaterChoice] = useState(""), [meterChoice, setMeterChoice] = useState("");
  const [aggregation, setAggregation] = useState<"hour" | "day">("hour");
  const [zoom, setZoom] = useState<{ key: string; range?: ChartDomain }>({ key: "" });
  const pondRows = useMemo(() => data.readings.filter((row) => row.pondId === pondId && Number.isFinite(Date.parse(row.timestamp))), [data.readings, pondId]);
  const devices = data.devices.filter((device) => device.pondId === pondId);
  const waterSources = [...new Set([...devices.filter((device) => device.kind === "water").map((device) => device.id),
    ...pondRows.filter((row) => [...DASHBOARD_QUALITY_METRICS, "signalDbm" as Metric].some((key) => Number.isFinite(row.values[key]))).map((row) => row.deviceId ?? "manual"), "manual"])];
  const meterSources = [...new Set([...devices.map((device) => device.id), ...pondRows.filter((row) => ENERGY_METRICS.some((key) => Number.isFinite(row.values[key]))).map((row) => row.deviceId ?? "manual"), "manual"])];
  const waterSource = String(waterSources.includes(waterChoice) ? waterChoice : waterSources[0]);
  const meterSource = String(meterChoice === "simulation" || meterSources.includes(meterChoice) ? meterChoice : meterSources[0]);
  const simulated = meterSource === "simulation";
  const scenario = useMemo(() => simulated ? generateEnergySimulation(pondId, data.now) : undefined, [simulated, pondId, data.now]);
  const electricalSource = String(scenario?.device.id ?? meterSource);
  const from = range.from, to = range.to, valid = range.valid;
  const waterRows = useMemo(() => pondRows.filter((row) => valid && (row.deviceId ?? "manual") === waterSource && Date.parse(row.timestamp) >= from && Date.parse(row.timestamp) <= to), [pondRows, waterSource, from, to, valid]);
  const electricRows = useMemo(() => (scenario?.readings ?? pondRows).filter((row) => valid && (row.deviceId ?? "manual") === electricalSource && Date.parse(row.timestamp) >= from && Date.parse(row.timestamp) <= to), [scenario, pondRows, electricalSource, from, to, valid]);
  const stamps = [...waterRows, ...electricRows].map((row) => Date.parse(row.timestamp));
  const extent: ChartDomain = range.selection.period === "all"
    ? chartExtent(Math.min(...stamps), Math.max(...stamps)) : chartExtent(from, to);
  const key = `${pondId}:${waterSource}:${meterSource}:${range.key}`;
  const viewport = { range: zoom.key === key ? zoom.range : undefined, onRangeChange: (next?: ChartDomain) => setZoom({ key, range: next }) };
  const sourceName = (id: string) => id === "manual" ? t("Pengukuran manual") : devices.find((device) => device.id === id)?.name ?? id;
  const electricityName = simulated ? t("Simulasi efisien — data buatan") : sourceName(meterSource);
  const period = aggregation === "hour" && extent[1] - extent[0] <= 31 * 86400000 ? "hour" : "day";
  const consumption = useMemo(() => meterConsumption(electricRows, pondId, electricalSource, from, to, period), [electricRows, pondId, electricalSource, from, to, period]);
  const peak = consumption.buckets.reduce<typeof consumption.buckets[number] | undefined>((best, bucket) => !best || bucket.kwh > best.kwh ? bucket : best, undefined);
  const splitNitrogen = separateNitrate(waterRows);
  const chart = (metrics: Metric[], rows = waterRows, electric = false) => <MetricChart readings={rows} pondId={pondId}
    sourceId={electric ? electricalSource : waterSource} metrics={metrics}
    title={`${metrics.map((metric) => t(METRICS[metric].label)).join(" · ")} (${METRICS[metrics[0]].unit || t("tanpa satuan")})`}
    subtitle={electric ? electricityName : sourceName(waterSource)} extent={extent} viewport={viewport} resetKey={range.key} />;
  const latestCard = (metric: Metric, rows: Reading[], electric = false) => {
    const reading = rows.filter((row) => Number.isFinite(row.values[metric])).reduce<Reading | undefined>((last, row) => !last || row.timestamp > last.timestamp ? row : last, undefined);
    const device = devices.find((item) => item.id === (electric ? electricalSource : waterSource));
    const stale = reading && Date.parse(data.now) - Date.parse(reading.timestamp) > (device?.staleAfterSeconds ?? 900) * 1000;
    return <div key={metric} data-testid={`graph-latest-${metric}`} className="dashboard-panel">
      <p className="text-xs font-semibold text-slate-500"><Text>{METRICS[metric].label}</Text></p>
      <p className="mt-2 text-xl font-bold text-slate-900">{reading ? `${number(reading.values[metric]!)} ${METRICS[metric].unit}` : t("Belum terukur")}</p>
      <p className="mt-1 text-xs text-slate-500">{reading ? `${time.format(Date.parse(reading.timestamp))} WIB` : "—"}</p>
      <p className="mt-1 text-xs text-slate-500"><Text>{electric && simulated ? "SIMULASI — data buatan" : reading ? stale ? "Data lama" : "Terbaru" : "Belum tersedia"}</Text></p>
    </div>;
  };
  return <div data-testid="graph-analytics" className="space-y-5" data-water-source={waterSource} data-meter-source={electricalSource}>
    <section className="dashboard-card grid gap-4 md:grid-cols-2">
      <div className="min-w-0 text-xs font-semibold text-slate-500">
        <span><Text>Sumber kualitas air dan sinyal</Text></span>
        <DashboardSelect
          className="mt-1"
          ariaLabel={t("Sumber kualitas air dan sinyal")}
          value={waterSource}
          onChange={setWaterChoice}
          options={waterSources.map((id) => ({ value: id, label: sourceName(id) }))}
        />
      </div>
      <div className="min-w-0 text-xs font-semibold text-slate-500">
        <span><Text>Sumber listrik</Text></span>
        <DashboardSelect
          className="mt-1"
          ariaLabel={t("Sumber listrik")}
          value={meterSource}
          onChange={setMeterChoice}
          options={[
            ...meterSources.map((id) => ({ value: id, label: sourceName(id) })),
            { value: "simulation", label: t("Simulasi efisien — data buatan") },
          ]}
        />
      </div>
      <div className="md:col-span-2"><DateRangeFilter range={range} /></div>
      <p className="text-xs text-slate-500 md:col-span-2"><Text>Semua grafik memakai sumbu waktu yang sama. Zoom atau geser satu grafik untuk membandingkan panel lain pada rentang yang sama.</Text></p>
    </section>
    {simulated && <p role="status" className="dashboard-alert dashboard-tone-warning"><Text>Panel listrik memakai simulasi efisien yang diberi label. Panel air dan sinyal tetap memakai pengukuran sumber terpilih.</Text></p>}
    <Panel id="nitrogen" title="1. Senyawa nitrogen" description="Bandingkan Ammonia, Nitrate, dan Nitrite dalam mg/L untuk memantau perubahan senyawa nitrogen.">
      {splitNitrogen ? <><p className="mb-4 text-xs text-slate-500"><Text>Nitrat dipisahkan karena skala nilainya lebih dari 10 kali amonia/nitrit, atau keduanya nol. Perubahan konsentrasi kecil tetap terlihat.</Text></p>
        <div className="grid gap-6 xl:grid-cols-2">{chart(["ammonia", "nitrite"])}{chart(["nitrate"])}</div></> : chart(NITROGEN)}
    </Panel>
    <Panel id="water" title="2. Kondisi air" description="Empat grafik dengan satuan masing-masing untuk membandingkan kondisi air pada waktu yang sama.">
      <div className="grid gap-6 xl:grid-cols-2">{WATER_CONDITIONS.map((metric) => <div key={metric}>{chart([metric])}</div>)}</div>
    </Panel>
    <Panel id="load" title="3. Beban listrik" description="Arus dan daya aktif ditampilkan bertumpuk dengan satuan A dan W untuk melihat pola operasi peralatan.">
      <div className="space-y-6">{ELECTRICAL_LOAD.map((metric) => <div key={metric}>{chart([metric], electricRows, true)}</div>)}</div>
    </Panel>
    <Panel id="electrical" title="4. Kondisi listrik" description="Nilai terbaru dan tren tegangan, faktor daya, serta frekuensi listrik dari meter yang dipilih.">
      <div className="mb-6 grid gap-3 sm:grid-cols-3">{ELECTRICAL_CONDITIONS.map((metric) => latestCard(metric, electricRows, true))}</div>
      <div className="grid gap-6 xl:grid-cols-3">{ELECTRICAL_CONDITIONS.map((metric) => <div key={metric}>{chart([metric], electricRows, true)}</div>)}</div>
    </Panel>
    <Panel id="energy" title="5. Konsumsi energi" description="Pemakaian dihitung dari selisih meter kumulatif pada sumber yang sama. Meter yang turun dianggap reset dan interval itu tidak dijumlahkan.">
      <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{latestCard("energy", electricRows, true)}
        {[{ label: "Pemakaian tercatat", value: consumption.coveredHours ? `${number(consumption.total)} kWh` : "—" },
          { label: "Pemakaian terbesar", value: peak ? `${number(peak.kwh)} kWh` : "—", note: peak ? `${time.format(peak.at)} WIB` : "" },
          { label: "Cakupan interval meter", value: `${number(consumption.coveredHours)} ${t("jam")}` }].map((item) => <div key={item.label} className="dashboard-panel"><p className="text-xs font-semibold text-slate-500"><Text>{item.label}</Text></p><p className="mt-2 text-xl font-bold">{item.value}</p>{"note" in item && <p className="mt-1 text-xs text-slate-500">{item.note}</p>}</div>)}
      </div>
      <div className="mb-5 max-w-xs text-xs font-semibold text-slate-500">
        <span><Text>Agregasi pemakaian</Text></span>
        <DashboardSelect
          className="mt-1"
          ariaLabel={t("Agregasi pemakaian")}
          value={period}
          onChange={(nextValue) => setAggregation(nextValue as "hour" | "day")}
          options={[
            {
              value: "hour",
              label: t("Per jam"),
              disabled: extent[1] - extent[0] > 31 * 86400000,
            },
            { value: "day", label: t("Per hari") },
          ]}
        />
      </div>
      <EnergyConsumptionChart buckets={consumption.buckets} period={period} extent={extent} viewport={viewport} subtitle={electricityName} />
      <p className="my-4 text-xs text-slate-500"><Text>Hanya interval dengan kedua pembacaan di dalam periode yang dihitung. Interval lintas jam/hari dialokasikan proporsional terhadap durasi dan ditandai sebagai estimasi waktu. Zoom tidak membagi ulang nilai kWh setiap bucket.</Text> {consumption.resets} <Text>reset meter</Text> · {consumption.estimatedIntervals} <Text>interval dengan alokasi waktu estimasi</Text>.</p>
      <DataTable resetKey={`${range.key}:${electricalSource}:${period}`} head={["Awal jam/hari WIB", "Pemakaian kWh", "Cakupan jam", "Jenis alokasi"]} rows={consumption.buckets}
        renderRow={(bucket) => [time.format(bucket.at), number(bucket.kwh), number(bucket.coveredHours), t(bucket.estimated ? "Alokasi waktu estimasi" : "Interval tercatat")]} />
    </Panel>
    <Panel id="signal" title="6. Konektivitas alat" description="RSSI dBm dan perubahannya dari logger yang dipilih. Nilai lebih negatif berarti sinyal lebih lemah.">
      <div className="mb-5 max-w-sm">{latestCard("signalDbm", waterRows)}</div>{chart(["signalDbm"])}
    </Panel>
  </div>;
}
