"use client";
import { Text, usePreferences } from "@/components/PreferencesProvider";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useOperations } from "@/lib/operations-context";
import type { BrushCommand } from "@/lib/server/brush";

type Report = { devices: { id: string; state: string; measuredAt?: string }[]; commands: BrushCommand[] };
const labels: Record<string, string> = { queued: "Dalam antrean", published: "Menunggu konfirmasi perangkat", confirmed: "Dikonfirmasi perangkat", failed: "Gagal di perangkat", expired: "Kedaluwarsa tanpa konfirmasi", superseded: "Digantikan perintah OFF" };
export default function BrushControls({ pondId }: { pondId: string }) {
  const { t } = usePreferences();
  const { data, updatesActive, realtime, realtimeEnabled } = useOperations();
  const devices = data?.devices.filter((device) => device.pondId === pondId && device.brushEnabled) ?? [];
  const signature = devices.map((device) => device.id).join(",");
  const [selected, setSelected] = useState(""), [report, setReport] = useState<Report | null>(null),
    [duration, setDuration] = useState(10), [error, setError] = useState(""), [busy, setBusy] = useState(false);
  const device = devices.find((entry) => entry.id === selected) ?? devices[0];
  useEffect(() => {
    if (!updatesActive || !signature) return;
    const abort = new AbortController();
    async function update() {
      try {
        const response = await fetch("/api/brush", { cache: "no-store", signal: AbortSignal.any([abort.signal, AbortSignal.timeout(6000)]) });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || "Gagal memuat kondisi brush.");
        if (!abort.signal.aborted) { setReport(payload); setError(""); }
      } catch (error) { if (!abort.signal.aborted) setError(error instanceof Error ? error.message : "Koneksi brush gagal."); }
    }
    void update();
    const timer = realtimeEnabled && realtime ? undefined : setInterval(() => void update(), 30000);
    const listener = () => void update();
    window.addEventListener("ebii-brush-update", listener);
    return () => { abort.abort(); clearInterval(timer); window.removeEventListener("ebii-brush-update", listener); };
  }, [signature, updatesActive, realtime, realtimeEnabled]);
  const status = error ? "UNKNOWN" : report?.devices.find((entry) => entry.id === device?.id)?.state ?? "UNKNOWN";
  const latest = report?.commands.find((entry) => entry.deviceId === device?.id);
  const pending = latest && ["queued", "published"].includes(latest.status);
  async function send(desired: "ON" | "OFF") {
    if (!device || (desired === "ON" && !window.confirm(`${t("Jalankan brush")} ${device.name} ${t("selama")} ${duration} ${t("detik? Firmware harus memiliki pengaman OFF otomatis.")}`))) return;
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/brush", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deviceId: device.id, desired, durationSeconds: duration }), signal: AbortSignal.timeout(10000) });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Perintah tidak berhasil dibuat.");
      setReport((old) => ({ devices: old?.devices ?? [], commands: [payload.command, ...(old?.commands ?? [])] }));
    } catch (error) { setError(error instanceof Error ? error.message : "Perintah gagal."); }
    finally { setBusy(false); }
  }
  return <section data-testid="brush-controls" className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
    <h2 className="text-base font-bold text-slate-900"><Text>Kontrol Brush</Text></h2>
    {!device ? <p className="mt-3 text-sm text-slate-500"><Text>Belum ada brush yang diaktifkan pada kolam/tambak ini. Admin dapat mengaktifkannya di </Text><Link href="/dashboard/devices" className="font-semibold text-teal-700"><Text>Perangkat &amp; IoT</Text></Link><Text> setelah firmware kontrol disiapkan.</Text></p> : <div className="mt-4 space-y-3">
      <label className="block text-xs font-semibold text-slate-500"><Text>Perangkat brush</Text><select aria-label={t("Perangkat brush")} value={device.id} onChange={(event) => setSelected(event.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 p-2 text-sm">{devices.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}</select></label>
      <p className="text-sm text-slate-600"><Text>Status terlapor: </Text><strong><Text>{status === "UNKNOWN" ? "Belum ada konfirmasi terkini" : status}</Text></strong></p>
      <label className="block text-xs font-semibold text-slate-500"><Text>Durasi ON (detik)</Text><input aria-label={t("Durasi ON (detik)")} type="number" min={1} max={60} step={1} value={duration} onChange={(event) => setDuration(Number(event.target.value))} className="mt-1 w-full rounded-xl border border-slate-200 p-2 text-sm" /></label>
      <div className="flex flex-wrap gap-2"><button onClick={() => void send("ON")} disabled={busy || !device.enabled || !!pending || status === "UNKNOWN" || !Number.isInteger(duration) || duration < 1 || duration > 60} className="rounded-xl bg-teal-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40"><Text>Brush ON</Text></button><button onClick={() => void send("OFF")} disabled={busy || !device.enabled} className="rounded-xl border border-red-200 px-4 py-2 text-sm font-semibold text-red-700 disabled:opacity-40"><Text>Brush OFF</Text></button></div>
      {latest && <p className="text-xs text-slate-600"><Text>Perintah </Text>{latest.desired}<Text>: </Text><Text>{labels[latest.status] ?? latest.status}</Text></p>}
      {error && <p role="alert" className="text-xs text-red-700"><Text>{error}</Text></p>}
    </div>}
    <p className="mt-3 text-xs leading-relaxed text-slate-500"><Text>ON/OFF baru dianggap berhasil setelah konfirmasi perangkat. Perintah kedaluwarsa dalam 30 detik; ON maksimal 60 detik. Pengaman OFF harus berjalan di firmware, termasuk saat jaringan putus.</Text></p>
  </section>;
}
