"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useOperations } from "@/lib/operations-context";
import type { BrushCommand } from "@/lib/server/brush";

type Report = { devices: { id: string; state: string; measuredAt?: string }[]; commands: BrushCommand[] };
const labels: Record<string, string> = { queued: "Dalam antrean", published: "Menunggu konfirmasi perangkat", confirmed: "Dikonfirmasi perangkat", failed: "Gagal di perangkat", expired: "Kedaluwarsa tanpa konfirmasi", superseded: "Digantikan perintah OFF" };
export default function BrushControls({ pondId }: { pondId: string }) {
  const { data, updatesActive } = useOperations();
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
    const timer = setInterval(() => void update(), 5000);
    const listener = () => void update();
    window.addEventListener("ebii-brush-update", listener);
    return () => { abort.abort(); clearInterval(timer); window.removeEventListener("ebii-brush-update", listener); };
  }, [signature, updatesActive]);
  const status = error ? "UNKNOWN" : report?.devices.find((entry) => entry.id === device?.id)?.state ?? "UNKNOWN";
  const latest = report?.commands.find((entry) => entry.deviceId === device?.id);
  const pending = latest && ["queued", "published"].includes(latest.status);
  async function send(desired: "ON" | "OFF") {
    if (!device || (desired === "ON" && !window.confirm(`Jalankan brush ${device.name} selama ${duration} detik? Firmware harus memiliki pengaman OFF otomatis.`))) return;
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
    <h2 className="text-base font-bold text-slate-900">Kontrol Brush</h2>
    {!device ? <p className="mt-3 text-sm text-slate-500">Belum ada brush yang diaktifkan pada tambak ini. Admin dapat mengaktifkannya di <Link href="/dashboard/devices" className="font-semibold text-teal-700">Perangkat &amp; IoT</Link> setelah firmware kontrol disiapkan.</p> : <div className="mt-4 space-y-3">
      <label className="block text-xs font-semibold text-slate-500">Perangkat brush<select aria-label="Perangkat brush" value={device.id} onChange={(event) => setSelected(event.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 p-2 text-sm">{devices.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}</select></label>
      <p className="text-sm text-slate-600">Status terlapor: <strong>{status === "UNKNOWN" ? "Belum ada konfirmasi terkini" : status}</strong></p>
      <label className="block text-xs font-semibold text-slate-500">Durasi ON (detik)<input aria-label="Durasi ON (detik)" type="number" min={1} max={60} step={1} value={duration} onChange={(event) => setDuration(Number(event.target.value))} className="mt-1 w-full rounded-xl border border-slate-200 p-2 text-sm" /></label>
      <div className="flex flex-wrap gap-2"><button onClick={() => void send("ON")} disabled={busy || !device.enabled || !!pending || status === "UNKNOWN" || !Number.isInteger(duration) || duration < 1 || duration > 60} className="rounded-xl bg-teal-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40">Brush ON</button><button onClick={() => void send("OFF")} disabled={busy || !device.enabled} className="rounded-xl border border-red-200 px-4 py-2 text-sm font-semibold text-red-700 disabled:opacity-40">Brush OFF</button></div>
      {latest && <p className="text-xs text-slate-600">Perintah {latest.desired}: {labels[latest.status] ?? latest.status}</p>}
      {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
    </div>}
    <p className="mt-3 text-xs leading-relaxed text-slate-500">ON/OFF baru dianggap berhasil setelah konfirmasi perangkat. Perintah kedaluwarsa dalam 30 detik; ON maksimal 60 detik. Pengaman OFF harus berjalan di firmware, termasuk saat jaringan putus.</p>
  </section>;
}
