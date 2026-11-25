import { randomUUID } from "node:crypto";
import type { AppUser } from "@/data/mockUsers";
import type { BotMessage } from "../whatsapp-bot";
import { botPonds, botUser, normalizeBotPhone } from "../whatsapp-bot";
import { alarmEvidence, alertNotification, dailyNotification, dailySummaryReady, notificationSettingsMenu } from "../whatsapp-notifications";
import type { WhatsAppPreferences, WhatsAppWebSettings } from "../whatsapp-notifications";
import { db, mutateState, publicUsers, readState } from "./database";
import { InputError, object, reconcile } from "./operations";
import { whatsappSecret } from "./whatsapp-config";

export function notificationDatabase() {
  const database = db();
  database.exec(`CREATE TABLE IF NOT EXISTS whatsapp_preferences(user_id TEXT PRIMARY KEY,phone TEXT NOT NULL,alerts INTEGER NOT NULL DEFAULT 0,hours TEXT NOT NULL DEFAULT '[]',enabled_at INTEGER NOT NULL,updated_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS whatsapp_outbox(id TEXT PRIMARY KEY,event_key TEXT UNIQUE NOT NULL,kind TEXT NOT NULL,user_id TEXT NOT NULL,phone TEXT NOT NULL,pond_id TEXT,alarm_ids TEXT NOT NULL DEFAULT '[]',slot_at INTEGER,status TEXT NOT NULL DEFAULT 'queued',created_at INTEGER NOT NULL,claimed_at INTEGER,gateway_id TEXT,error TEXT,checked_at INTEGER,help_at INTEGER);
    CREATE INDEX IF NOT EXISTS whatsapp_outbox_pending ON whatsapp_outbox(status,created_at);
    CREATE INDEX IF NOT EXISTS whatsapp_outbox_user_pond ON whatsapp_outbox(user_id,pond_id,created_at);
    CREATE TABLE IF NOT EXISTS whatsapp_alert_events(user_id TEXT NOT NULL,alarm_id TEXT NOT NULL,created_at INTEGER NOT NULL,PRIMARY KEY(user_id,alarm_id));`);
  return database;
}
export function notificationPreferences(user: AppUser, now = Date.now()): WhatsAppPreferences {
  const database = notificationDatabase(), phone = normalizeBotPhone(user.phoneNumber);
  if (!phone) {
    database.prepare("UPDATE whatsapp_preferences SET alerts=0,hours='[]',enabled_at=?,updated_at=? WHERE user_id=?").run(now, now, user.id);
    cancelQueuedNotifications(user.id, { alerts: false, hours: [] });
    return { alerts: false, hours: [], enabledAt: now };
  }
  database.prepare("INSERT OR IGNORE INTO whatsapp_preferences(user_id,phone,enabled_at,updated_at) VALUES(?,?,?,?)").run(user.id, phone, now, now);
  const row = database.prepare("SELECT * FROM whatsapp_preferences WHERE user_id=?").get(user.id)!;
  // A reassigned phone starts unsubscribed, even if the account ID is unchanged.
  if (row.phone !== phone) {
    database.prepare("UPDATE whatsapp_preferences SET phone=?,alerts=0,hours='[]',enabled_at=?,updated_at=? WHERE user_id=?").run(phone, now, now, user.id);
    cancelQueuedNotifications(user.id, { alerts: false, hours: [] });
    return { alerts: false, hours: [], enabledAt: now };
  }
  return { alerts: row.alerts === 1, hours: JSON.parse(row.hours as string).filter((hour: unknown) => hour === 7 || hour === 17), enabledAt: Number(row.enabled_at) };
}
function releaseUnsentEvents(job: Record<string, unknown>) {
  for (const id of JSON.parse(job.alarm_ids as string) as string[]) notificationDatabase().prepare("DELETE FROM whatsapp_alert_events WHERE user_id=? AND alarm_id=? AND created_at=?").run(String(job.user_id), id, Number(job.created_at));
}
function cancelQueuedNotifications(userId: string, preferences: Pick<WhatsAppPreferences, "alerts" | "hours">) {
  const database = notificationDatabase();
  const jobs = database.prepare("SELECT * FROM whatsapp_outbox WHERE user_id=? AND status='queued'").all(userId);
  for (const job of jobs) {
    const disabled = !preferences.alerts || job.kind === "summary" && !preferences.hours.includes(new Date(Number(job.slot_at) + 7 * 3600000).getUTCHours());
    if (!disabled) continue;
    const canceled = database.prepare("UPDATE whatsapp_outbox SET status='canceled',error='Disabled by notification preferences' WHERE id=? AND status='queued' RETURNING *").get(String(job.id));
    if (canceled) releaseUnsentEvents(canceled);
  }
}
export function saveNotificationPreferences(user: AppUser, input: unknown, now = Date.now()): WhatsAppPreferences {
  const patch = object(input);
  if (Object.keys(patch).some((key) => key !== "alerts" && key !== "hours") || !Object.keys(patch).length ||
    Object.hasOwn(patch, "alerts") && typeof patch.alerts !== "boolean" ||
    Object.hasOwn(patch, "hours") && (!Array.isArray(patch.hours) || patch.hours.length > 2 || patch.hours.some((hour) => hour !== 7 && hour !== 17))) throw new InputError("Pengaturan pesan tidak valid.");
  const database = notificationDatabase();
  database.exec("BEGIN IMMEDIATE");
  try {
    const previous = notificationPreferences(user, now);
    const alerts = patch.alerts === undefined ? previous.alerts : patch.alerts as boolean;
    const hours = patch.hours === undefined ? previous.hours : [...new Set(patch.hours as number[])].sort((a, b) => a - b);
    if ((patch.alerts === true || patch.hours !== undefined && hours.length > 0) && botUser(publicUsers(), normalizeBotPhone(user.phoneNumber) ?? "")?.id !== user.id) throw new InputError("Nomor Petambak harus valid, unik, dan memiliki akun aktif sebelum pesan diaktifkan.");
    const enabledAt = JSON.stringify(hours) === JSON.stringify(previous.hours) && !(alerts && !previous.alerts) ? previous.enabledAt : now;
    database.prepare("UPDATE whatsapp_preferences SET alerts=?,hours=?,enabled_at=?,updated_at=? WHERE user_id=?").run(alerts ? 1 : 0, JSON.stringify(hours), enabledAt, now, user.id);
    cancelQueuedNotifications(user.id, { alerts, hours });
    database.exec("COMMIT");
    return { alerts, hours, enabledAt };
  } catch (error) { database.exec("ROLLBACK"); throw error; }
}
function webNotificationUsers(actor: AppUser) {
  const users = publicUsers(), current = users.find((user) => user.id === actor.id);
  if (!current || current.status !== "Aktif" || !["admin", "petambak"].includes(current.role)) throw new InputError("Akses pengaturan pesan ditolak.", 403);
  return { users, current, targets: users.filter((user) => user.role === "petambak" && (current.role === "admin" || user.id === current.id)) };
}
export function webNotificationSettings(actor: AppUser): WhatsAppWebSettings {
  const { users, current, targets } = webNotificationUsers(actor), state = readState();
  return { canManageOthers: current.role === "admin", automationEnabled: process.env.EBII_WHATSAPP_AUTOMATION_ENABLED === "true", recipients: targets.map((user) => {
    const phone = normalizeBotPhone(user.phoneNumber), allowed = phone && botUser(users, phone)?.id === user.id;
    const preferences = notificationPreferences(user);
    return { userId: user.id, name: user.name, phoneNumber: user.phoneNumber, partnerName: state.partners.find((partner) => partner.id === user.partnerId)?.name ?? "Belum terhubung mitra", canEnable: Boolean(allowed),
      restriction: allowed ? null : "Akun harus aktif dan nomor WhatsApp harus valid serta hanya terdaftar pada satu akun.", preferences: { alerts: preferences.alerts, hours: preferences.hours } };
  }) };
}
export function updateWebNotificationSettings(actor: AppUser, input: unknown) {
  const data = object(input), { current, targets } = webNotificationUsers(actor);
  if (Object.keys(data).some((key) => !["userId", "alerts", "hours"].includes(key)) || typeof data.userId !== "string") throw new InputError("Pengaturan pesan tidak valid.");
  if (current.role !== "admin" && data.userId !== current.id) throw new InputError("Anda hanya dapat mengatur pengiriman ke nomor sendiri.", 403);
  const user = targets.find((target) => target.id === data.userId);
  if (!user) throw new InputError("Akun Petambak tidak ditemukan.", 404);
  const patch = Object.fromEntries(Object.entries(data).filter(([key]) => key !== "userId"));
  saveNotificationPreferences(user, patch);
  return webNotificationSettings(current);
}
export function notificationInteraction(user: AppUser, message: BotMessage, now = Date.now()) {
  const commands: Record<string, string> = { "pengaturan pesan": "settings", "aktifkan semua": "all", "aktifkan peringatan": "alerts-on", "matikan peringatan": "alerts-off", "ringkasan pagi": "morning", "ringkasan sore": "evening", "pagi dan sore": "both", "matikan ringkasan": "summary-off", "hentikan semua": "off" };
  let action: string | undefined;
  let incident: string[] | null = null;
  if (message.selection !== null) {
    if (message.selection === "ebii:notifications") action = "settings";
    else if (message.selection.startsWith("ebii:notify:")) action = message.selection.slice(12);
    else incident = /^ebii:(checked|help):([a-f0-9-]{36})$/.exec(message.selection);
  } else {
    action = message.text === "8" ? "settings" : commands[message.text.toLocaleLowerCase("id")];
    const command = /^(SUDAH DICEK|PERLU BANTUAN) ([a-f0-9-]{36})$/i.exec(message.text);
    if (command) incident = [command[0], command[1].toUpperCase() === "SUDAH DICEK" ? "checked" : "help", command[2]];
  }
  if (!action && !incident) return null;
  const preferences = notificationPreferences(user, now), database = notificationDatabase();
  if (incident) {
    const [, type, id] = incident;
    const result = mutateState((state) => {
      const entry = database.prepare("SELECT * FROM whatsapp_outbox WHERE id=? AND user_id=? AND kind='alert' AND phone=? AND created_at>=? AND status IN ('sending','sent','unknown')").get(id, user.id, message.phone!, now - 7 * 86400000);
      const allowed = new Set(botPonds(state, user).map((pond) => pond.id));
      if (!entry || !allowed.has(entry.pond_id as string)) return "Peringatan tidak ditemukan, sudah kedaluwarsa, atau tidak lagi dapat diakses. Ketik Menu untuk melihat data terbaru.";
      const column = type === "checked" ? "checked_at" : "help_at";
      if (entry[column]) return "Tindak lanjut ini sudah tercatat. Ketik Menu untuk melihat kondisi terbaru.";
      const ids: string[] = JSON.parse(entry.alarm_ids as string);
      for (const alarm of state.alarms.filter((alarm) => ids.includes(alarm.id) && alarm.pondId === entry.pond_id)) {
        if (type === "checked") { alarm.acknowledgedAt = new Date(now).toISOString(); alarm.acknowledgedBy = user.name; }
        alarm.actions.push({ at: new Date(now).toISOString(), by: user.name, note: type === "checked" ? "Sudah diperiksa oleh Petambak melalui WhatsApp." : "Petambak meminta bantuan admin melalui WhatsApp." });
        alarm.updatedAt = new Date(now).toISOString();
      }
      database.prepare(`UPDATE whatsapp_outbox SET ${column}=? WHERE id=?`).run(now, id);
      return type === "checked" ? "Terima kasih. Pemeriksaan Anda sudah dicatat pada detail peringatan. Status pulih tetap mengikuti pengukuran dan aturan sistem. Ketik Menu untuk melihat kondisi terbaru." : "Permintaan bantuan sudah dicatat pada detail peringatan di dashboard admin. Hubungi admin langsung jika mendesak. Ketik Menu untuk melihat kondisi terbaru.";
    });
    return { replyType: "text" as const, reply: { session: message.session, chatId: message.chatId, text: result } };
  }
  if (action !== "settings") {
    if (!["all", "alerts-on", "alerts-off", "morning", "evening", "both", "summary-off", "off"].includes(action!)) return { replyType: "text" as const, reply: { session: message.session, chatId: message.chatId, text: "Pilihan pengaturan tidak dikenali. Ketik Pengaturan pesan untuk membuka daftar terbaru." } };
    const alerts = action === "all" || action === "alerts-on" ? true : action === "off" || action === "alerts-off" ? false : preferences.alerts;
    const hours = action === "all" || action === "morning" ? [7] : action === "evening" ? [17] : action === "both" ? [7, 17] : action === "off" || action === "summary-off" ? [] : preferences.hours;
    const saved = saveNotificationPreferences(user, { alerts, hours }, now);
    return notificationSettingsMenu(message.session, message.chatId, saved, true);
  }
  return notificationSettingsMenu(message.session, message.chatId, preferences);
}

export async function dispatchWhatsappNotifications(now = Date.now()) {
  if (process.env.EBII_WHATSAPP_AUTOMATION_ENABLED !== "true") return { enabled: false, processed: 0 };
  const database = notificationDatabase(), users = publicUsers();
  const preferences = database.prepare("SELECT user_id FROM whatsapp_preferences WHERE alerts=1 OR hours!='[]'").all();
  if (!preferences.length && !database.prepare("SELECT 1 FROM whatsapp_outbox WHERE status='queued' LIMIT 1").get()) return { enabled: true, processed: 0 };
  const session = process.env.EBII_WAHA_SESSION || "ebii_green_system", base = process.env.EBII_WAHA_URL || "http://sivia-waha:3000";
  const headers = { "Content-Type": "application/json", "X-Api-Key": whatsappSecret("EBII_WAHA_API_KEY") };
  mutateState((state) => reconcile(state, new Date(now).toISOString()));
  const state = readState();
  database.exec("BEGIN IMMEDIATE");
  try {
    database.prepare("UPDATE whatsapp_outbox SET status='unknown',error='Interrupted after claiming; not retried' WHERE status='sending' AND claimed_at<?").run(now - 300000);
    const expired = database.prepare("UPDATE whatsapp_outbox SET status='canceled',error='Delivery window expired' WHERE status='queued' AND COALESCE(slot_at,created_at)<? RETURNING *").all(now - 3600000);
    for (const job of expired) releaseUnsentEvents(job);
    database.prepare("DELETE FROM whatsapp_outbox WHERE created_at<? AND status!='queued'").run(now - 7 * 86400000);
    database.prepare("DELETE FROM whatsapp_alert_events WHERE created_at<? AND alarm_id NOT IN (SELECT value FROM json_each(?))").run(now - 7 * 86400000, JSON.stringify(state.alarms.filter((alarm) => alarm.active).map((alarm) => alarm.id)));
    for (const entry of preferences) {
      const user = users.find((candidate) => candidate.id === entry.user_id), phone = user && normalizeBotPhone(user.phoneNumber);
      if (!user || !phone || botUser(users, phone)?.id !== user.id) continue;
      const preference = notificationPreferences(user, now), ponds = botPonds(state, user);
      cancelQueuedNotifications(user.id, preference);
      if (!preference.alerts) continue;
      if (!ponds.length) continue;
      if (preference.alerts) for (const pond of ponds) {
        const cooldown = Math.max(5, Math.min(1440, state.settings.notificationCooldownMinutes || 30)) * 60000;
        if (database.prepare("SELECT id FROM whatsapp_outbox WHERE user_id=? AND pond_id=? AND kind='alert' AND status!='canceled' AND created_at>? LIMIT 1").get(user.id, pond.id, now - cooldown)) continue;
        const alarms = state.alarms.filter((alarm) => alarm.pondId === pond.id && alarmEvidence(state, alarm, now) && !database.prepare("SELECT alarm_id FROM whatsapp_alert_events WHERE user_id=? AND alarm_id=?").get(user.id, alarm.id));
        if (!alarms.length) continue;
        const id = randomUUID();
        database.prepare("INSERT INTO whatsapp_outbox(id,event_key,kind,user_id,phone,pond_id,alarm_ids,created_at) VALUES(?,?,'alert',?,?,?,?,?)").run(id, "alert:" + id, user.id, phone, pond.id, JSON.stringify(alarms.map((alarm) => alarm.id)), now);
        for (const alarm of alarms) database.prepare("INSERT INTO whatsapp_alert_events VALUES(?,?,?)").run(user.id, alarm.id, now);
      }
      const day = new Date(now + 7 * 3600000).toISOString().slice(0, 10);
      for (const hour of preference.hours) {
        const slot = Date.parse(`${day}T${String(hour).padStart(2, "0")}:00:00+07:00`);
        if (now < slot || now >= slot + 3600000 || preference.enabledAt > slot) continue;
        const ready = dailySummaryReady(state, user, now);
        database.prepare("INSERT OR IGNORE INTO whatsapp_outbox(id,event_key,kind,user_id,phone,slot_at,created_at,status,error) VALUES(?,?,'summary',?,?,?,?,?,?)").run(randomUUID(), `summary:${user.id}:${day}:${hour}`, user.id, phone, slot, now, ready ? "queued" : "canceled", ready ? null : "Summary skipped: pond offline or data not fresh");
        if (!ready) database.prepare("UPDATE whatsapp_outbox SET status='canceled',error='Summary skipped: pond offline or data not fresh' WHERE user_id=? AND kind='summary' AND status='queued'").run(user.id);
      }
    }
    database.exec("COMMIT");
  } catch (error) { database.exec("ROLLBACK"); throw error; }
  const pending = database.prepare("SELECT id FROM whatsapp_outbox WHERE status='queued' ORDER BY CASE kind WHEN 'alert' THEN 0 ELSE 1 END,created_at,id LIMIT 2").all();
  if (!pending.length) return { enabled: true, processed: 0 };
  try {
    const response = await fetch(`${base}/api/sessions/${encodeURIComponent(session)}`, { headers, cache: "no-store", signal: AbortSignal.timeout(5000) });
    if (!response.ok || (await response.json()).status !== "WORKING") return { enabled: true, gateway: "not_ready", processed: 0 };
  } catch { return { enabled: true, gateway: "unreachable", processed: 0 }; }
  const counts = { processed: 0, sent: 0, failed: 0, unknown: 0, canceled: 0 };
  for (const pendingJob of pending) {
    const job = database.prepare("UPDATE whatsapp_outbox SET status='sending',claimed_at=? WHERE id=? AND status='queued' RETURNING *").get(now, String(pendingJob.id));
    if (!job) continue;
    counts.processed++;
    const currentUsers = publicUsers(), user = botUser(currentUsers, job.phone as string), current = readState();
    const preference = user && notificationPreferences(user, now), ponds = user ? botPonds(current, user) : [];
    const alarms = current.alarms.filter((alarm) => alarm.pondId === job.pond_id && (JSON.parse(job.alarm_ids as string) as string[]).includes(alarm.id) && alarmEvidence(current, alarm, now));
    const summaryReady = job.kind !== "summary" || Boolean(user && dailySummaryReady(current, user, now));
    const valid = user?.id === job.user_id && preference?.alerts && ponds.length && summaryReady && (job.kind === "alert" ? ponds.some((pond) => pond.id === job.pond_id) && alarms.length && now - Number(job.created_at) < 3600000 : preference.hours.includes(new Date(Number(job.slot_at) + 7 * 3600000).getUTCHours()) && now - Number(job.slot_at) < 3600000 && preference.enabledAt <= Number(job.slot_at));
    if (!valid) {
      database.prepare("UPDATE whatsapp_outbox SET status='canceled',error=? WHERE id=?").run(!summaryReady ? "Summary skipped: pond offline or data not fresh" : "Expired, recovered, unsubscribed, or access revoked", String(job.id));
      releaseUnsentEvents(job); counts.canceled++; continue;
    }
    const chatId = job.phone + "@c.us";
    const payload = job.kind === "alert" ? alertNotification(current, user!, alarms, job.id as string, session, chatId, now) : { replyType: "text" as const, reply: { session, chatId, text: dailyNotification(current, user!, now) } };
    let status: "sent" | "failed" | "unknown" = "unknown", gatewayId: string | null = null, error: string | null = null;
    try {
      const send = (path: string, body: unknown) => fetch(`${base}/api/${path}`, { method: "POST", headers, body: JSON.stringify(body), cache: "no-store", signal: AbortSignal.timeout(12000) });
      let response = await send(payload.replyType === "list" ? "sendList" : "sendText", payload.reply);
      if (payload.replyType === "list" && [400, 404, 405, 422, 501].includes(response.status)) {
        const latestUser = botUser(publicUsers(), job.phone as string), latestState = readState();
        if (!latestUser || latestUser.id !== job.user_id || !notificationPreferences(latestUser, now).alerts ||
          !botPonds(latestState, latestUser).some((pond) => pond.id === job.pond_id) ||
          !latestState.alarms.some((alarm) => alarms.some((original) => original.id === alarm.id) && alarmEvidence(latestState, alarm, now))) {
          database.prepare("UPDATE whatsapp_outbox SET status='canceled',error='Access or subscription changed before fallback' WHERE id=? AND status='sending'").run(String(job.id));
          releaseUnsentEvents(job); counts.canceled++; continue;
        }
        response = await send("sendText", payload.fallbackReply);
      }
      if (!response.ok) { status = "failed"; error = `Gateway HTTP ${response.status}`; }
      else {
        const receipt = await response.json();
        gatewayId = typeof receipt.id === "string" && receipt.id ? receipt.id : typeof receipt.key?.id === "string" && receipt.key.id ? receipt.key.id : null;
        status = gatewayId ? "sent" : "unknown";
        if (!gatewayId) error = "Gateway accepted without a message ID";
      }
    } catch { error = "Transport or response uncertain; not retried"; }
    database.prepare("UPDATE whatsapp_outbox SET status=?,gateway_id=?,error=? WHERE id=? AND status='sending'").run(status, gatewayId?.slice(0, 300) ?? null, error, String(job.id));
    counts[status]++;
  }
  return { enabled: true, ...counts };
}
