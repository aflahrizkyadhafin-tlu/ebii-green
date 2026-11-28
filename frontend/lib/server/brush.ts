import { db, newId, readState, withTransaction, type Queryable } from "./database";
import { authenticateDevice, deviceAccess, InputError, object } from "./operations";
import type { AppUser } from "@/data/mockUsers";
import { canAccessPond } from "@/lib/pond-access";

export interface BrushCommand {
  sequence: number;
  id: string;
  deviceId: string;
  pondId: string;
  desired: "ON" | "OFF";
  durationSeconds: number;
  createdAt: string;
  expiresAt: string;
  status: string;
  attempts: number;
  requestedBy: string;
  acknowledgedAt?: string;
  message?: string;
}

async function expire(executor?: Queryable) {
  const conn = executor ?? (await db());
  await conn.query(
    "UPDATE brush_commands SET status = 'expired' WHERE status IN ('queued', 'published') AND expires_at <= $1",
    [new Date().toISOString()],
  );
}

function command(row: Record<string, unknown>): BrushCommand {
  return {
    sequence: Number(row.sequence),
    id: String(row.id),
    deviceId: String(row.device_id),
    pondId: String(row.pond_id),
    desired: row.desired as "ON" | "OFF",
    durationSeconds: Number(row.duration_seconds),
    createdAt: String(row.created_at),
    expiresAt: String(row.expires_at),
    status: String(row.status),
    attempts: Number(row.attempts),
    requestedBy: String(row.requested_by),
    acknowledgedAt: row.acknowledged_at ? String(row.acknowledged_at) : undefined,
    message: row.message ? String(row.message) : undefined,
  };
}

function stateValue(input: Record<string, unknown>) {
  if (input.state !== "ON" && input.state !== "OFF")
    throw new InputError("Status brush harus ON atau OFF.");
  const timestamp = typeof input.timestamp === "string" ? Date.parse(input.timestamp) : NaN;
  if (!Number.isFinite(timestamp) || timestamp > Date.now() + 5000 || timestamp < Date.now() - 120000)
    throw new InputError("Laporan brush harus terkini, maksimal terlambat dua menit atau lima detik di masa depan.");
  return { state: input.state, measuredAt: new Date(timestamp).toISOString() };
}

async function saveReported(
  deviceId: string,
  state: string,
  measuredAt: string,
  commandId: string | undefined,
  executor: Queryable,
) {
  const { rows } = await executor.query<{ measured_at: string; state: string }>(
    "SELECT measured_at, state FROM brush_status WHERE device_id = $1 FOR UPDATE",
    [deviceId],
  );
  const previous = rows[0];
  if (previous && String(previous.measured_at) > measuredAt)
    throw new InputError("Laporan brush terlambat; kondisi terbaru tidak diganti.", 409);
  if (previous && previous.measured_at === measuredAt && previous.state !== state)
    throw new InputError("Dua status berbeda pada waktu ukur yang sama ditolak.", 409);
  await executor.query(
    `INSERT INTO brush_status(device_id, state, measured_at, received_at, command_id)
     VALUES($1, $2, $3, $4, $5)
     ON CONFLICT (device_id) DO UPDATE SET
       state = EXCLUDED.state,
       measured_at = EXCLUDED.measured_at,
       received_at = EXCLUDED.received_at,
       command_id = EXCLUDED.command_id`,
    [deviceId, state, measuredAt, new Date().toISOString(), commandId ?? null],
  );
}

export async function brushSnapshot(user: AppUser) {
  const pool = await db();
  await expire(pool);
  const state = await readState(pool);
  const devices = state.devices.filter(
    (device) =>
      device.brushEnabled &&
      state.ponds.some((pond) => pond.id === device.pondId && canAccessPond(user, pond)),
  );
  const ids = devices.map((device) => device.id);
  const [statusRes, commandRes] = ids.length
    ? await Promise.all([
        pool.query<Record<string, unknown>>(
          "SELECT * FROM brush_status WHERE device_id = ANY($1::text[])",
          [ids],
        ),
        pool.query<Record<string, unknown>>(
          "SELECT * FROM brush_commands WHERE device_id = ANY($1::text[]) ORDER BY sequence DESC LIMIT 100",
          [ids],
        ),
      ])
    : [{ rows: [] }, { rows: [] }];

  const statuses = new Map(statusRes.rows.map((row) => [String(row.device_id), row]));
  return {
    devices: devices.map((device) => {
      const report = statuses.get(device.id);
      const fresh =
        device.enabled && report && Date.now() - Date.parse(String(report.measured_at)) <= 60000;
      return {
        id: device.id,
        pondId: device.pondId,
        name: device.name,
        enabled: device.enabled,
        state: fresh ? report!.state : "UNKNOWN",
        measuredAt: report?.measured_at,
        receivedAt: report?.received_at,
      };
    }),
    commands: commandRes.rows.map(command),
  };
}

export async function createBrushCommand(user: AppUser, payload: unknown) {
  const input = object(payload);
  if (typeof input.deviceId !== "string" || (input.desired !== "ON" && input.desired !== "OFF"))
    throw new InputError("deviceId dan desired ON/OFF diperlukan.");
  const duration = input.desired === "ON" ? input.durationSeconds ?? 10 : 0;
  if (
    typeof duration !== "number" ||
    !Number.isInteger(duration) ||
    duration < 0 ||
    duration > 60 ||
    (input.desired === "ON" && duration < 1)
  )
    throw new InputError("Durasi ON harus 1–60 detik.");

  return withTransaction(async (client) => {
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [input.deviceId as string]);
    await expire(client);
    const state = await readState(client);
    const device = deviceAccess(state, user, input.deviceId as string);
    if (!device.enabled || !device.brushEnabled)
      throw new InputError("Kontrol brush belum diaktifkan admin untuk perangkat ini.", 409);

    if (input.desired === "ON") {
      const reportRes = await client.query<{ measured_at: string }>(
        "SELECT measured_at FROM brush_status WHERE device_id = $1 FOR UPDATE",
        [device.id],
      );
      const report = reportRes.rows[0];
      if (!report || Date.now() - Date.parse(String(report.measured_at)) > 60000)
        throw new InputError("Brush belum melaporkan kondisi terkini. ON tidak dikirim.", 409);
      const pendingRes = await client.query<{ id: string }>(
        "SELECT id FROM brush_commands WHERE device_id = $1 AND status IN ('queued', 'published') LIMIT 1",
        [device.id],
      );
      if (pendingRes.rows[0])
        throw new InputError("Masih ada perintah yang menunggu konfirmasi perangkat.", 409);
    } else {
      await client.query(
        "UPDATE brush_commands SET status = 'superseded' WHERE device_id = $1 AND status IN ('queued', 'published')",
        [device.id],
      );
    }

    const id = newId("brush");
    const now = new Date().toISOString();
    const expires = new Date(Date.now() + 30000).toISOString();
    const inserted = await client.query<Record<string, unknown>>(
      `INSERT INTO brush_commands(id, device_id, pond_id, desired, duration_seconds, created_at, expires_at, status, requested_by)
       VALUES($1, $2, $3, $4, $5, $6, $7, 'queued', $8)
       RETURNING *`,
      [id, device.id, device.pondId, input.desired, duration, now, expires, user.id],
    );
    return command(inserted.rows[0]);
  });
}

export async function pendingBrushCommands() {
  const pool = await db();
  await expire(pool);
  const state = await readState(pool);
  const cutoff = new Date(Date.now() - 8000).toISOString();
  const { rows } = await pool.query<Record<string, unknown>>(
    `SELECT * FROM brush_commands
     WHERE status IN ('queued', 'published') AND attempts < 3
       AND (last_sent_at IS NULL OR last_sent_at < $1)
     ORDER BY sequence LIMIT 50`,
    [cutoff],
  );
  return rows
    .filter((row) =>
      state.devices.some((device) => device.id === row.device_id && device.enabled && device.brushEnabled),
    )
    .map(command);
}

export async function markBrushPublished(id: string) {
  const pool = await db();
  await expire(pool);
  await pool.query(
    `UPDATE brush_commands SET status = 'published', attempts = attempts + 1, last_sent_at = $1
     WHERE id = $2 AND status IN ('queued', 'published') AND attempts < 3`,
    [new Date().toISOString(), id],
  );
}

export async function reportBrush(
  deviceId: string,
  key: string,
  payload: unknown,
  acknowledgement: boolean,
) {
  const device = await authenticateDevice(deviceId, key);
  if (!device.brushEnabled) throw new InputError("Brush belum diaktifkan admin.", 409);
  const input = object(payload);
  const { state, measuredAt } = stateValue(input);

  return withTransaction(async (client) => {
    await expire(client);
    if (acknowledgement) {
      if (typeof input.commandId !== "string" || typeof input.success !== "boolean")
        throw new InputError("commandId dan success diperlukan.");
      const { rows } = await client.query<Record<string, unknown>>(
        "SELECT * FROM brush_commands WHERE id = $1 AND device_id = $2 FOR UPDATE",
        [input.commandId, deviceId],
      );
      const row = rows[0];
      if (!row) throw new InputError("Perintah brush tidak ditemukan.", 404);
      if (row.status === "confirmed" || row.status === "failed") {
        return { accepted: true, duplicate: true, pondId: device.pondId };
      }
      if (!["queued", "published"].includes(String(row.status)))
        throw new InputError("Perintah kedaluwarsa atau sudah digantikan.", 409);
      if (measuredAt < String(row.created_at))
        throw new InputError("Waktu konfirmasi mendahului perintah.");
      if (input.success && state !== row.desired)
        throw new InputError("Status konfirmasi tidak cocok dengan perintah.");
      const message = typeof input.message === "string" ? input.message.slice(0, 160) : "";
      await client.query(
        "UPDATE brush_commands SET status = $1, acknowledged_at = $2, message = $3 WHERE id = $4",
        [input.success ? "confirmed" : "failed", new Date().toISOString(), message, input.commandId],
      );
      await saveReported(deviceId, state, measuredAt, input.commandId, client);
    } else {
      await saveReported(deviceId, state, measuredAt, undefined, client);
    }
    return { accepted: true, pondId: device.pondId };
  });
}
