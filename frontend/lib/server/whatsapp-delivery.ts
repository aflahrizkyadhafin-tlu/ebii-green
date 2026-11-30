import type { AppUser } from "@/data/mockUsers";
import type { OperationsState } from "../operations-types";
import type { WhatsAppDelivery, WhatsAppDeliveryContext } from "../whatsapp-delivery";
import { botPonds, botUser, normalizeBotPhone } from "../whatsapp-bot";
import { canAccessPond } from "../pond-access";
import { db, publicUsers } from "./database";

export async function whatsappDeliverySnapshot(actor: AppUser, state: OperationsState, now = Date.now()) {
  const [pool, users] = await Promise.all([db(), publicUsers()]);
  const allowed = new Set(state.ponds.filter((pond) => canAccessPond(actor, pond)).map((pond) => pond.id));
  const context: WhatsAppDeliveryContext = { enabled: process.env.EBII_WHATSAPP_AUTOMATION_ENABLED === "true", recipients: [] };
  const prefRes = await pool.query<{ user_id: string; phone: string; alerts: number }>(
    "SELECT user_id, phone, alerts FROM whatsapp_preferences",
  );
  const preferences = prefRes.rows;
  for (const user of users) {
    const phone = normalizeBotPhone(user.phoneNumber);
    if (!phone || botUser(users, phone)?.id !== user.id || (actor.role !== "admin" && user.id !== actor.id)) continue;
    const pondIds = botPonds(state, user).map((pond) => pond.id).filter((id) => allowed.has(id));
    if (pondIds.length) {
      context.recipients.push({
        userId: user.id,
        pondIds,
        alerts: preferences.some((row) => row.user_id === user.id && row.phone === phone && Number(row.alerts) === 1),
      });
    }
  }
  const notifications: WhatsAppDelivery[] = [];
  const cutoff = now - 7 * 86400000;
  const outboxRes = actor.role === "admin"
    ? await pool.query<Record<string, unknown>>(
        "SELECT * FROM whatsapp_outbox WHERE created_at >= $1 AND created_at <= $2 ORDER BY created_at DESC, id",
        [cutoff, now],
      )
    : await pool.query<Record<string, unknown>>(
        "SELECT * FROM whatsapp_outbox WHERE user_id = $1 AND phone = $2 AND created_at >= $3 AND created_at <= $4 ORDER BY created_at DESC, id",
        [actor.id, normalizeBotPhone(actor.phoneNumber) ?? "", cutoff, now],
      );
  for (const row of outboxRes.rows) {
    const user = users.find((entry) => entry.id === row.user_id);
    const pondIds = row.kind === "alert"
      ? [String(row.pond_id)].filter((id) => allowed.has(id))
      : user
        ? botPonds(state, user).map((pond) => pond.id).filter((id) => allowed.has(id))
        : [];
    if (!pondIds.length || !["queued", "sending", "sent", "failed", "unknown", "canceled"].includes(String(row.status))) continue;
    notifications.push({
      id: String(row.id),
      kind: row.kind as WhatsAppDelivery["kind"],
      userId: String(row.user_id),
      recipientName: user?.name ?? "Akun tidak aktif",
      phoneNumber: String(row.phone),
      pondIds,
      alarmIds: JSON.parse(String(row.alarm_ids)).filter((id: string) =>
        state.alarms.some((alarm) => alarm.id === id && pondIds.includes(alarm.pondId)),
      ),
      status: row.status === "sent" && !row.gateway_id ? "unknown" : (row.status as WhatsAppDelivery["status"]),
      createdAt: new Date(Number(row.created_at)).toISOString(),
      claimedAt: row.claimed_at ? new Date(Number(row.claimed_at)).toISOString() : undefined,
      gatewayId: row.gateway_id ? String(row.gateway_id) : undefined,
      error: row.error ? String(row.error) : undefined,
      checkedAt: row.checked_at ? new Date(Number(row.checked_at)).toISOString() : undefined,
      helpAt: row.help_at ? new Date(Number(row.help_at)).toISOString() : undefined,
    });
  }
  return { notifications, whatsapp: context };
}
