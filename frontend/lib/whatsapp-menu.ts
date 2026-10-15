import type { BotIntent, BotMessage } from "./whatsapp-bot";

export const BOT_MENU_OPTIONS = [
  { id: "water", title: "Kondisi air", description: "Suhu, pH, DO, dan salinitas terbaru", intent: "latest", metrics: ["temperature", "ph", "do", "salinity"] },
  { id: "nitrogen", title: "Senyawa nitrogen", description: "Amonia, nitrat, dan nitrit terbaru", intent: "latest", metrics: ["ammonia", "nitrate", "nitrite"] },
  { id: "electricity", title: "Listrik dan energi", description: "Tegangan, arus, daya, meter kWh, faktor daya, dan Hz", intent: "latest", metrics: ["voltage", "current", "power", "energy", "powerFactor", "frequently"] },
  { id: "signal", title: "Sinyal alat", description: "Kekuatan sinyal logger dalam dBm", intent: "latest", metrics: ["signalDbm"] },
  { id: "alarms", title: "Peringatan kolam", description: "Peringatan aktif pada kolam Anda", intent: "alarms", metrics: [] },
  { id: "dashboard", title: "Buka dashboard", description: "Grafik, riwayat, energi, dan fitur AI di website", intent: "history", metrics: [] },
  { id: "help", title: "Bantuan", description: "Cara memakai menu dan bertanya kepada chatbot", intent: "help", metrics: [] },
  { id: "notifications", title: "Pengaturan pesan", description: "Atur peringatan otomatis dan jadwal ringkasan", intent: "help", metrics: [] },
  { id: "prediction", title: "Prediksi saat ini", description: "Estimasi sampel terbaru, galat, dan dasar pemeriksaan", intent: "prediction", metrics: [] },
  { id: "forecast", title: "Peramalan 1 jam", description: "Proyeksi kondisi air 60 menit ke depan dan galat validasi", intent: "forecast", metrics: [] },
] as const;
type MenuAction = "menu" | "invalid" | typeof BOT_MENU_OPTIONS[number]["id"];
export function botMenuAction(message: Pick<BotMessage, "text" | "selection">): MenuAction | null {
  if (message.selection !== null) return BOT_MENU_OPTIONS.find((option) => message.selection === "ebii:" + option.id)?.id ?? "invalid";
  if (/^\/?menu$/i.test(message.text)) return "menu";
  if (/^(?:[1-9]|10)$/.test(message.text)) return BOT_MENU_OPTIONS[Number(message.text) - 1].id;
  return null;
}
export function botMenuIntent(action: MenuAction): BotIntent | null {
  const option = BOT_MENU_OPTIONS.find((entry) => entry.id === action);
  return option ? { intent: option.intent, metrics: [...option.metrics], pondIds: [] } : null;
}
export function buildBotMenu(session: string, chatId: string) {
  const options = BOT_MENU_OPTIONS.map((option, index) => `${index + 1}. ${option.title}`).join("\n");
  return {
    replyType: "list" as const,
    reply: { session, chatId, message: {
      title: "Menu Petambak EBII",
      description: "Pilih layanan untuk kolam yang terhubung ke akun Anda. Anda juga bisa membalas angka 1–10.",
      footer: "Pertanyaan bebas tetap bisa diketik langsung.", button: "Pilih layanan",
      sections: [{ title: "Informasi kolam Anda", rows: BOT_MENU_OPTIONS.map((option, index) => ({ title: `${index + 1}. ${option.title}`, rowId: "ebii:" + option.id, description: option.description })) }],
    } },
    fallbackReply: { session, chatId, text: `Menu Petambak EBII\n\n${options}\n\nBalas angka 1–10 untuk memilih. Data hanya untuk kolam yang terhubung ke akun Anda. Anda juga tetap bisa mengetik pertanyaan langsung.` },
  };
}
export const BOT_MENU_HINT = "\n\nKetik Menu untuk pilihan lainnya, atau tulis pertanyaan langsung.";
