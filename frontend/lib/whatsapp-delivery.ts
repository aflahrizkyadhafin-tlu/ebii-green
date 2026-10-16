import type { Alarm } from "./operations-types";

export type WhatsAppDelivery = {
  id: string; kind: "alert" | "summary"; userId: string; recipientName: string; phoneNumber: string;
  pondIds: string[]; alarmIds: string[]; status: "queued" | "sending" | "sent" | "failed" | "unknown" | "canceled";
  createdAt: string; claimedAt?: string; gatewayId?: string; error?: string; checkedAt?: string; helpAt?: string;
};
export type WhatsAppDeliveryContext = {
  enabled: boolean;
  recipients: { userId: string; pondIds: string[]; alerts: boolean }[];
};
export const WHATSAPP_DELIVERY_LABELS: Record<WhatsAppDelivery["status"], string> = {
  queued: "Menunggu pengiriman", sending: "Sedang dikirim", sent: "Diterima WhatsApp", failed: "Gagal dikirim", unknown: "Hasil belum pasti", canceled: "Dibatalkan",
};
export function alarmWhatsAppDelivery(alarm: Alarm, notifications: WhatsAppDelivery[], context: WhatsAppDeliveryContext) {
  const latest = new Map<string, WhatsAppDelivery>();
  for (const job of notifications.filter((entry) => entry.kind === "alert" && entry.alarmIds.includes(alarm.id)).sort((a, b) => b.createdAt.localeCompare(a.createdAt)))
    if (!latest.has(job.userId)) latest.set(job.userId, job);
  const jobs = [...latest.values()], counts = new Map<WhatsAppDelivery["status"], number>();
  for (const job of jobs) counts.set(job.status, (counts.get(job.status) ?? 0) + 1);
  if (jobs.length) return { label: [...counts].map(([status, count]) => `${jobs.length > 1 ? count + " " : ""}${WHATSAPP_DELIVERY_LABELS[status]}`).join(" · "),
    good: jobs.every((job) => job.status === "sent"), danger: jobs.some((job) => job.status === "failed" || job.status === "unknown") };
  const recipients = context.recipients.filter((recipient) => recipient.pondIds.includes(alarm.pondId));
  return { label: !alarm.active ? "Tidak ada catatan pengiriman" : !context.enabled ? "Pengiriman otomatis nonaktif" :
    !recipients.length ? "Belum ada penerima aktif" : recipients.some((recipient) => recipient.alerts) ? "Menunggu evaluasi pengiriman" : "Peringatan WhatsApp nonaktif", good: false, danger: false };
}
export function whatsappDeliveryNote(job: WhatsAppDelivery) {
  if (job.status === "sent") return job.gatewayId ? `ID pesan: ${job.gatewayId}` : "Permintaan diterima gateway WhatsApp.";
  if (job.status === "unknown") return "Hasil pengiriman belum dapat dipastikan; tidak diulang otomatis untuk menghindari pesan ganda.";
  if (job.status === "failed") return job.error?.startsWith("Gateway HTTP ") ? `WhatsApp menolak pengiriman (HTTP ${job.error.slice(13)}).` : "Pengiriman gagal. Periksa layanan WhatsApp.";
  if (job.status === "canceled") return job.error === "Disabled by notification preferences" ? "Penerima mematikan pengiriman pesan ini." :
    job.error === "Summary skipped: pond offline or data not fresh" ? "Ringkasan dilewati karena perangkat offline, monitoring nonaktif, atau data air belum segar dan lengkap." :
    job.error === "Delivery window expired" ? "Jendela waktu pengiriman telah berakhir." : "Dibatalkan karena kondisi pulih, pilihan penerima berubah, atau akses sudah tidak berlaku.";
  return job.status === "sending" ? "Bot sedang memproses pesan." : "Menunggu jadwal bot dan koneksi WhatsApp.";
}
