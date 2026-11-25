import type { AppUser } from "@/data/mockUsers";
import { botPonds, formatBotReply } from "./whatsapp-bot";
import { deviceHealth, energySummary, METRICS } from "./operations-types";
import type { Alarm, Metric, OperationsState } from "./operations-types";

export type WhatsAppPreferences = { alerts: boolean; hours: number[]; enabledAt: number };
export type WhatsAppWebSettings = {
  canManageOthers: boolean;
  automationEnabled: boolean;
  recipients: { userId: string; name: string; phoneNumber: string; partnerName: string; canEnable: boolean; restriction: string | null; preferences: Pick<WhatsAppPreferences, "alerts" | "hours"> }[];
};
export const wibTime = (at: number | string) => new Date(at).toLocaleString("id-ID", { timeZone: "Asia/Jakarta", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }) + " WIB";
const clean = (text: string) => text.replace(/[\r\n\t]/g, " ").slice(0, 100);
const number = (value: number) => value.toLocaleString("id-ID", { maximumFractionDigits: 3 });
export function notificationSettingsMenu(session: string, chatId: string, preferences: WhatsAppPreferences, saved = false) {
  const options = [
    ["all", "Aktifkan semua", "Peringatan aktif dan ringkasan setiap pukul 07.00 WIB"],
    [preferences.alerts ? "alerts-off" : "alerts-on", preferences.alerts ? "Matikan peringatan" : "Aktifkan peringatan", "Sakelar pesan otomatis: OFF menghentikan peringatan dan ringkasan"],
    ["morning", "Ringkasan pagi", "Kirim setiap pukul 07.00 WIB"],
    ["evening", "Ringkasan sore", "Kirim setiap pukul 17.00 WIB"],
    ["both", "Pagi dan sore", "Kirim pukul 07.00 dan 17.00 WIB"],
    ["summary-off", "Matikan ringkasan", "Peringatan tetap mengikuti pengaturan Anda"],
    ["off", "Hentikan semua", "Hentikan pesan otomatis; chatbot tetap dapat dipakai"],
  ];
  const status = `${saved ? "Pengaturan tersimpan.\n" : ""}Peringatan: ${preferences.alerts ? "aktif" : "nonaktif"}.\nRingkasan: ${preferences.hours.length ? preferences.hours.map((hour) => String(hour).padStart(2, "0") + ".00").join(" dan ") + " WIB" + (preferences.alerts ? "" : " (dijeda: pengiriman otomatis OFF)") : "nonaktif"}.\nOFF menghentikan semua pesan otomatis. Ringkasan dilewati saat alat offline/data air belum segar; tanpa kirim susulan.`;
  return { replyType: "list" as const, reply: { session, chatId, message: {
    title: "Pengaturan pesan", description: status + "\nPilih jadwal atau pengaturan yang diinginkan.", button: "Atur pesan",
    footer: "Ketik Menu untuk kembali. Chatbot tetap tersedia.",
    sections: [{ title: "Pesan otomatis", rows: options.map(([id, title, description]) => ({ rowId: "ebii:notify:" + id, title, description })) }],
  } }, fallbackReply: { session, chatId, text: `${status}\n\nKetik salah satu:\n• Aktifkan semua\n• Aktifkan peringatan\n• Matikan peringatan\n• Ringkasan pagi\n• Ringkasan sore\n• Pagi dan sore\n• Matikan ringkasan\n• Hentikan semua\n\nKetik Menu untuk kembali.` } };
}
export function alarmEvidence(state: OperationsState, alarm: Alarm, now: number): string | null {
  const pond = state.ponds.find((entry) => entry.id === alarm.pondId);
  const device = state.devices.find((entry) => entry.id === alarm.deviceId && entry.pondId === alarm.pondId);
  if (!alarm.active || !pond?.monitoringEnabled || alarm.deviceId?.startsWith("simulation-") || alarm.deviceId && !device?.enabled) return null;
  if (alarm.code === "offline" || alarm.code === "stale") return device && deviceHealth(device, now) === alarm.code ? `${clean(device.name)}: ${alarm.code === "offline" ? "alat offline" : "data terlambat"}. Terakhir menerima data: ${device.lastReceivedAt ? wibTime(device.lastReceivedAt) : "belum ada"}.` : null;
  const metric: Metric | null = Object.hasOwn(METRICS, alarm.code) ? alarm.code as Metric : ["no-load", "high-load", "unexpected-load"].includes(alarm.code) ? "power" : null;
  if (!metric || device && deviceHealth(device, now) !== "online") return null;
  const latest = state.readings.filter((row) => row.pondId === pond.id && row.deviceId === alarm.deviceId &&
    Number.isFinite(row.values[metric]) && Number.isFinite(Date.parse(row.timestamp)) && Date.parse(row.timestamp) <= now + 30000 &&
    !row.deviceId?.startsWith("simulation-") && !/simulasi/i.test(row.note ?? ""))
    .sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp) || Date.parse(b.receivedAt) - Date.parse(a.receivedAt))[0];
  if (!latest || now - Date.parse(latest.timestamp) > (device?.staleAfterSeconds ?? 900) * 1000) return null;
  if (metric === "ammonia" && latest.nitrogen?.temporary) return null;
  const value = latest.values[metric]!;
  const limit = metric === "ph" ? { min: pond.phMin, max: pond.phMax } : metric === "temperature" ? { min: pond.temperatureMin, max: pond.temperatureMax } : metric === "do" ? { min: pond.doMin, max: pond.doMax } : pond.qualityLimits?.[metric];
  if (alarm.code === metric && (!limit || value >= limit.min && value <= limit.max)) return null;
  if (alarm.code !== metric && (!device || !(alarm.code === "no-load" ? device.expectedOn && value < device.minPowerW : alarm.code === "high-load" ? value > device.maxPowerW : !device.expectedOn && value >= device.minPowerW))) return null;
  return `${METRICS[metric].label}: ${number(value)} ${METRICS[metric].unit}${limit ? ` (batas ${number(limit.min)}–${number(limit.max)})` : ` — ${clean(alarm.title)}`} · ${wibTime(latest.timestamp)}${latest.source === "manual" ? " · Catatan manual" : ""}`;
}
export function alertNotification(state: OperationsState, user: AppUser, alarms: Alarm[], id: string, session: string, chatId: string, now: number) {
  const pond = botPonds(state, user).find((entry) => entry.id === alarms[0].pondId)!;
  const lines = [...alarms].sort((a, b) => Number(b.severity === "critical") - Number(a.severity === "critical")).map((alarm) => alarmEvidence(state, alarm, now)).filter((line): line is string => Boolean(line));
  const description = `${alarms.some((alarm) => alarm.severity === "critical") ? "BAHAYA" : "PERHATIAN"} — ${clean(pond.name)}\nDiperiksa ${wibTime(now)}\n${lines.slice(0, 5).map((line) => "• " + line).join("\n")}${lines.length > 5 ? `\n${lines.length - 5} peringatan lain tersedia di dashboard.` : ""}`.slice(0, 950);
  const rows = [{ rowId: `ebii:checked:${id}`, title: "Sudah dicek", description: "Catat bahwa peringatan sudah diperiksa" },
    { rowId: `ebii:help:${id}`, title: "Perlu bantuan", description: "Catat permintaan bantuan pada detail peringatan" },
    { rowId: "ebii:water", title: "Lihat kondisi air", description: "Lihat pengukuran terbaru kolam yang dapat diakses" },
    { rowId: "ebii:notifications", title: "Pengaturan pesan", description: "Atur peringatan dan ringkasan harian" }];
  return { replyType: "list" as const, reply: { session, chatId, message: { title: "Peringatan kolam EBII", description, footer: "Sudah dicek tidak berarti kondisi sudah pulih.", button: "Tindak lanjut", sections: [{ title: "Pilihan tindakan", rows }] } },
    fallbackReply: { session, chatId, text: `${description}\n\nBalas:\nSUDAH DICEK ${id}\natau PERLU BANTUAN ${id}\n\nKetik Menu untuk melihat data atau Pengaturan pesan untuk mengatur notifikasi.` } };
}
export function dailySummaryReady(state: OperationsState, user: AppUser, now: number) {
  const ponds = botPonds(state, user), metrics: Metric[] = ["temperature", "ph", "do", "salinity"];
  return ponds.length > 0 && ponds.every((pond) => {
    if (!pond.monitoringEnabled) return false;
    const devices = state.devices.filter((device) => device.pondId === pond.id && device.enabled && !device.id.startsWith("simulation-"));
    if (devices.some((device) => deviceHealth(device, now) !== "online")) return false;
    return metrics.every((metric) => {
      const latest = state.readings.filter((reading) => reading.pondId === pond.id &&
        !reading.deviceId?.startsWith("simulation-") && !/simulasi/i.test(reading.note ?? "") &&
        Number.isFinite(reading.values[metric]) && reading.values[metric]! >= METRICS[metric].min && reading.values[metric]! <= METRICS[metric].max &&
        Date.parse(reading.timestamp) <= now + 30000)
        .sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp) || Date.parse(b.receivedAt) - Date.parse(a.receivedAt))[0];
      if (!latest) return false;
      const device = latest.deviceId ? devices.find((device) => device.id === latest.deviceId) : undefined;
      return (!latest.deviceId || Boolean(device)) && now - Date.parse(latest.timestamp) <= (device?.staleAfterSeconds ?? 900) * 1000;
    });
  });
}
export function dailyNotification(state: OperationsState, user: AppUser, now: number) {
  const ponds = botPonds(state, user);
  const observed = { ...state, readings: state.readings.filter((row) => !row.deviceId?.startsWith("simulation-") && !/simulasi/i.test(row.note ?? "") && Date.parse(row.timestamp) <= now + 30000) };
  const text = formatBotReply(observed, user, { intent: "latest", metrics: ["temperature", "ph", "do", "salinity"], pondIds: [] }, now);
  const additional = ponds.slice(0, 5).map((pond) => {
    const recorded = state.alarms.filter((alarm) => alarm.pondId === pond.id && alarm.active);
    const alarms = recorded.filter((alarm) => alarmEvidence(state, alarm, now));
    const energy = energySummary(state.readings.filter((row) => row.pondId === pond.id && !row.deviceId?.startsWith("simulation-") && !/simulasi/i.test(row.note ?? "")), state.devices.filter((device) => device.pondId === pond.id), now - 86400000, now);
    return `${clean(pond.name)}: ${recorded.length} peringatan aktif tercatat; ${alarms.length} dengan bukti terkini.\nEnergi tercatat 24 jam terakhir: ${energy.coveredHours > 0 ? `${number(energy.kwh)} kWh${state.settings.tariffPerKwh > 0 ? ` · estimasi biaya Rp${number(energy.kwh * state.settings.tariffPerKwh)}` : ""}` : "belum cukup data meter"}.`;
  }).join("\n");
  const body = `Ringkasan harian · ${wibTime(now)}\n\n${text}`;
  const limit = Math.max(500, 3700 - additional.length);
  return `${body.length > limit ? body.slice(0, limit).replace(/\n[^\n]*$/, "") + "\nRincian kolam lainnya tersedia di dashboard." : body}\n\n${additional}\nEnergi berdasarkan interval meter yang tercatat; interval reset tidak dihitung.\nKetik Menu untuk rincian atau Pengaturan pesan untuk mengubah jadwal.`;
}
