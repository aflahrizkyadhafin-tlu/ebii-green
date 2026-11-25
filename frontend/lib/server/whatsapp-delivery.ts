import type { AppUser } from "@/data/mockUsers";
import type { OperationsState } from "../operations-types";
import type { WhatsAppDelivery, WhatsAppDeliveryContext } from "../whatsapp-delivery";
import { botPonds, botUser, normalizeBotPhone } from "../whatsapp-bot";
import { canAccessPond } from "../pond-access";
import { db, publicUsers } from "./database";

export function whatsappDeliverySnapshot(actor: AppUser, state: OperationsState, now = Date.now()) {
  const database = db(), users = publicUsers(), allowed = new Set(state.ponds.filter((pond) => canAccessPond(actor, pond)).map((pond) => pond.id));
  const hasTable = (name: string) => Boolean(database.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(name));
  const context: WhatsAppDeliveryContext = { enabled: process.env.EBII_WHATSAPP_AUTOMATION_ENABLED === "true", recipients: [] };
  const preferences = hasTable("whatsapp_preferences") ? database.prepare("SELECT user_id,phone,alerts FROM whatsapp_preferences").all() : [];
  for (const user of users) {
    const phone = normalizeBotPhone(user.phoneNumber);
    if (!phone || botUser(users, phone)?.id !== user.id || actor.role !== "admin" && user.id !== actor.id) continue;
    const pondIds = botPonds(state, user).map((pond) => pond.id).filter((id) => allowed.has(id));
    if (pondIds.length) context.recipients.push({ userId: user.id, pondIds, alerts: preferences.some((row) => row.user_id === user.id && row.phone === phone && row.alerts === 1) });
  }
  const notifications: WhatsAppDelivery[] = [];
  const cutoff = now - 7 * 86400000;
  const rows = !hasTable("whatsapp_outbox") ? [] : actor.role === "admin" ? database.prepare("SELECT * FROM whatsapp_outbox WHERE created_at>=? AND created_at<=? ORDER BY created_at DESC,id").all(cutoff, now) :
    database.prepare("SELECT * FROM whatsapp_outbox WHERE user_id=? AND phone=? AND created_at>=? AND created_at<=? ORDER BY created_at DESC,id").all(actor.id, normalizeBotPhone(actor.phoneNumber) ?? "", cutoff, now);
  for (const row of rows) {
    const user = users.find((entry) => entry.id === row.user_id);
    const pondIds = row.kind === "alert" ? [String(row.pond_id)].filter((id) => allowed.has(id)) :
      user ? botPonds(state, user).map((pond) => pond.id).filter((id) => allowed.has(id)) : [];
    if (!pondIds.length || !["queued", "sending", "sent", "failed", "unknown", "canceled"].includes(String(row.status))) continue;
    notifications.push({ id: String(row.id), kind: row.kind as WhatsAppDelivery["kind"], userId: String(row.user_id), recipientName: user?.name ?? "Akun tidak aktif", phoneNumber: String(row.phone), pondIds,
      alarmIds: JSON.parse(String(row.alarm_ids)).filter((id: string) => state.alarms.some((alarm) => alarm.id === id && pondIds.includes(alarm.pondId))),
      status: row.status === "sent" && !row.gateway_id ? "unknown" : row.status as WhatsAppDelivery["status"], createdAt: new Date(Number(row.created_at)).toISOString(),
      claimedAt: row.claimed_at ? new Date(Number(row.claimed_at)).toISOString() : undefined, gatewayId: row.gateway_id ? String(row.gateway_id) : undefined,
      error: row.error ? String(row.error) : undefined, checkedAt: row.checked_at ? new Date(Number(row.checked_at)).toISOString() : undefined, helpAt: row.help_at ? new Date(Number(row.help_at)).toISOString() : undefined });
  }
  return { notifications, whatsapp: context };
}
