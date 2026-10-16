"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { RefreshCw } from "lucide-react";
import { Text, usePreferences } from "./PreferencesProvider";
import type { WhatsAppWebSettings } from "@/lib/whatsapp-notifications";

export default function WhatsAppNotificationSettings() {
  const { t } = usePreferences();
  const [data, setData] = useState<WhatsAppWebSettings | null>(null), [selected, setSelected] = useState("");
  const [pending, setPending] = useState(false), [error, setError] = useState(""), [notice, setNotice] = useState("");
  const busy = useRef(false), sequence = useRef(0), mounted = useRef(false);
  const accept = useCallback((body: WhatsAppWebSettings) => {
    setData(body);
    setSelected((id) => body.recipients.some((recipient) => recipient.userId === id) ? id :
      (body.recipients.find((recipient) => recipient.preferences.alerts || recipient.preferences.hours.length)?.userId ?? body.recipients[0]?.userId ?? ""));
  }, []);
  const refresh = useCallback(async () => {
    if (busy.current || document.visibilityState === "hidden") return;
    const request = ++sequence.current;
    try {
      const response = await fetch("/api/whatsapp-preferences", { cache: "no-store", signal: AbortSignal.timeout(10000) });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Gagal memuat pengaturan pesan.");
      if (mounted.current && request === sequence.current) { accept(body); setError(""); }
    } catch (failure) {
      if (mounted.current && request === sequence.current) setError(failure instanceof Error ? failure.message : "Gagal memuat pengaturan pesan.");
    }
  }, [accept]);
  useEffect(() => {
    mounted.current = true;
    const initial = setTimeout(() => void refresh(), 0), interval = setInterval(() => void refresh(), 30000);
    const focus = () => void refresh();
    window.addEventListener("focus", focus); document.addEventListener("visibilitychange", focus);
    return () => { mounted.current = false; clearTimeout(initial); clearInterval(interval); window.removeEventListener("focus", focus); document.removeEventListener("visibilitychange", focus); };
  }, [refresh]);
  const recipient = data?.recipients.find((target) => target.userId === selected);
  async function save(patch: { alerts?: boolean; hours?: number[] }) {
    if (!recipient || busy.current) return;
    busy.current = true; ++sequence.current; setPending(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/whatsapp-preferences", { method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: recipient.userId, ...patch }), signal: AbortSignal.timeout(15000) });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Gagal menyimpan pengaturan pesan.");
      if (mounted.current) { accept(body); setNotice("Pengaturan tersimpan. Pengiriman berikutnya mengikuti pilihan ini."); }
    } catch (failure) {
      if (mounted.current) setError(failure instanceof Error ? failure.message : "Gagal menyimpan pengaturan pesan.");
    } finally { busy.current = false; if (mounted.current) setPending(false); }
  }
  const disabled = pending || Boolean(error);
  return <section data-testid="whatsapp-notification-settings" aria-label={t("Pengiriman WhatsApp")} className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0"><h2 className="text-base font-bold text-slate-900"><Text>Pengiriman WhatsApp</Text></h2>
        <p className="mt-1 text-sm leading-relaxed text-slate-600"><Text>Atur peringatan kolam dan ringkasan yang dikirim ke nomor Petambak.</Text></p></div>
      <button type="button" aria-label={t("Perbarui pengaturan pesan")} onClick={() => void refresh()} disabled={pending} className="flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-slate-200 text-slate-600 disabled:opacity-50"><RefreshCw className="h-4 w-4" aria-hidden="true" /></button>
    </div>
    {error && <p role="alert" className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-700"><Text>{error}</Text></p>}
    {!data && !error && <p role="status" className="mt-4 text-sm text-slate-500"><Text>Memuat pengaturan pesan…</Text></p>}
    {data && !recipient && <p className="mt-4 text-sm text-slate-500"><Text>Belum ada akun Petambak yang dapat diatur.</Text></p>}
    {data && recipient && <div className="mt-4 space-y-4">
      {data.canManageOthers ? <label className="block text-sm font-semibold text-slate-700"><Text>Nomor Petambak</Text>
        <select aria-label={t("Nomor Petambak")} value={selected} onChange={(event) => { setSelected(event.target.value); setNotice(""); }} disabled={pending}
          className="mt-2 min-h-11 w-full min-w-0 max-w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-normal">
          {data.recipients.map((target) => <option key={target.userId} value={target.userId}>{target.name} · {target.phoneNumber} · {target.partnerName}</option>)}
        </select></label> : <p className="break-words text-sm font-semibold text-slate-700">{recipient.name} · {recipient.phoneNumber}</p>}
      <p className="text-xs leading-relaxed text-slate-500"><Text>Berlaku untuk semua kolam yang terhubung ke nomor ini. Status tersinkron dengan pengaturan bot WhatsApp.</Text></p>
      {!data.automationEnabled && <p role="status" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800"><Text>Layanan pengiriman otomatis sedang dinonaktifkan oleh pengelola.</Text></p>}
      {recipient.restriction && <p className="text-sm text-amber-700"><Text>{recipient.restriction}</Text></p>}
      <div className="flex flex-col gap-3 rounded-xl bg-slate-50 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div><h3 className="text-sm font-semibold text-slate-900"><Text>Pengiriman otomatis ke WhatsApp</Text></h3>
          <p className="mt-1 text-xs leading-relaxed text-slate-600"><Text>Nonaktif menghentikan peringatan dan ringkasan harian. Jadwal ringkasan tetap disimpan.</Text></p></div>
        <button data-testid="whatsapp-alert-toggle" type="button" role="switch" aria-label={t("Pengiriman otomatis ke WhatsApp")} aria-checked={recipient.preferences.alerts}
          disabled={disabled || !recipient.canEnable && !recipient.preferences.alerts} onClick={() => void save({ alerts: !recipient.preferences.alerts })}
          className={`inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold disabled:cursor-wait disabled:opacity-50 ${recipient.preferences.alerts ? "bg-teal-700 text-white" : "border border-slate-300 bg-white text-slate-700"}`}>
          <span aria-hidden="true" className={`inline-flex h-6 w-11 items-center rounded-full p-0.5 ${recipient.preferences.alerts ? "bg-white/30" : "bg-slate-300"}`}><span className={`h-5 w-5 rounded-full bg-white shadow transition-transform ${recipient.preferences.alerts ? "translate-x-5" : "translate-x-0"}`} /></span><Text>{recipient.preferences.alerts ? "Aktif" : "Nonaktif"}</Text>
        </button>
      </div>
      <label className="block text-sm font-semibold text-slate-700"><Text>Ringkasan harian WhatsApp</Text>
        <select aria-label={t("Ringkasan harian WhatsApp")} value={recipient.preferences.hours.join(",")} disabled={disabled} onChange={(event) => void save({ hours: event.target.value ? event.target.value.split(",").map(Number) : [] })}
          className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-normal">
          <option value=""><Text>Nonaktif</Text></option><option value="7" disabled={!recipient.canEnable}>07.00 WIB</option><option value="17" disabled={!recipient.canEnable}>17.00 WIB</option><option value="7,17" disabled={!recipient.canEnable}>07.00 dan 17.00 WIB</option>
        </select></label>
      {!recipient.preferences.alerts && recipient.preferences.hours.length > 0 && <p role="status" className="text-xs text-slate-600"><Text>Ringkasan dijeda karena pengiriman otomatis nonaktif. Jadwal yang tersimpan tidak mengirim pesan sampai diaktifkan kembali.</Text></p>}
      <p className="text-xs leading-relaxed text-slate-500"><Text>Ringkasan hanya dikirim saat seluruh kolam yang terhubung dipantau, perangkat aktif online, dan data air masih segar. Jadwal yang dilewati tidak dikirim susulan setelah perangkat pulih.</Text></p>
      <button type="button" data-testid="whatsapp-stop-all" disabled={disabled || !recipient.preferences.alerts && !recipient.preferences.hours.length} onClick={() => void save({ alerts: false, hours: [] })}
        className="min-h-12 w-full rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700 disabled:opacity-50 sm:w-auto"><Text>Hentikan semua pesan otomatis</Text></button>
      <p className="text-xs leading-relaxed text-slate-500"><Text>Sensor dan riwayat alarm tetap dipantau. Chatbot tetap dapat digunakan. Pesan yang sudah diproses WhatsApp mungkin tetap masuk.</Text></p>
      <p className="text-xs text-slate-500"><Text>Di WhatsApp: Menu → Pengaturan pesan → Matikan peringatan.</Text></p>
      {notice && <p role="status" className="rounded-xl bg-teal-50 p-3 text-sm text-teal-800"><Text>{notice}</Text></p>}
      {pending && <p role="status" className="text-sm text-slate-500"><Text>Menyimpan pengaturan…</Text></p>}
    </div>}
  </section>;
}
