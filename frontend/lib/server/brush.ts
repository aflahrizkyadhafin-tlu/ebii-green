import { db, newId, readState } from "./database";
import { authenticateDevice, deviceAccess, InputError, object } from "./operations";
import type { AppUser } from "@/data/mockUsers";
import { canAccessPond } from "@/lib/pond-access";

export interface BrushCommand {
  sequence: number; id: string; deviceId: string; pondId: string;
  desired: "ON" | "OFF"; durationSeconds: number; createdAt: string; expiresAt: string;
  status: string; attempts: number; requestedBy: string; acknowledgedAt?: string; message?: string;
}
function storage() {
  const database = db();
  database.exec(`CREATE TABLE IF NOT EXISTS brush_commands (
    sequence INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT UNIQUE NOT NULL,
    device_id TEXT NOT NULL, pond_id TEXT NOT NULL, desired TEXT NOT NULL,
    duration_seconds INTEGER NOT NULL, created_at TEXT NOT NULL, expires_at TEXT NOT NULL,
    status TEXT NOT NULL, attempts INTEGER NOT NULL DEFAULT 0, last_sent_at TEXT,
    requested_by TEXT NOT NULL, acknowledged_at TEXT, message TEXT);
    CREATE INDEX IF NOT EXISTS brush_pending ON brush_commands(status, expires_at);
    CREATE TABLE IF NOT EXISTS brush_status (
    device_id TEXT PRIMARY KEY, state TEXT NOT NULL, measured_at TEXT NOT NULL,
    received_at TEXT NOT NULL, command_id TEXT);`);
  return database;
}
function expire() {
  storage().prepare("UPDATE brush_commands SET status='expired' WHERE status IN ('queued','published') AND expires_at<=?")
    .run(new Date().toISOString());
}
function command(row: Record<string, unknown>): BrushCommand {
  return { sequence: Number(row.sequence), id: String(row.id), deviceId: String(row.device_id), pondId: String(row.pond_id),
    desired: row.desired as "ON" | "OFF", durationSeconds: Number(row.duration_seconds), createdAt: String(row.created_at),
    expiresAt: String(row.expires_at), status: String(row.status), attempts: Number(row.attempts), requestedBy: String(row.requested_by),
    acknowledgedAt: row.acknowledged_at ? String(row.acknowledged_at) : undefined, message: row.message ? String(row.message) : undefined };
}
function stateValue(input: Record<string, unknown>) {
  if (input.state !== "ON" && input.state !== "OFF") throw new InputError("Status brush harus ON atau OFF.");
  const timestamp = typeof input.timestamp === "string" ? Date.parse(input.timestamp) : NaN;
  if (!Number.isFinite(timestamp) || timestamp > Date.now() + 5000 || timestamp < Date.now() - 120000)
    throw new InputError("Laporan brush harus terkini, maksimal terlambat dua menit atau lima detik di masa depan.");
  return { state: input.state, measuredAt: new Date(timestamp).toISOString() };
}
function saveReported(deviceId: string, state: string, measuredAt: string, commandId?: string) {
  const database = storage();
  const previous = database.prepare("SELECT measured_at,state FROM brush_status WHERE device_id=?").get(deviceId);
  if (previous && String(previous.measured_at) > measuredAt) throw new InputError("Laporan brush terlambat; kondisi terbaru tidak diganti.", 409);
  if (previous && previous.measured_at === measuredAt && previous.state !== state) throw new InputError("Dua status berbeda pada waktu ukur yang sama ditolak.", 409);
  database.prepare(`INSERT INTO brush_status VALUES(?,?,?,?,?) ON CONFLICT(device_id) DO UPDATE SET
    state=excluded.state, measured_at=excluded.measured_at, received_at=excluded.received_at, command_id=excluded.command_id`)
    .run(deviceId, state, measuredAt, new Date().toISOString(), commandId ?? null);
}
export function brushSnapshot(user: AppUser) {
  expire();
  const state = readState();
  const devices = state.devices.filter((device) => device.brushEnabled &&
    state.ponds.some((pond) => pond.id === device.pondId && canAccessPond(user, pond)));
  const ids = new Set(devices.map((device) => device.id));
  return {
    devices: devices.map((device) => {
      const report = storage().prepare("SELECT * FROM brush_status WHERE device_id=?").get(device.id);
      const fresh = device.enabled && report && Date.now() - Date.parse(String(report.measured_at)) <= 60000;
      return { id: device.id, pondId: device.pondId, name: device.name, enabled: device.enabled,
        state: fresh ? report!.state : "UNKNOWN", measuredAt: report?.measured_at, receivedAt: report?.received_at };
    }),
    commands: ids.size ? storage().prepare(`SELECT * FROM brush_commands WHERE device_id IN (${[...ids].map(() => "?").join(",")}) ORDER BY sequence DESC LIMIT 100`).all(...ids).map(command) : [],
  };
}
export function createBrushCommand(user: AppUser, payload: unknown) {
  const input = object(payload);
  if (typeof input.deviceId !== "string" || (input.desired !== "ON" && input.desired !== "OFF"))
    throw new InputError("deviceId dan desired ON/OFF diperlukan.");
  const duration = input.desired === "ON" ? input.durationSeconds ?? 10 : 0;
  if (typeof duration !== "number" || !Number.isInteger(duration) || duration < 0 || duration > 60 || (input.desired === "ON" && duration < 1))
    throw new InputError("Durasi ON harus 1–60 detik.");
  expire();
  const database = storage();
  database.exec("BEGIN IMMEDIATE");
  try {
    const device = deviceAccess(readState(), user, input.deviceId);
    if (!device.enabled || !device.brushEnabled) throw new InputError("Kontrol brush belum diaktifkan admin untuk perangkat ini.", 409);
    if (input.desired === "ON") {
      const report = database.prepare("SELECT measured_at FROM brush_status WHERE device_id=?").get(device.id);
      if (!report || Date.now() - Date.parse(String(report.measured_at)) > 60000)
        throw new InputError("Brush belum melaporkan kondisi terkini. ON tidak dikirim.", 409);
      if (database.prepare("SELECT id FROM brush_commands WHERE device_id=? AND status IN ('queued','published')").get(device.id))
        throw new InputError("Masih ada perintah yang menunggu konfirmasi perangkat.", 409);
    } else {
      database.prepare("UPDATE brush_commands SET status='superseded' WHERE device_id=? AND status IN ('queued','published')").run(device.id);
    }
    const id = newId("brush"), now = new Date().toISOString(), expires = new Date(Date.now() + 30000).toISOString();
    database.prepare(`INSERT INTO brush_commands(id,device_id,pond_id,desired,duration_seconds,created_at,expires_at,status,requested_by)
      VALUES(?,?,?,?,?,?,?,'queued',?)`).run(id, device.id, device.pondId, input.desired, duration, now, expires, user.id);
    const row = database.prepare("SELECT * FROM brush_commands WHERE id=?").get(id)!;
    database.exec("COMMIT");
    return command(row);
  } catch (error) { database.exec("ROLLBACK"); throw error; }
}
export function pendingBrushCommands() {
  expire();
  const state = readState(), cutoff = new Date(Date.now() - 8000).toISOString();
  return storage().prepare(`SELECT * FROM brush_commands WHERE status IN ('queued','published') AND attempts<3
    AND (last_sent_at IS NULL OR last_sent_at<?) ORDER BY sequence LIMIT 50`).all(cutoff)
    .filter((row) => state.devices.some((device) => device.id === row.device_id && device.enabled && device.brushEnabled)).map(command);
}
export function markBrushPublished(id: string) {
  expire();
  storage().prepare(`UPDATE brush_commands SET status='published',attempts=attempts+1,last_sent_at=?
    WHERE id=? AND status IN ('queued','published') AND attempts<3`).run(new Date().toISOString(), id);
}
export function reportBrush(deviceId: string, key: string, payload: unknown, acknowledgement: boolean) {
  const device = authenticateDevice(deviceId, key);
  if (!device.brushEnabled) throw new InputError("Brush belum diaktifkan admin.", 409);
  const input = object(payload), { state, measuredAt } = stateValue(input);
  expire();
  const database = storage();
  database.exec("BEGIN IMMEDIATE");
  try {
    if (acknowledgement) {
      if (typeof input.commandId !== "string" || typeof input.success !== "boolean") throw new InputError("commandId dan success diperlukan.");
      const row = database.prepare("SELECT * FROM brush_commands WHERE id=? AND device_id=?").get(input.commandId, deviceId);
      if (!row) throw new InputError("Perintah brush tidak ditemukan.", 404);
      if (row.status === "confirmed" || row.status === "failed") { database.exec("COMMIT"); return { accepted: true, duplicate: true, pondId: device.pondId }; }
      if (!['queued', 'published'].includes(String(row.status))) throw new InputError("Perintah kedaluwarsa atau sudah digantikan.", 409);
      if (measuredAt < String(row.created_at)) throw new InputError("Waktu konfirmasi mendahului perintah.");
      if (input.success && state !== row.desired) throw new InputError("Status konfirmasi tidak cocok dengan perintah.");
      const message = typeof input.message === "string" ? input.message.slice(0, 160) : "";
      database.prepare("UPDATE brush_commands SET status=?,acknowledged_at=?,message=? WHERE id=?")
        .run(input.success ? "confirmed" : "failed", new Date().toISOString(), message, input.commandId);
      saveReported(deviceId, state, measuredAt, input.commandId);
    } else saveReported(deviceId, state, measuredAt);
    database.exec("COMMIT");
    return { accepted: true, pondId: device.pondId };
  } catch (error) { database.exec("ROLLBACK"); throw error; }
}
