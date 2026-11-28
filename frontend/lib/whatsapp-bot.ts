import type { AppUser } from "@/data/mockUsers";
import { canAccessPond } from "./pond-access";
import { METRICS, DASHBOARD_QUALITY_METRICS, deviceHealth } from "./operations-types";
import type { Metric, OperationsState, Reading } from "./operations-types";
import { formatBotAnalysis } from "./whatsapp-analysis";

const rawSiteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/+$/, "");
const siteOrigin = rawSiteUrl && /^https:\/\/[^/\s?#]+$/.test(rawSiteUrl) ? rawSiteUrl : "https://ebii.sivia.id";

export const BOT_INTENTS = ["latest", "alarms", "help", "unknown", "history", "forbidden", "prediction", "forecast"] as const;
export type BotIntent = { intent: typeof BOT_INTENTS[number]; metrics: Metric[]; pondIds: string[] };
export type BotMessage = { id: string; chatId: string; phone: string | null; text: string; session: string; selection: string | null };
export const BOT_HELP = "Ketik Menu atau /Menu untuk membuka daftar pilihan, lalu pilih layanan yang diperlukan.\nAnda juga tetap bisa bertanya langsung:\n• Sekarang pH air di kolam saya berapa?\n• Berapa suhu dan oksigen terlarut?\n• Tampilkan kondisi semua kolam saya.\n• Ada peringatan di kolam saya?\n• Berapa tegangan dan daya alat?\n• Prediksi pH saat ini.\n• Peramalan oksigen di Kolam 1 untuk 2 jam lagi.\nPeramalan tersedia 15–360 menit ke depan, jika riwayat mencukupi.\nData hanya untuk kolam yang terhubung ke akun Petambak Anda. Jika memiliki beberapa kolam, sertakan nama kolamnya dalam pertanyaan.";
const record = (value: unknown): Record<string, unknown> | null => value !== null && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
function listSelection(message: Record<string, unknown>): string | null {
  let content = record(record(message._data)?.message);
  for (let depth = 0; content && depth < 6; depth++) {
    if (Object.hasOwn(content, "listResponseMessage")) {
      const id = record(record(content.listResponseMessage)?.singleSelectReply)?.selectedRowId;
      // Never interpret an invalid list selection's display title as a free-text question.
      return typeof id === "string" && id.length <= 200 ? id : "";
    }
    const wrapper = ["ephemeralMessage", "viewOnceMessage", "viewOnceMessageV2", "viewOnceMessageV2Extension", "documentWithCaptionMessage", "associatedChildMessage"].find((key) => record(content?.[key]));
    content = wrapper ? record(record(content[wrapper])?.message) : null;
  }
  return null;
}
export function normalizeBotPhone(value: unknown): string | null {
  if (typeof value !== "string" || !/^[+\d ()-]+$/.test(value)) return null;
  let phone = value.replace(/[+ ()-]/g, "");
  if (phone.startsWith("0")) phone = "62" + phone.slice(1);
  return /^62\d{8,13}$/.test(phone) ? phone : null;
}
export function parseBotMessage(value: unknown, session: string, now = Date.now()): BotMessage | null {
  const event = record(value), message = record(event?.payload);
  if (event?.event !== "message" || event.session !== session || !message || message.fromMe !== false) return null;
  const selection = listSelection(message);
  if (typeof message.id !== "string" || !message.id || message.id.length > 300 ||
      (message.body != null && typeof message.body !== "string") ||
      (typeof message.body === "string" && message.body.length > 2000) ||
      (selection === null && (typeof message.body !== "string" || !message.body.trim())) ||
      typeof message.from !== "string" || typeof message.timestamp !== "number" ||
      !Number.isFinite(message.timestamp) || message.timestamp * 1000 < now - 300000 || message.timestamp * 1000 > now + 60000) return null;
  const pn = /^(\d{10,15})@(c\.us|s\.whatsapp\.net)$/.exec(message.from);
  const lid = /^\d{5,20}@lid$/.test(message.from);
  const phone = pn ? normalizeBotPhone(pn[1]) : null;
  if (!phone && !lid) return null;
  return { id: message.id, chatId: message.from, phone, text: typeof message.body === "string" ? message.body.trim() : "", session, selection };
}
export function botUser(users: AppUser[], phone: string): AppUser | undefined {
  const matches = users.filter((user) => normalizeBotPhone(user.phoneNumber) === phone);
  const user = matches.length === 1 ? matches[0] : undefined;
  return user?.role === "petambak" && user.status === "Aktif" && !user.deletedAt ? user : undefined;
}
export function botPonds(state: OperationsState, user: AppUser) {
  return state.ponds.filter((pond) => canAccessPond(user, pond));
}
export function validateBotIntent(value: unknown): BotIntent | null {
  const data = record(value);
  if (!data || !BOT_INTENTS.some((intent) => intent === data.intent) ||
      !Array.isArray(data.metrics) || data.metrics.length > Object.keys(METRICS).length ||
      data.metrics.some((metric) => typeof metric !== "string" || !Object.hasOwn(METRICS, metric)) ||
      !Array.isArray(data.pondIds) || data.pondIds.length > 100 ||
      data.pondIds.some((id) => typeof id !== "string" || id.length > 100)) return null;
  return { intent: data.intent as BotIntent["intent"], metrics: [...new Set(data.metrics)] as Metric[], pondIds: [...new Set(data.pondIds)] as string[] };
}
export function fallbackBotIntent(text: string, ponds: { id: string; name: string }[]): BotIntent {
  const rules: [Metric, RegExp][] = [["ph", /\bph\b/i], ["temperature", /suhu|temperatur|\btemp\b/i],
    ["do", /oksigen|\bdo\b/i], ["ammonia", /amonia|ammonia|\btan\b/i], ["nitrate", /nitrat|nitrate/i],
    ["nitrite", /nitrit|nitrite/i], ["salinity", /salinitas|salinity|kadar garam/i], ["signalDbm", /sinyal|signal|rssi/i],
    ["voltage", /tegangan|volt/i], ["current", /arus|ampere/i], ["powerFactor", /faktor daya|power factor/i],
    ["power", /daya aktif|\bwatt\b|\bpower\b/i], ["energy", /meter|kwh|energi/i], ["frequently", /frekuensi|frequently|frequency|\bhz\b/i],
    ["alkali", /alkalinitas|alkali/i], ["acid", /keasaman|acid/i]];
  const metrics = rules.filter(([, regex]) => regex.test(text)).map(([metric]) => metric);
  const intent = /riwayat|kemarin|pemakaian|konsumsi|\blalu\b/i.test(text) ? "history" :
    /peramalan|ramalan|\bramal\b|forecast/i.test(text) || metrics.length > 0 && (/\blagi\b|mendatang|besok|lusa|ke depan|kedepan/i.test(text) || /prediksi|estimasi/i.test(text) && /\d\s*(?:menit|jam)\b/i.test(text)) ? "forecast" :
    /prediksi|estimasi|prediction/i.test(text) ? "prediction" : /per jam|per hari/i.test(text) ? "history" :
    /peringatan|alarm|bahaya/i.test(text) ? "alarms" : /bantuan|\bhelp\b|\bmenu\b|^halo[! .]*$/i.test(text) ? "help" :
    metrics.length || /kondisi|status/i.test(text) ? "latest" : "unknown";
  return { intent, metrics, pondIds: ponds.filter((pond) => text.toLocaleLowerCase("id").includes(pond.name.toLocaleLowerCase("id"))).map((pond) => pond.id) };
}
const clean = (text: string) => text.replace(/[\r\n\t]/g, " ").slice(0, 100);
const num = (value: number) => value.toLocaleString("id-ID", { maximumFractionDigits: 4 });
const time = (at: string) => new Date(at).toLocaleString("id-ID", { timeZone: "Asia/Jakarta", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit" }) + " WIB";
export function formatBotReply(state: OperationsState, user: AppUser, intent: BotIntent, now = Date.now(), horizonMinutes: number | null = 60) {
  const allowed = botPonds(state, user), allowedIds = new Set(allowed.map((pond) => pond.id));
  if (intent.intent === "forbidden" || intent.pondIds.some((id) => !allowedIds.has(id))) return "Saya hanya dapat menampilkan data kolam yang terhubung ke akun Petambak Anda.";
  if (!allowed.length) return "Akun Petambak Anda belum memiliki kolam yang dapat diakses. Hubungi admin untuk menghubungkan akun dengan mitra/kolam yang sesuai.";
  if (intent.intent === "history") return `Untuk grafik riwayat dan pemakaian energi per periode, buka ${siteOrigin}/dashboard. Prediksi dan peramalan juga tersedia melalui Menu atau pertanyaan langsung, misalnya: Peramalan pH untuk 1 jam lagi.`;
  if (intent.intent === "help" || intent.intent === "unknown") return BOT_HELP;
  const ponds = intent.pondIds.length ? allowed.filter((pond) => intent.pondIds.includes(pond.id)) : allowed;
  if (intent.intent === "prediction" || intent.intent === "forecast") return formatBotAnalysis(state, ponds, intent.metrics, intent.intent, now, horizonMinutes);
  const partner = state.partners.find((entry) => entry.id === user.partnerId);
  const sections = ["EBII" + (partner ? " — " + clean(partner.name) : "")];
  const metrics = intent.metrics.length ? intent.metrics : [...DASHBOARD_QUALITY_METRICS];
  let included = 0;
  for (const pond of ponds) {
    const lines = [clean(pond.name)];
    if (intent.intent === "alarms") {
      const alarms = state.alarms.filter((entry) => entry.pondId === pond.id && entry.active);
      lines.push(alarms.length ? alarms.slice(0, 8).map((entry) => `• ${clean(entry.title)} (${entry.severity === "critical" ? "Kritis" : "Peringatan"})`).join("\n") : "Tidak ada peringatan aktif yang tercatat.");
      if (alarms.length > 8) lines.push(`Ada ${alarms.length - 8} peringatan lainnya di dashboard.`);
      lines.push("Status berdasarkan catatan sistem; periksa waktu pengukuran untuk memastikan kondisi terkini.");
    } else {
      for (const metric of metrics) {
        let latest: Reading | undefined;
        for (const reading of state.readings) {
          const at = Date.parse(reading.timestamp);
          if (reading.pondId !== pond.id || !Number.isFinite(reading.values[metric]) || !Number.isFinite(at) || at > now + 120000) continue;
          if (!latest || at > Date.parse(latest.timestamp) || at === Date.parse(latest.timestamp) && Date.parse(reading.receivedAt) > Date.parse(latest.receivedAt)) latest = reading;
        }
        const definition = METRICS[metric];
        if (!latest) { lines.push(`• ${definition.label}: belum ada pengukuran.`); continue; }
        const device = state.devices.find((entry) => entry.id === latest.deviceId && entry.pondId === pond.id);
        const stale = now - Date.parse(latest.timestamp) > (device?.staleAfterSeconds ?? 900) * 1000 ||
          latest.source === "device" && (!device || !device.enabled || deviceHealth(device, now) !== "online");
        const future = Date.parse(latest.timestamp) > now + 30000;
        const range = metric === "ph" ? { min: pond.phMin, max: pond.phMax } : metric === "temperature" ? { min: pond.temperatureMin, max: pond.temperatureMax } : metric === "do" ? { min: pond.doMin, max: pond.doMax } : pond.qualityLimits?.[metric];
        const value = latest.values[metric]!;
        const status = stale ? "DATA LAMA — kondisi saat ini belum dapat dipastikan" : metric === "ammonia" && latest.nitrogen?.temporary ? "Nilai sementara aplikasi" : future ? "Waktu alat lebih maju; periksa jam alat" : range ? value < range.min || value > range.max ? "Di luar batas" : "Dalam batas" : "Batas belum ditetapkan";
        lines.push(`• ${definition.label}: ${num(value)}${definition.unit ? " " + definition.unit : ""} — ${status}${range ? ` (batas ${num(range.min)}–${num(range.max)}${definition.unit ? " " + definition.unit : ""})` : ""}`);
        lines.push(`  ${time(latest.timestamp)} · ${/simulasi/i.test(latest.note ?? "") || latest.deviceId?.startsWith("simulation-") ? "Data simulasi" : latest.source === "manual" ? "Catatan manual" : "Sensor"}`);
      }
    }
    if (sections.join("\n\n").length + lines.join("\n").length > 3500) break;
    sections.push(lines.join("\n")); included++;
  }
  if (included < ponds.length) sections.push(`Masih ada ${ponds.length - included} kolam lainnya. Sertakan nama kolam untuk melihat rinciannya.`);
  return sections.join("\n\n");
}
