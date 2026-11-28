import { randomUUID } from "node:crypto";
import type { AppUser } from "@/data/mockUsers";
import type { BotMessage } from "../whatsapp-bot";
import { botPonds, botUser, normalizeBotPhone } from "../whatsapp-bot";
import { alarmEvidence, alertNotification, dailyNotification, dailySummaryReady, notificationSettingsMenu } from "../whatsapp-notifications";
import type { WhatsAppPreferences, WhatsAppWebSettings } from "../whatsapp-notifications";
import { db, mutateState, publicUsers, readState, withTransaction, type Queryable } from "./database";
import { InputError, object, reconcile } from "./operations";
import { whatsappSecret } from "./whatsapp-config";

export const notificationDatabase = () => db();

export async function notificationPreferences(
  user: AppUser,
  now = Date.now(),
  executor?: Queryable,
): Promise<WhatsAppPreferences> {
  const conn = executor ?? (await notificationDatabase());
  const phone = normalizeBotPhone(user.phoneNumber);
  if (!phone) {
    await conn.query(
      "UPDATE whatsapp_preferences SET alerts = 0, hours = '[]', enabled_at = $1, updated_at = $2 WHERE user_id = $3",
      [now, now, user.id],
    );
    await cancelQueuedNotifications(user.id, { alerts: false, hours: [] }, conn);
    return { alerts: false, hours: [], enabledAt: now };
  }
  await conn.query(
    `INSERT INTO whatsapp_preferences(user_id, phone, enabled_at, updated_at)
     VALUES($1, $2, $3, $4)
     ON CONFLICT (user_id) DO NOTHING`,
    [user.id, phone, now, now],
  );
  const res = await conn.query<Record<string, unknown>>(
    "SELECT * FROM whatsapp_preferences WHERE user_id = $1",
    [user.id],
  );
  const row = res.rows[0];
  // A reassigned phone starts unsubscribed, even if the account ID is unchanged.
  if (row.phone !== phone) {
    await conn.query(
      "UPDATE whatsapp_preferences SET phone = $1, alerts = 0, hours = '[]', enabled_at = $2, updated_at = $3 WHERE user_id = $4",
      [phone, now, now, user.id],
    );
    await cancelQueuedNotifications(user.id, { alerts: false, hours: [] }, conn);
    return { alerts: false, hours: [], enabledAt: now };
  }
  return {
    alerts: Number(row.alerts) === 1,
    hours: JSON.parse(String(row.hours)).filter((hour: unknown) => hour === 7 || hour === 17),
    enabledAt: Number(row.enabled_at),
  };
}

async function releaseUnsentEvents(job: Record<string, unknown>, executor?: Queryable) {
  const conn = executor ?? (await notificationDatabase());
  for (const id of JSON.parse(String(job.alarm_ids)) as string[]) {
    await conn.query(
      "DELETE FROM whatsapp_alert_events WHERE user_id = $1 AND alarm_id = $2 AND created_at = $3",
      [String(job.user_id), id, Number(job.created_at)],
    );
  }
}

async function cancelQueuedNotifications(
  userId: string,
  preferences: Pick<WhatsAppPreferences, "alerts" | "hours">,
  executor?: Queryable,
) {
  const conn = executor ?? (await notificationDatabase());
  const jobsRes = await conn.query<Record<string, unknown>>(
    "SELECT * FROM whatsapp_outbox WHERE user_id = $1 AND status = 'queued'",
    [userId],
  );
  for (const job of jobsRes.rows) {
    const disabled =
      !preferences.alerts ||
      (job.kind === "summary" &&
        !preferences.hours.includes(new Date(Number(job.slot_at) + 7 * 3600000).getUTCHours()));
    if (!disabled) continue;
    const canceledRes = await conn.query<Record<string, unknown>>(
      `UPDATE whatsapp_outbox
       SET status = 'canceled', error = 'Disabled by notification preferences'
       WHERE id = $1 AND status = 'queued'
       RETURNING *`,
      [String(job.id)],
    );
    if (canceledRes.rows[0]) await releaseUnsentEvents(canceledRes.rows[0], conn);
  }
}

export async function saveNotificationPreferences(
  user: AppUser,
  input: unknown,
  now = Date.now(),
): Promise<WhatsAppPreferences> {
  const patch = object(input);
  if (
    Object.keys(patch).some((key) => key !== "alerts" && key !== "hours") ||
    !Object.keys(patch).length ||
    (Object.hasOwn(patch, "alerts") && typeof patch.alerts !== "boolean") ||
    (Object.hasOwn(patch, "hours") &&
      (!Array.isArray(patch.hours) ||
        patch.hours.length > 2 ||
        patch.hours.some((hour) => hour !== 7 && hour !== 17)))
  ) {
    throw new InputError("Pengaturan pesan tidak valid.");
  }

  return withTransaction(async (client) => {
    const previous = await notificationPreferences(user, now, client);
    const alerts = patch.alerts === undefined ? previous.alerts : (patch.alerts as boolean);
    const hours =
      patch.hours === undefined
        ? previous.hours
        : [...new Set(patch.hours as number[])].sort((a, b) => a - b);
    const users = await publicUsers(client);
    if (
      (patch.alerts === true || (patch.hours !== undefined && hours.length > 0)) &&
      botUser(users, normalizeBotPhone(user.phoneNumber) ?? "")?.id !== user.id
    ) {
      throw new InputError(
        "Nomor Petambak harus valid, unik, dan memiliki akun aktif sebelum pesan diaktifkan.",
      );
    }
    const enabledAt =
      JSON.stringify(hours) === JSON.stringify(previous.hours) && !(alerts && !previous.alerts)
        ? previous.enabledAt
        : now;
    await client.query(
      "UPDATE whatsapp_preferences SET alerts = $1, hours = $2, enabled_at = $3, updated_at = $4 WHERE user_id = $5",
      [alerts ? 1 : 0, JSON.stringify(hours), enabledAt, now, user.id],
    );
    await cancelQueuedNotifications(user.id, { alerts, hours }, client);
    return { alerts, hours, enabledAt };
  });
}

async function webNotificationUsers(actor: AppUser) {
  const users = await publicUsers();
  const current = users.find((user) => user.id === actor.id);
  if (!current || current.status !== "Aktif" || !["admin", "petambak"].includes(current.role))
    throw new InputError("Akses pengaturan pesan ditolak.", 403);
  return {
    users,
    current,
    targets: users.filter(
      (user) => user.role === "petambak" && (current.role === "admin" || user.id === current.id),
    ),
  };
}

export async function webNotificationSettings(actor: AppUser): Promise<WhatsAppWebSettings> {
  const { users, current, targets } = await webNotificationUsers(actor);
  const state = await readState();
  const recipients = await Promise.all(
    targets.map(async (user) => {
      const phone = normalizeBotPhone(user.phoneNumber);
      const allowed = phone && botUser(users, phone)?.id === user.id;
      const preferences = await notificationPreferences(user);
      return {
        userId: user.id,
        name: user.name,
        phoneNumber: user.phoneNumber,
        partnerName:
          state.partners.find((partner) => partner.id === user.partnerId)?.name ??
          "Belum terhubung mitra",
        canEnable: Boolean(allowed),
        restriction: allowed
          ? null
          : "Akun harus aktif dan nomor WhatsApp harus valid serta hanya terdaftar pada satu akun.",
        preferences: { alerts: preferences.alerts, hours: preferences.hours },
      };
    }),
  );
  return {
    canManageOthers: current.role === "admin",
    automationEnabled: process.env.EBII_WHATSAPP_AUTOMATION_ENABLED === "true",
    recipients,
  };
}

export async function updateWebNotificationSettings(actor: AppUser, input: unknown) {
  const data = object(input);
  const { current, targets } = await webNotificationUsers(actor);
  if (
    Object.keys(data).some((key) => !["userId", "alerts", "hours"].includes(key)) ||
    typeof data.userId !== "string"
  )
    throw new InputError("Pengaturan pesan tidak valid.");
  if (current.role !== "admin" && data.userId !== current.id)
    throw new InputError("Anda hanya dapat mengatur pengiriman ke nomor sendiri.", 403);
  const user = targets.find((target) => target.id === data.userId);
  if (!user) throw new InputError("Akun Petambak tidak ditemukan.", 404);
  const patch = Object.fromEntries(Object.entries(data).filter(([key]) => key !== "userId"));
  await saveNotificationPreferences(user, patch);
  return webNotificationSettings(current);
}

export async function notificationInteraction(
  user: AppUser,
  message: BotMessage,
  now = Date.now(),
) {
  const commands: Record<string, string> = {
    "pengaturan pesan": "settings",
    "aktifkan semua": "all",
    "aktifkan peringatan": "alerts-on",
    "matikan peringatan": "alerts-off",
    "ringkasan pagi": "morning",
    "ringkasan sore": "evening",
    "pagi dan sore": "both",
    "matikan ringkasan": "summary-off",
    "hentikan semua": "off",
  };
  let action: string | undefined;
  let incident: string[] | null = null;
  if (message.selection !== null) {
    if (message.selection === "ebii:notifications") action = "settings";
    else if (message.selection.startsWith("ebii:notify:")) action = message.selection.slice(12);
    else incident = /^ebii:(checked|help):([a-f0-9-]{36})$/.exec(message.selection);
  } else {
    action = message.text === "8" ? "settings" : commands[message.text.toLocaleLowerCase("id")];
    const command = /^(SUDAH DICEK|PERLU BANTUAN) ([a-f0-9-]{36})$/i.exec(message.text);
    if (command)
      incident = [command[0], command[1].toUpperCase() === "SUDAH DICEK" ? "checked" : "help", command[2]];
  }
  if (!action && !incident) return null;
  const preferences = await notificationPreferences(user, now);
  if (incident) {
    const [, type, id] = incident;
    const result = await mutateState(async (state, client) => {
      const entryRes = await client.query<Record<string, unknown>>(
        `SELECT * FROM whatsapp_outbox
         WHERE id = $1 AND user_id = $2 AND kind = 'alert' AND phone = $3
           AND created_at >= $4 AND status IN ('sending', 'sent', 'unknown')`,
        [id, user.id, message.phone!, now - 7 * 86400000],
      );
      const entry = entryRes.rows[0];
      const allowed = new Set(botPonds(state, user).map((pond) => pond.id));
      if (!entry || !allowed.has(String(entry.pond_id)))
        return "Peringatan tidak ditemukan, sudah kedaluwarsa, atau tidak lagi dapat diakses. Ketik Menu untuk melihat data terbaru.";
      const column = type === "checked" ? "checked_at" : "help_at";
      if (entry[column]) return "Tindak lanjut ini sudah tercatat. Ketik Menu untuk melihat kondisi terbaru.";
      const ids: string[] = JSON.parse(String(entry.alarm_ids));
      for (const alarm of state.alarms.filter(
        (alarm) => ids.includes(alarm.id) && alarm.pondId === entry.pond_id,
      )) {
        if (type === "checked") {
          alarm.acknowledgedAt = new Date(now).toISOString();
          alarm.acknowledgedBy = user.name;
        }
        alarm.actions.push({
          at: new Date(now).toISOString(),
          by: user.name,
          note:
            type === "checked"
              ? "Sudah diperiksa oleh Petambak melalui WhatsApp."
              : "Petambak meminta bantuan admin melalui WhatsApp.",
        });
        alarm.updatedAt = new Date(now).toISOString();
      }
      await client.query(`UPDATE whatsapp_outbox SET ${column} = $1 WHERE id = $2`, [now, id]);
      return type === "checked"
        ? "Terima kasih. Pemeriksaan Anda sudah dicatat pada detail peringatan. Status pulih tetap mengikuti pengukuran dan aturan sistem. Ketik Menu untuk melihat kondisi terbaru."
        : "Permintaan bantuan sudah dicatat pada detail peringatan di dashboard admin. Hubungi admin langsung jika mendesak. Ketik Menu untuk melihat kondisi terbaru.";
    });
    return { replyType: "text" as const, reply: { session: message.session, chatId: message.chatId, text: result } };
  }
  if (action !== "settings") {
    if (
      !["all", "alerts-on", "alerts-off", "morning", "evening", "both", "summary-off", "off"].includes(
        action!,
      )
    )
      return {
        replyType: "text" as const,
        reply: {
          session: message.session,
          chatId: message.chatId,
          text: "Pilihan pengaturan tidak dikenali. Ketik Pengaturan pesan untuk membuka daftar terbaru.",
        },
      };
    const alerts =
      action === "all" || action === "alerts-on"
        ? true
        : action === "off" || action === "alerts-off"
          ? false
          : preferences.alerts;
    const hours =
      action === "all" || action === "morning"
        ? [7]
        : action === "evening"
          ? [17]
          : action === "both"
            ? [7, 17]
            : action === "off" || action === "summary-off"
              ? []
              : preferences.hours;
    const saved = await saveNotificationPreferences(user, { alerts, hours }, now);
    return notificationSettingsMenu(message.session, message.chatId, saved, true);
  }
  return notificationSettingsMenu(message.session, message.chatId, preferences);
}

export async function dispatchWhatsappNotifications(now = Date.now()) {
  if (process.env.EBII_WHATSAPP_AUTOMATION_ENABLED !== "true") return { enabled: false, processed: 0 };
  const pool = await notificationDatabase();
  const users = await publicUsers(pool);
  const prefRes = await pool.query<{ user_id: string }>(
    "SELECT user_id FROM whatsapp_preferences WHERE alerts = 1 OR hours != '[]'",
  );
  const preferences = prefRes.rows;
  const queuedRes = await pool.query(
    "SELECT 1 FROM whatsapp_outbox WHERE status = 'queued' LIMIT 1",
  );
  if (!preferences.length && !queuedRes.rows[0]) return { enabled: true, processed: 0 };
  const session = process.env.EBII_WAHA_SESSION || "ebii_green_system";
  const base = process.env.EBII_WAHA_URL || "http://sivia-waha:3000";
  const headers = { "Content-Type": "application/json", "X-Api-Key": whatsappSecret("EBII_WAHA_API_KEY") };
  await mutateState((state) => reconcile(state, new Date(now).toISOString()));
  const state = await readState(pool);

  await withTransaction(async (client) => {
    await client.query(
      "UPDATE whatsapp_outbox SET status = 'unknown', error = 'Interrupted after claiming; not retried' WHERE status = 'sending' AND claimed_at < $1",
      [now - 300000],
    );
    const expiredRes = await client.query<Record<string, unknown>>(
      `UPDATE whatsapp_outbox
       SET status = 'canceled', error = 'Delivery window expired'
       WHERE status = 'queued' AND COALESCE(slot_at, created_at) < $1
       RETURNING *`,
      [now - 3600000],
    );
    for (const job of expiredRes.rows) await releaseUnsentEvents(job, client);
    await client.query(
      "DELETE FROM whatsapp_outbox WHERE created_at < $1 AND status != 'queued'",
      [now - 7 * 86400000],
    );
    const activeAlarmIds = state.alarms.filter((alarm) => alarm.active).map((alarm) => alarm.id);
    await client.query(
      "DELETE FROM whatsapp_alert_events WHERE created_at < $1 AND NOT (alarm_id = ANY($2::text[]))",
      [now - 7 * 86400000, activeAlarmIds],
    );
    for (const entry of preferences) {
      const user = users.find((candidate) => candidate.id === entry.user_id);
      const phone = user && normalizeBotPhone(user.phoneNumber);
      if (!user || !phone || botUser(users, phone)?.id !== user.id) continue;
      const preference = await notificationPreferences(user, now, client);
      const ponds = botPonds(state, user);
      await cancelQueuedNotifications(user.id, preference, client);
      if (!preference.alerts || !ponds.length) continue;
      for (const pond of ponds) {
        const cooldown = Math.max(5, Math.min(1440, state.settings.notificationCooldownMinutes || 30)) * 60000;
        const recentRes = await client.query(
          "SELECT id FROM whatsapp_outbox WHERE user_id = $1 AND pond_id = $2 AND kind = 'alert' AND status != 'canceled' AND created_at > $3 LIMIT 1",
          [user.id, pond.id, now - cooldown],
        );
        if (recentRes.rows[0]) continue;
        const sentEventsRes = await client.query<{ alarm_id: string }>(
          "SELECT alarm_id FROM whatsapp_alert_events WHERE user_id = $1",
          [user.id],
        );
        const sentAlarmIds = new Set(sentEventsRes.rows.map((row) => row.alarm_id));
        const alarms = state.alarms.filter(
          (alarm) =>
            alarm.pondId === pond.id &&
            alarmEvidence(state, alarm, now) &&
            !sentAlarmIds.has(alarm.id),
        );
        if (!alarms.length) continue;
        const id = randomUUID();
        await client.query(
          `INSERT INTO whatsapp_outbox(id, event_key, kind, user_id, phone, pond_id, alarm_ids, created_at)
           VALUES($1, $2, 'alert', $3, $4, $5, $6, $7)`,
          [id, "alert:" + id, user.id, phone, pond.id, JSON.stringify(alarms.map((alarm) => alarm.id)), now],
        );
        for (const alarm of alarms) {
          await client.query(
            "INSERT INTO whatsapp_alert_events(user_id, alarm_id, created_at) VALUES($1, $2, $3)",
            [user.id, alarm.id, now],
          );
        }
      }
      const day = new Date(now + 7 * 3600000).toISOString().slice(0, 10);
      for (const hour of preference.hours) {
        const slot = Date.parse(`${day}T${String(hour).padStart(2, "0")}:00:00+07:00`);
        if (now < slot || now >= slot + 3600000 || preference.enabledAt > slot) continue;
        const ready = dailySummaryReady(state, user, now);
        await client.query(
          `INSERT INTO whatsapp_outbox(id, event_key, kind, user_id, phone, slot_at, created_at, status, error)
           VALUES($1, $2, 'summary', $3, $4, $5, $6, $7, $8)
           ON CONFLICT (event_key) DO NOTHING`,
          [
            randomUUID(),
            `summary:${user.id}:${day}:${hour}`,
            user.id,
            phone,
            slot,
            now,
            ready ? "queued" : "canceled",
            ready ? null : "Summary skipped: pond offline or data not fresh",
          ],
        );
        if (!ready) {
          await client.query(
            "UPDATE whatsapp_outbox SET status = 'canceled', error = 'Summary skipped: pond offline or data not fresh' WHERE user_id = $1 AND kind = 'summary' AND status = 'queued'",
            [user.id],
          );
        }
      }
    }
  });

  const pendingRes = await pool.query<{ id: string }>(
    "SELECT id FROM whatsapp_outbox WHERE status = 'queued' ORDER BY CASE kind WHEN 'alert' THEN 0 ELSE 1 END, created_at, id LIMIT 2",
  );
  const pending = pendingRes.rows;
  if (!pending.length) return { enabled: true, processed: 0 };
  try {
    const response = await fetch(`${base}/api/sessions/${encodeURIComponent(session)}`, {
      headers,
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok || (await response.json()).status !== "WORKING")
      return { enabled: true, gateway: "not_ready", processed: 0 };
  } catch {
    return { enabled: true, gateway: "unreachable", processed: 0 };
  }
  const counts = { processed: 0, sent: 0, failed: 0, unknown: 0, canceled: 0 };
  for (const pendingJob of pending) {
    const claimed = await pool.query<Record<string, unknown>>(
      "UPDATE whatsapp_outbox SET status = 'sending', claimed_at = $1 WHERE id = $2 AND status = 'queued' RETURNING *",
      [now, String(pendingJob.id)],
    );
    const job = claimed.rows[0];
    if (!job) continue;
    counts.processed++;
    const [currentUsers, current] = await Promise.all([publicUsers(pool), readState(pool)]);
    const user = botUser(currentUsers, String(job.phone));
    const preference = user && (await notificationPreferences(user, now, pool));
    const ponds = user ? botPonds(current, user) : [];
    const alarms = current.alarms.filter(
      (alarm) =>
        alarm.pondId === job.pond_id &&
        (JSON.parse(String(job.alarm_ids)) as string[]).includes(alarm.id) &&
        alarmEvidence(current, alarm, now),
    );
    const summaryReady = job.kind !== "summary" || Boolean(user && dailySummaryReady(current, user, now));
    const valid =
      user?.id === job.user_id &&
      preference?.alerts &&
      ponds.length &&
      summaryReady &&
      (job.kind === "alert"
        ? ponds.some((pond) => pond.id === job.pond_id) &&
          alarms.length &&
          now - Number(job.created_at) < 3600000
        : preference.hours.includes(new Date(Number(job.slot_at) + 7 * 3600000).getUTCHours()) &&
          now - Number(job.slot_at) < 3600000 &&
          preference.enabledAt <= Number(job.slot_at));
    if (!valid) {
      await pool.query(
        "UPDATE whatsapp_outbox SET status = 'canceled', error = $1 WHERE id = $2",
        [
          !summaryReady
            ? "Summary skipped: pond offline or data not fresh"
            : "Expired, recovered, unsubscribed, or access revoked",
          String(job.id),
        ],
      );
      await releaseUnsentEvents(job, pool);
      counts.canceled++;
      continue;
    }
    const chatId = job.phone + "@c.us";
    const payload =
      job.kind === "alert"
        ? alertNotification(current, user!, alarms, String(job.id), session, chatId, now)
        : {
            replyType: "text" as const,
            reply: { session, chatId, text: dailyNotification(current, user!, now) },
          };
    let status: "sent" | "failed" | "unknown" = "unknown",
      gatewayId: string | null = null,
      error: string | null = null;
    try {
      const send = (path: string, body: unknown) =>
        fetch(`${base}/api/${path}`, {
          method: "POST",
          headers,
          body: JSON.stringify(body),
          cache: "no-store",
          signal: AbortSignal.timeout(12000),
        });
      let response = await send(payload.replyType === "list" ? "sendList" : "sendText", payload.reply);
      if (payload.replyType === "list" && [400, 404, 405, 422, 501].includes(response.status)) {
        const [latestUsers, latestState] = await Promise.all([publicUsers(pool), readState(pool)]);
        const latestUser = botUser(latestUsers, String(job.phone));
        if (
          !latestUser ||
          latestUser.id !== job.user_id ||
          !(await notificationPreferences(latestUser, now, pool)).alerts ||
          !botPonds(latestState, latestUser).some((pond) => pond.id === job.pond_id) ||
          !latestState.alarms.some(
            (alarm) =>
              alarms.some((original) => original.id === alarm.id) &&
              alarmEvidence(latestState, alarm, now),
          )
        ) {
          await pool.query(
            "UPDATE whatsapp_outbox SET status = 'canceled', error = 'Access or subscription changed before fallback' WHERE id = $1 AND status = 'sending'",
            [String(job.id)],
          );
          await releaseUnsentEvents(job, pool);
          counts.canceled++;
          continue;
        }
        response = await send("sendText", payload.fallbackReply);
      }
      if (!response.ok) {
        status = "failed";
        error = `Gateway HTTP ${response.status}`;
      } else {
        const receipt = await response.json();
        gatewayId =
          typeof receipt.id === "string" && receipt.id
            ? receipt.id
            : typeof receipt.key?.id === "string" && receipt.key.id
              ? receipt.key.id
              : null;
        status = gatewayId ? "sent" : "unknown";
        if (!gatewayId) error = "Gateway accepted without a message ID";
      }
    } catch {
      error = "Transport or response uncertain; not retried";
    }
    await pool.query(
      "UPDATE whatsapp_outbox SET status = $1, gateway_id = $2, error = $3 WHERE id = $4 AND status = 'sending'",
      [status, gatewayId?.slice(0, 300) ?? null, error, String(job.id)],
    );
    counts[status]++;
  }
  return { enabled: true, ...counts };
}
