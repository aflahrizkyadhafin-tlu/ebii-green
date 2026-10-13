import {
  db,
  digest,
  mutateState,
  newId,
  passwordHash,
  passwordMatches,
  publicUsers,
  readState,
} from "./database";
import {
  METRICS,
  OPTIONAL_THRESHOLD_METRICS,
  JOURNAL_LABELS,
  deviceHealth,
  latestMetricReading,
} from "@/lib/operations-types";
import type {
  AIRun,
  Alarm,
  Device,
  Metric,
  OperationsState,
  Reading,
  Snapshot,
} from "@/lib/operations-types";
import type { AppUser } from "@/data/mockUsers";
import { randomBytes } from "node:crypto";
import { canAccessPond } from "@/lib/pond-access";

export class InputError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}
export function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new InputError("Data harus berupa objek JSON.");
  return value as Record<string, unknown>;
}
function text(
  input: Record<string, unknown>,
  key: string,
  required = true,
  maximum = 1000,
): string {
  const value = input[key];
  if (typeof value !== "string") {
    if (!required && value === undefined) return "";
    throw new InputError(`${key}: teks diperlukan.`);
  }
  if (value.trim().length > maximum || (required && !value.trim()))
    throw new InputError(`${key}: teks kosong atau terlalu panjang.`);
  return value.trim();
}
function number(
  input: Record<string, unknown>,
  key: string,
  min: number,
  max: number,
  fallback?: number,
): number {
  const value = input[key] === undefined ? fallback : input[key];
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    value < min ||
    value > max
  )
    throw new InputError(`${key}: angka harus antara ${min} dan ${max}.`);
  return value;
}
function boolean(
  input: Record<string, unknown>,
  key: string,
  fallback = false,
) {
  if (input[key] === undefined) return fallback;
  if (typeof input[key] !== "boolean")
    throw new InputError(`${key}: nilai harus true/false.`);
  return input[key] as boolean;
}
function choice<T extends string>(
  input: Record<string, unknown>,
  key: string,
  choices: readonly T[],
): T {
  const value = text(input, key);
  if (!choices.includes(value as T))
    throw new InputError(`${key}: pilihan tidak valid.`);
  return value as T;
}
function date(
  input: Record<string, unknown>,
  key: string,
  future = true,
): string {
  const value = text(input, key),
    timestamp = Date.parse(value);
  if (
    !Number.isFinite(timestamp) ||
    (!future && timestamp > Date.now() + 120000)
  )
    throw new InputError(
      `${key}: tanggal tidak valid atau berada di masa depan.`,
    );
  return new Date(timestamp).toISOString();
}
function admin(user: AppUser) {
  if (user.role !== "admin")
    throw new InputError("Tindakan ini memerlukan akses admin.", 403);
}
export function pondAccess(state: OperationsState, user: AppUser, id: string) {
  const pond = state.ponds.find((p) => p.id === id);
  if (!pond) throw new InputError("Kolam/Tambak tidak ditemukan.", 404);
  if (!canAccessPond(user, pond))
    throw new InputError("Anda tidak memiliki akses kolam/tambak ini.", 403);
  return pond;
}
export function deviceAccess(state: OperationsState, user: AppUser, id: string) {
  const device = state.devices.find((d) => d.id === id);
  if (!device) throw new InputError("Perangkat tidak ditemukan.", 404);
  pondAccess(state, user, device.pondId);
  return device;
}
export function channelStatus() {
  return {
    iot: Boolean(process.env.EBII_IOT_URL && (process.env.EBII_IOT_INTERNAL_TOKEN || process.env.EBII_IOT_INTERNAL_TOKEN_FILE)),
    telegram: Boolean(
      process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID,
    ),
    whatsapp: Boolean(
      process.env.WHATSAPP_TOKEN &&
        process.env.WHATSAPP_PHONE_ID &&
        process.env.WHATSAPP_RECIPIENT &&
        process.env.WHATSAPP_TEMPLATE,
    ),
  };
}
function alarm(
  state: OperationsState,
  pondId: string,
  deviceId: string | undefined,
  code: string,
  title: string,
  severity: Alarm["severity"],
  active: boolean,
  now: string,
) {
  const previous = state.alarms.find(
    (a) =>
      a.pondId === pondId &&
      a.deviceId === deviceId &&
      a.code === code &&
      a.active,
  );
  if (!active) {
    if (previous) {
      previous.active = false;
      previous.clearedAt = now;
      previous.updatedAt = now;
    }
    return;
  }
  if (previous) return;
  const entry: Alarm = {
    id: newId("alarm"),
    pondId,
    deviceId,
    code,
    title,
    severity,
    active: true,
    createdAt: now,
    updatedAt: now,
    actions: [],
  };
  state.alarms.push(entry);
  const recent = state.alarms.some(
    (a) =>
      a.id !== entry.id &&
      a.code === code &&
      a.deviceId === deviceId &&
      a.pondId === pondId &&
      Date.parse(now) - Date.parse(a.createdAt) <
        state.settings.notificationCooldownMinutes * 60000,
  );
  if (!recent)
    for (const channel of ["telegram", "whatsapp"] as const)
      state.notifications.push({
        id: newId("notification"),
        alarmId: entry.id,
        pondId,
        channel,
        status: channelStatus()[channel] ? "pending" : "unconfigured",
        createdAt: now,
        attempts: 0,
      });
}
export function reconcile(
  state: OperationsState,
  now = new Date().toISOString(),
) {
  for (const device of state.devices) {
    const enabled =
      device.enabled &&
      state.ponds.some((p) => p.id === device.pondId && p.monitoringEnabled);
    const status = enabled ? deviceHealth(device, Date.parse(now)) : "disabled";
    alarm(
      state,
      device.pondId,
      device.id,
      "offline",
      `${device.name}: tidak ada telemetri melewati ${device.offlineAfterSeconds} detik`,
      "critical",
      status === "offline",
      now,
    );
    alarm(
      state,
      device.pondId,
      device.id,
      "stale",
      `${device.name}: data terlambat atau sudah tidak segar`,
      "warning",
      status === "stale",
      now,
    );
    if (!enabled)
      for (const entry of state.alarms.filter(
        (a) => a.deviceId === device.id && a.active,
      )) {
        entry.active = false;
        entry.clearedAt = now;
        entry.updatedAt = now;
      }
  }
}
function assessReading(
  state: OperationsState,
  reading: Reading,
  device: Device | undefined,
) {
  const pond = state.ponds.find((p) => p.id === reading.pondId)!;
  // Historical/buffered packets are stored, but cannot replace present-time alarm evidence.
  const fresh =
    Date.parse(reading.receivedAt) - Date.parse(reading.timestamp) <
    (device?.staleAfterSeconds ?? 900) * 1000;
  const newest = !state.readings.some(
    (r) =>
      r.id !== reading.id &&
      r.pondId === reading.pondId &&
      r.deviceId === reading.deviceId &&
      r.timestamp > reading.timestamp,
  );
  if (!fresh || !pond.monitoringEnabled) return;
  const ranges: [Metric, number, number][] = [
    ["do", pond.doMin, pond.doMax],
    ["ph", pond.phMin, pond.phMax],
    ["temperature", pond.temperatureMin, pond.temperatureMax],
  ];
  for (const metric of OPTIONAL_THRESHOLD_METRICS) {
    const limit = pond.qualityLimits?.[metric];
    if (limit) ranges.push([metric, limit.min, limit.max]);
  }
  for (const [metric, min, max] of ranges) {
    const value = reading.values[metric];
    if (
      value === undefined ||
      latestMetricReading(state.readings, pond.id, device?.id ?? "manual", metric)?.id !== reading.id
    ) continue;
    alarm(
      state,
      pond.id,
      device?.id,
      metric,
      `${device?.name ?? "Pengukuran manual"}: ${METRICS[metric].label} ${value} ${METRICS[metric].unit} di luar ${min}–${max}`,
      metric === "do" ? "critical" : "warning",
      value < min || value > max,
      reading.receivedAt,
    );
  }
  if (
    !newest ||
    !device ||
    device.kind !== "aerator" ||
    reading.values.power === undefined
  )
    return;
  const power = reading.values.power;
  const conditions: [string, boolean, string][] = [
    [
      "no-load",
      device.expectedOn && power < device.minPowerW,
      `${device.name}: beban terlalu rendah saat dijadwalkan beroperasi`,
    ],
    [
      "high-load",
      power > device.maxPowerW,
      `${device.name}: daya melampaui batas operasi`,
    ],
    [
      "unexpected-load",
      !device.expectedOn && power >= device.minPowerW,
      `${device.name}: beban terdeteksi di luar jadwal operasi`,
    ],
  ];
  for (const [code, violated, title] of conditions) {
    const key = `${device.id}:${code}`;
    if (!violated) {
      delete state.violations[key];
      alarm(
        state,
        pond.id,
        device.id,
        code,
        title,
        "warning",
        false,
        reading.receivedAt,
      );
      continue;
    }
    let evidence = state.violations[key];
    if (
      !evidence ||
      (Date.parse(reading.timestamp) - Date.parse(evidence.last)) / 1000 >
        device.staleAfterSeconds
    )
      evidence = { since: reading.timestamp, last: reading.timestamp };
    evidence.last = reading.timestamp;
    state.violations[key] = evidence;
    if (
      (Date.parse(reading.timestamp) - Date.parse(evidence.since)) / 1000 >=
      device.anomalySeconds
    )
      alarm(
        state,
        pond.id,
        device.id,
        code,
        title,
        "warning",
        true,
        reading.receivedAt,
      );
  }
}
function metricValues(value: unknown): Partial<Record<Metric, number>> {
  const input = object(value),
    result: Partial<Record<Metric, number>> = {};
  for (const [key, value] of Object.entries(input)) {
    if (!Object.hasOwn(METRICS, key))
      throw new InputError(`Parameter ${key} tidak didukung.`);
    const conf = METRICS[key as Metric];
    if (
      typeof value !== "number" ||
      !Number.isFinite(value) ||
      value < conf.min ||
      value > conf.max
    )
      throw new InputError(
        `${conf.label}: pembacaan tidak valid (${conf.min}–${conf.max} ${conf.unit}).`,
      );
    result[key as Metric] = value;
  }
  if (!Object.keys(result).length)
    throw new InputError("Sedikitnya satu parameter harus diisi.");
  return result;
}
function addReading(
  state: OperationsState,
  input: Record<string, unknown>,
  device?: Device,
  user?: AppUser,
) {
  const timestamp = date(input, "timestamp", false),
    now = new Date().toISOString();
  if (Date.parse(timestamp) < Date.now() - 366 * 86400000)
    throw new InputError(
      "Data lebih lama dari satu tahun tidak dapat diimpor melalui endpoint ini.",
    );
  const pondId = device?.pondId ?? text(input, "pondId");
  if (user) pondAccess(state, user, pondId);
  if (device && !device.enabled)
    throw new InputError("Perangkat nonaktif.", 409);
  if (
    state.readings.some(
      (r) =>
        r.deviceId === device?.id &&
        r.pondId === pondId &&
        r.timestamp === timestamp,
    )
  ) {
    if (user)
      throw new InputError(
        "Sudah ada pengukuran manual pada waktu ini. Gunakan waktu pengambilan sampel yang berbeda.",
        409,
      );
    return false;
  }
  const rawValues = metricValues(input.values),
    values = { ...rawValues };
  for (const [key, calibration] of Object.entries(device?.calibration ?? {})) {
    const metric = key as Metric;
    if (values[metric] === undefined) continue;
    const value = values[metric]! * calibration.scale + calibration.offset,
      conf = METRICS[metric];
    if (value < conf.min || value > conf.max)
      throw new InputError(
        `${conf.label}: hasil kalibrasi di luar batas fisik.`,
      );
    values[metric] = Number(value.toFixed(6));
  }
  if (
    device?.kind === "aerator" &&
    values.power === undefined &&
    values.energy === undefined
  )
    throw new InputError(
      "Perangkat aerator harus mengirim daya atau meter kWh kumulatif.",
    );
  const reading: Reading = {
    id: newId("reading"),
    pondId,
    deviceId: device?.id,
    timestamp,
    receivedAt: now,
    source: device ? "device" : "manual",
    values,
    rawValues,
    note: text(input, "note", false),
    recordedBy: user?.id,
    running:
      input.running === undefined ? undefined : boolean(input, "running"),
  };
  state.readings.push(reading);
  if (device) {
    device.lastReceivedAt = now;
    if (!device.lastMeasuredAt || timestamp > device.lastMeasuredAt)
      device.lastMeasuredAt = timestamp;
  }
  assessReading(state, reading, device);
  for (const run of state.aiRuns.filter(
    (r) =>
      r.pondId === pondId &&
      r.deviceId === device?.id &&
      values[r.metric] !== undefined,
  )) {
    const distance = Math.abs(Date.parse(timestamp) - Date.parse(run.targetAt));
    if (
      distance <= 15 * 60000 &&
      Date.parse(timestamp) > Date.parse(run.createdAt) &&
      (!run.actualAt ||
        distance <
          Math.abs(Date.parse(run.actualAt) - Date.parse(run.targetAt)))
    ) {
      run.actual = values[run.metric]!;
      run.actualAt = timestamp;
      run.error = Math.abs(run.actual - run.predicted);
    }
  }
  // ponytail: bounded pilot history; retain latest 50k readings, move telemetry to indexed rows for larger fleets.
  if (state.readings.length > 50000)
    state.readings
      .sort((a, b) => a.timestamp.localeCompare(b.timestamp))
      .splice(0, state.readings.length - 50000);
  return true;
}
export function authenticateDevice(id: string, key: string) {
  if (!id || id.length > 100 || !/^[a-zA-Z0-9-]+$/.test(id) || !key || key.length > 200)
    throw new InputError("API key perangkat tidak valid.", 401);
  const stored = db()
      .prepare("SELECT hash FROM device_keys WHERE device_id=?")
      .get(id);
  if (!stored || (String(stored.hash).startsWith("scrypt:")
      ? !passwordMatches(key, String(stored.hash).slice(7)) : digest(key) !== stored.hash))
    throw new InputError("API key perangkat tidak valid.", 401);
  const device = readState().devices.find((device) => device.id === id);
  if (!device || !device.enabled) throw new InputError("Perangkat tidak tersedia atau nonaktif.", 409);
  return device;
}
export function authenticateMQTTDevice(clientId: string, username: string, key: string) {
  if (!clientId || clientId.length > 100 || !username || username.length > 100)
    throw new InputError("Kredensial MQTT perangkat tidak valid.", 401);
  const device = readState().devices.find((device) =>
    (device.mqttClientId ?? device.id) === clientId && (device.mqttUsername ?? device.id) === username);
  if (!device) throw new InputError("Kredensial MQTT perangkat tidak valid.", 401);
  return authenticateDevice(device.id, key);
}
function mqttIdentity(value: string, field: string) {
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,99}$/.test(value) || value.startsWith("dashboard-") || value === "ebii-dashboard")
    throw new InputError(`${field}: gunakan 1–100 huruf, angka, titik, tanda hubung atau underscore; identitas dashboard dicadangkan.`);
  return value;
}
function devicePassword(input: Record<string, unknown>) {
  if (input.password === undefined || input.password === "") return "";
  if (typeof input.password !== "string" || input.password.length < 12 || input.password.length > 128 ||
      input.password !== input.password.trim() || /[^\x20-\x7e]/.test(input.password))
    throw new InputError("Password perangkat harus 12–128 karakter ASCII tanpa spasi di awal/akhir, agar valid sebagai Bearer token HTTPS.");
  return input.password;
}
function deviceCredentials(device: Device, password: string) {
  return { id: device.id, clientId: device.mqttClientId ?? device.id, username: device.mqttUsername ?? device.id,
    password, apiKey: password };
}
export function ingest(payload: unknown, key: string) {
  const input = object(payload), id = text(input, "deviceId");
  authenticateDevice(id, key);
  const packets = input.readings === undefined ? [input] : input.readings;
  if (!Array.isArray(packets) || !packets.length || packets.length > 100)
    throw new InputError("Kirim 1 sampai 100 pembacaan per permintaan.");
  return mutateState((state) => {
    const device = state.devices.find((d) => d.id === id);
    if (!device) throw new InputError("Perangkat tidak ditemukan.", 404);
    let inserted = 0;
    for (const packet of packets)
      if (addReading(state, object(packet), device)) inserted++;
    reconcile(state);
    return { inserted, duplicates: packets.length - inserted, pondId: device.pondId };
  });
}
function fit(rows: Reading[], metric: Metric) {
  const origin = Date.parse(rows[0].timestamp),
    xs = rows.map((r) => (Date.parse(r.timestamp) - origin) / 3600000),
    ys = rows.map((r) => r.values[metric]!);
  const mx = xs.reduce((a, b) => a + b, 0) / xs.length,
    my = ys.reduce((a, b) => a + b, 0) / ys.length;
  const denominator = xs.reduce((sum, x) => sum + (x - mx) ** 2, 0),
    slope = denominator
      ? xs.reduce((sum, x, i) => sum + (x - mx) * (ys[i] - my), 0) / denominator
      : 0;
  return {
    slope,
    predict: (timestamp: number) =>
      my + slope * ((timestamp - origin) / 3600000 - mx),
  };
}
function forecast(
  state: OperationsState,
  user: AppUser,
  input: Record<string, unknown>,
): AIRun {
  const pondId = text(input, "pondId");
  pondAccess(state, user, pondId);
  const metric = choice(input, "metric", Object.keys(METRICS) as Metric[]),
    horizon = number(input, "horizonMinutes", 15, 360);
  const deviceId = text(input, "deviceId", false) || undefined;
  if (deviceId && deviceAccess(state, user, deviceId).pondId !== pondId)
    throw new InputError("Perangkat dan kolam/tambak tidak sesuai.");
  const rows = state.readings
    .filter(
      (r) =>
        r.pondId === pondId &&
        r.deviceId === deviceId &&
        r.values[metric] !== undefined &&
        Date.parse(r.timestamp) > Date.now() - 24 * 3600000,
    )
    .sort((a, b) => a.timestamp.localeCompare(b.timestamp))
    .slice(-120);
  if (rows.length < 6)
    throw new InputError(
      "Peramalan memerlukan sedikitnya 6 pembacaan pada sumber yang sama dalam 24 jam terakhir.",
    );
  if (Date.now() - Date.parse(rows.at(-1)!.timestamp) > 30 * 60000)
    throw new InputError(
      "Data terbaru lebih lama dari 30 menit. Perbarui pengukuran sebelum membuat peramalan.",
    );
  if (
    Date.parse(rows.at(-1)!.timestamp) - Date.parse(rows[0].timestamp) <
    5 * 60000
  )
    throw new InputError(
      "Rentang observasi minimal 5 menit agar tren dapat dihitung.",
    );
  const split = Math.max(4, Math.floor(rows.length * 0.75)),
    train = rows.slice(0, split),
    test = rows.slice(split),
    validation = fit(train, metric),
    model = fit(rows, metric);
  const mae =
    test.reduce(
      (total, r) =>
        total +
        Math.abs(
          validation.predict(Date.parse(r.timestamp)) - r.values[metric]!,
        ),
      0,
    ) / test.length;
  const baselineMae =
    test.reduce(
      (total, r) =>
        total + Math.abs(train.at(-1)!.values[metric]! - r.values[metric]!),
      0,
    ) / test.length;
  const now = new Date().toISOString(),
    targetAt = new Date(Date.now() + horizon * 60000).toISOString(),
    conf = METRICS[metric];
  const entry: AIRun = {
    id: newId("ai"),
    pondId,
    deviceId,
    metric,
    createdAt: now,
    targetAt,
    horizonMinutes: horizon,
    predicted: Math.max(
      conf.min,
      Math.min(conf.max, model.predict(Date.parse(targetAt))),
    ),
    latest: rows.at(-1)!.values[metric]!,
    count: rows.length,
    mae,
    baselineMae,
    slopePerHour: model.slope,
    model: "Regresi linier lokal v1; validasi kronologis 25% terakhir",
  };
  state.aiRuns.push(entry);
  return entry;
}
export function execute(user: AppUser, payload: unknown) {
  const input = object(payload),
    action = text(input, "action");
  return mutateState((state) => {
    const now = new Date().toISOString();
    switch (action) {
      case "user.save": {
        admin(user);
        const id = text(input, "id", false), users = publicUsers();
        const existing = users.find((entry) => entry.id === id);
        if (id && !existing) throw new InputError("Pengguna tidak ditemukan.", 404);
        const role = choice(input, "role", ["admin", "petambak"]);
        const status = choice(input, "status", ["Aktif", "Nonaktif"]);
        const partnerId = role === "petambak" ? text(input, "partnerId") : null;
        if (partnerId && !state.partners.some((partner) => partner.id === partnerId))
          throw new InputError("Pilih mitra yang terdaftar.");
        if (existing?.id === user.id && (role !== "admin" || status !== "Aktif"))
          throw new InputError("Akun sendiri tidak dapat dinonaktifkan atau diturunkan aksesnya.", 409);
        if (existing?.role === "admin" && existing.status === "Aktif" && (role !== "admin" || status !== "Aktif") &&
          !users.some((entry) => entry.id !== id && entry.role === "admin" && entry.status === "Aktif"))
          throw new InputError("Minimal satu admin aktif harus dipertahankan.", 409);
        const owned = state.ponds.filter((pond) => pond.userId === id);
        if (owned.length && (role !== "petambak" || status !== "Aktif" || owned.some((pond) => pond.partnerId !== partnerId)))
          throw new InputError("Alihkan penanggung jawab kolam/tambak terlebih dahulu sebelum mengubah akses akun ini.", 409);
        const phone = text(input, "phoneNumber", true, 30).replace(/[\s()+-]/g, "");
        if (!/^\d{9,15}$/.test(phone)) throw new InputError("Nomor HP harus terdiri dari 9–15 digit.");
        const duplicate = db().prepare("SELECT id FROM users WHERE phone=?").get(phone);
        if (duplicate && duplicate.id !== id) throw new InputError("Nomor HP sudah digunakan.", 409);
        const email = text(input, "email", false, 200);
        if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new InputError("Alamat email tidak valid.");
        // Passwords are not trimmed: the saved value must match exactly what the admin entered.
        const password = input.password === undefined ? "" : input.password;
        if (typeof password !== "string" || ((!existing || password) && (password.length < 10 || password.length > 128)))
          throw new InputError("Password harus terdiri dari 10–128 karakter.");
        if (existing?.id === user.id && password) throw new InputError("Gunakan menu Akun untuk mengganti password sendiri.");
        const entry: AppUser = { ...existing, id: existing?.id ?? newId("user"), name: text(input, "name", true, 100),
          email, phoneNumber: phone, role, status, partnerId,
          pondId: owned[0]?.id ?? null, pondName: owned[0]?.name ?? null,
          joinDate: existing?.joinDate ?? now.slice(0, 10) };
        if (existing) {
          db().prepare("UPDATE users SET phone=?,body=? WHERE id=?").run(phone, JSON.stringify(entry), entry.id);
          if (password) db().prepare("UPDATE users SET password=? WHERE id=?").run(passwordHash(password), entry.id);
          if (password || existing.role !== role || existing.status !== status || (existing.partnerId ?? null) !== partnerId)
            db().prepare("DELETE FROM sessions WHERE user_id=?").run(entry.id);
        } else db().prepare("INSERT INTO users(id,phone,password,body) VALUES(?,?,?,?)")
          .run(entry.id, phone, passwordHash(password), JSON.stringify(entry));
        for (const pond of owned) pond.owner = entry.name;
        return { id: entry.id };
      }
      case "user.delete": {
        admin(user);
        const id = text(input, "id"), users = publicUsers(), target = users.find((entry) => entry.id === id);
        if (!target) throw new InputError("Pengguna tidak ditemukan.", 404);
        if (id === user.id) throw new InputError("Akun sendiri tidak dapat dihapus.", 409);
        if (target.role === "admin" && target.status === "Aktif" &&
          !users.some((entry) => entry.id !== id && entry.role === "admin" && entry.status === "Aktif"))
          throw new InputError("Minimal satu admin aktif harus dipertahankan.", 409);
        if (state.ponds.some((pond) => pond.userId === id))
          throw new InputError("Alihkan penanggung jawab kolam/tambak terlebih dahulu sebelum menghapus akun ini.", 409);
        // Keep the row to preserve historical references and prevent startup seed accounts from reappearing.
        db().prepare("UPDATE users SET body=? WHERE id=?").run(JSON.stringify({ ...target, status: "Nonaktif", deletedAt: now }), id);
        db().prepare("DELETE FROM sessions WHERE user_id=?").run(id);
        return { id };
      }
      case "partner.save": {
        admin(user);
        const id = text(input, "id", false), existing = state.partners.find((p) => p.id === id);
        if (id && !existing) throw new InputError("Mitra tidak ditemukan.", 404);
        const name = text(input, "name", true, 100);
        if (state.partners.some((p) => p.id !== id && p.name.toLowerCase() === name.toLowerCase()))
          throw new InputError("Nama mitra sudah digunakan.", 409);
        const partner = { id: existing?.id ?? newId("partner"), name,
          kind: choice(input, "kind", ["bumdes", "company", "other"]),
          address: text(input, "address", false, 200), createdAt: existing?.createdAt ?? now };
        if (existing) Object.assign(existing, partner);
        else state.partners.push(partner);
        return { id: partner.id };
      }
      case "pond.save": {
        admin(user);
        const id = text(input, "id", false),
          existing = state.ponds.find((p) => p.id === id),
          userId = text(input, "userId"),
          owner = publicUsers().find(
            (u) =>
              u.id === userId && u.role === "petambak" && u.status === "Aktif",
          );
        if (id && !existing)
          throw new InputError("Kolam/Tambak tidak ditemukan.", 404);
        if (!owner) throw new InputError("Pilih petambak aktif.");
        const partnerId = text(input, "partnerId", false) || existing?.partnerId ||
          (state.partners.length === 1 ? state.partners[0].id : "");
        if (!state.partners.some((p) => p.id === partnerId)) throw new InputError("Pilih mitra yang terdaftar.");
        if (owner.partnerId && owner.partnerId !== partnerId) throw new InputError("Penanggung jawab harus berasal dari mitra kolam/tambak ini.");
        if (existing?.partnerId && existing.partnerId !== partnerId)
          throw new InputError("Kolam/tambak tidak dapat dipindah mitra. Daftarkan kolam/tambak baru agar riwayat tetap terkait mitra asal.");
        const name = text(input, "name", true, 100);
        if (state.ponds.some((p) => p.id !== id && p.partnerId === partnerId && p.name.toLowerCase() === name.toLowerCase()))
          throw new InputError("Nama kolam/tambak pada mitra ini sudah digunakan.", 409);
        const area = input.area === null ? "" : input.area === undefined ? existing?.area ?? "" : `${number(input, "area", 0.0001, 100000)} ha`;
        const pond = {
          ...existing,
          id: existing?.id ?? newId("pond"),
          name,
          partnerId,
          kind: input.kind === undefined ? existing?.kind ?? (existing ? "tambak" : "kolam") : choice(input, "kind", ["kolam", "tambak"]),
          location: text(input, "location", true, 200),
          area,
          userId,
          owner: owner.name,
          createdAt: existing?.createdAt ?? now,
          monitoringEnabled: boolean(input, "monitoringEnabled", true),
          doMin: existing?.doMin ?? 4,
          doMax: existing?.doMax ?? 12,
          phMin: existing?.phMin ?? 6.8,
          phMax: existing?.phMax ?? 8.2,
          temperatureMin: existing?.temperatureMin ?? 26,
          temperatureMax: existing?.temperatureMax ?? 32,
        };
        if (existing) Object.assign(existing, pond);
        else state.ponds.push(pond);
        return { id: pond.id };
      }
      case "pond.threshold": {
        const pond = pondAccess(state, user, text(input, "pondId"));
        const ranges = [
          ["doMin", "doMax", 0, 30],
          ["phMin", "phMax", 0, 14],
          ["temperatureMin", "temperatureMax", -10, 60],
        ] as const;
        for (const [a, b, min, max] of ranges) {
          const lower = number(input, a, min, max),
            upper = number(input, b, min, max);
          if (lower >= upper)
            throw new InputError(
              "Batas bawah harus lebih kecil dari batas atas.",
            );
          pond[a] = lower;
          pond[b] = upper;
        }
        for (const metric of OPTIONAL_THRESHOLD_METRICS) {
          const a = `${metric}Min`,
            b = `${metric}Max`;
          // Omitted fields leave prior settings intact; an explicit pair of nulls disables this optional limit.
          if (!(a in input) && !(b in input)) continue;
          pond.qualityLimits ??= {};
          if (input[a] === null && input[b] === null) {
            delete pond.qualityLimits[metric];
            continue;
          }
          const min = number(
            input,
            a,
            METRICS[metric].min,
            METRICS[metric].max,
          );
          const max = number(
            input,
            b,
            METRICS[metric].min,
            METRICS[metric].max,
          );
          if (min >= max)
            throw new InputError(
              `${METRICS[metric].label}: batas bawah harus lebih kecil dari batas atas.`,
            );
          pond.qualityLimits[metric] = { min, max };
        }
        for (const entry of state.alarms.filter(
          (a) =>
            a.pondId === pond.id &&
            a.active &&
            OPTIONAL_THRESHOLD_METRICS.some((metric) => metric === a.code) &&
            !pond.qualityLimits?.[a.code as Metric],
        )) {
          entry.active = false;
          entry.clearedAt = now;
          entry.updatedAt = now;
          entry.actions.push({
            at: now,
            by: user.id,
            note: "Alarm dinonaktifkan karena batas parameter dihapus dari konfigurasi.",
          });
        }
        const newestByMetric = new Map<string, Reading>();
        for (const reading of state.readings.filter(
          (r) => r.pondId === pond.id,
        )) {
          const source = reading.deviceId ?? "manual";
          for (const metric of Object.keys(reading.values)) {
            const key = `${source}:${metric}`;
            if (
              !newestByMetric.has(key) ||
              newestByMetric.get(key)!.timestamp < reading.timestamp
            )
              newestByMetric.set(key, reading);
          }
        }
        for (const reading of new Set(newestByMetric.values())) {
          const device = state.devices.find((d) => d.id === reading.deviceId);
          if (
            Date.now() - Date.parse(reading.timestamp) <=
            (device?.staleAfterSeconds ?? 900) * 1000
          )
            assessReading(state, reading, device);
        }
        return { id: pond.id };
      }
      case "device.save": {
        admin(user);
        const pondId = text(input, "pondId");
        pondAccess(state, user, pondId);
        const id = text(input, "id", false),
          existing = id ? deviceAccess(state, user, id) : undefined;
        const requestedId = text(input, "deviceId", false, 100);
        if (existing && requestedId && requestedId !== existing.id)
          throw new InputError("Device ID tidak dapat diubah karena terhubung dengan riwayat perangkat.");
        const deviceId = existing?.id ?? (requestedId || newId("device"));
        if (!/^[a-zA-Z0-9-]{1,100}$/.test(deviceId) || deviceId.startsWith("dashboard-"))
          throw new InputError("Device ID harus 1–100 huruf, angka atau tanda hubung.");
        if (!existing && state.devices.some((device) => device.id === deviceId))
          throw new InputError("Device ID sudah terdaftar.", 409);
        const clientId = mqttIdentity(text(input, "mqttClientId", false, 100) || existing?.mqttClientId || deviceId, "Client ID");
        const username = mqttIdentity(text(input, "mqttUsername", false, 100) || existing?.mqttUsername || deviceId, "Username MQTT");
        if (state.devices.some((device) => device.id !== deviceId &&
            ((device.mqttClientId ?? device.id) === clientId || (device.mqttUsername ?? device.id) === username)))
          throw new InputError("Client ID atau username MQTT sudah digunakan perangkat lain.", 409);
        const password = devicePassword(input);
        if (existing && existing.pondId !== pondId)
          throw new InputError(
            "Perangkat dengan riwayat tidak dapat dipindah kolam/tambak. Daftarkan perangkat baru.",
          );
        const device: Device = {
          ...existing,
          id: deviceId,
          mqttClientId: clientId,
          mqttUsername: username,
          pondId,
          name: text(input, "name", true, 100),
          kind: choice(input, "kind", ["water", "aerator"]),
          enabled: boolean(input, "enabled", true),
          brushEnabled: boolean(input, "brushEnabled", existing?.brushEnabled ?? false),
          createdAt: existing?.createdAt ?? now,
          staleAfterSeconds: number(input, "staleAfterSeconds", 10, 86400, 120),
          offlineAfterSeconds: number(
            input,
            "offlineAfterSeconds",
            20,
            604800,
            600,
          ),
          baselineW: number(input, "baselineW", 0, 1000000, 0),
          minPowerW: number(input, "minPowerW", 0, 1000000, 1),
          maxPowerW: number(input, "maxPowerW", 0.01, 1000000, 1000),
          expectedOn: boolean(input, "expectedOn", true),
          anomalySeconds: number(input, "anomalySeconds", 10, 86400, 120),
          calibration: existing?.calibration ?? {},
        };
        if (device.staleAfterSeconds >= device.offlineAfterSeconds)
          throw new InputError(
            "Batas data terlambat harus lebih kecil dari batas offline.",
          );
        if (device.minPowerW >= device.maxPowerW)
          throw new InputError(
            "Daya minimum harus lebih kecil dari daya maksimum.",
          );
        if (existing) {
          Object.assign(existing, device);
          if (password) {
            db().prepare("UPDATE device_keys SET hash=? WHERE device_id=?").run(`scrypt:${passwordHash(password)}`, device.id);
            return deviceCredentials(device, password);
          }
          return { id: device.id, clientId: device.mqttClientId, username: device.mqttUsername };
        }
        state.devices.push(device);
        const apiKey = password || randomBytes(32).toString("hex");
        db()
          .prepare("INSERT INTO device_keys VALUES(?,?)")
          .run(device.id, password ? `scrypt:${passwordHash(apiKey)}` : digest(apiKey));
        return deviceCredentials(device, apiKey);
      }
      case "device.rotate": {
        admin(user);
        const password = devicePassword(input);
        const device = deviceAccess(state, user, text(input, "deviceId")),
          apiKey = password || randomBytes(32).toString("hex");
        db()
          .prepare("UPDATE device_keys SET hash=? WHERE device_id=?")
          .run(password ? `scrypt:${passwordHash(apiKey)}` : digest(apiKey), device.id);
        return deviceCredentials(device, apiKey);
      }
      case "reading.manual": {
        addReading(state, input, undefined, user);
        return { saved: true };
      }
      case "alarm.update": {
        const entry = state.alarms.find((a) => a.id === text(input, "id"));
        if (!entry) throw new InputError("Alarm tidak ditemukan.", 404);
        pondAccess(state, user, entry.pondId);
        if (boolean(input, "acknowledge")) {
          entry.acknowledgedAt = now;
          entry.acknowledgedBy = user.name;
        }
        const note = text(input, "note", false);
        if (note) entry.actions.push({ at: now, by: user.name, note });
        const assignedTo = text(input, "assignedTo", false);
        if (assignedTo) {
          const target = publicUsers().find(
            (u) => u.id === assignedTo && u.status === "Aktif",
          );
          if (
            !target ||
            !(
              state.ponds.some((p) => p.id === entry.pondId && canAccessPond(target, p))
            )
          )
            throw new InputError(
              "Penanggung jawab harus admin atau pemilik kolam/tambak.",
            );
          entry.assignedTo = target.id;
        }
        entry.updatedAt = now;
        return { id: entry.id };
      }
      case "cycle.create": {
        const pondId = text(input, "pondId");
        pondAccess(state, user, pondId);
        if (
          state.cycles.some((c) => c.pondId === pondId && c.status === "active")
        )
          throw new InputError(
            "Kolam/Tambak masih memiliki siklus aktif. Tutup siklus lama terlebih dahulu.",
          );
        const stockedCount = number(input, "stockedCount", 1, 100000000);
        if (!Number.isInteger(stockedCount))
          throw new InputError("Jumlah tebar harus bilangan bulat.");
        const entry = {
          id: newId("cycle"),
          pondId,
          name: text(input, "name", true, 100),
          species: text(input, "species", true, 100),
          startAt: date(input, "startAt", false),
          status: "active" as const,
          stockedCount,
          initialBiomassKg: number(input, "initialBiomassKg", 0, 10000000),
          createdAt: now,
        };
        state.cycles.push(entry);
        return { id: entry.id };
      }
      case "cycle.close": {
        const entry = state.cycles.find((c) => c.id === text(input, "id"));
        if (!entry) throw new InputError("Siklus tidak ditemukan.", 404);
        pondAccess(state, user, entry.pondId);
        const endAt = date(input, "endAt", false);
        if (
          endAt < entry.startAt ||
          state.journals.some(
            (j) => j.cycleId === entry.id && j.timestamp > endAt,
          )
        )
          throw new InputError(
            "Tanggal tutup harus setelah mulai siklus dan catatan terakhir.",
          );
        entry.status = "closed";
        entry.endAt = endAt;
        return { id: entry.id };
      }
      case "journal.create": {
        const cycle = state.cycles.find((c) => c.id === text(input, "cycleId"));
        if (!cycle) throw new InputError("Siklus tidak ditemukan.", 404);
        pondAccess(state, user, cycle.pondId);
        if (cycle.status !== "active")
          throw new InputError("Siklus sudah ditutup.");
        const kind = choice(
            input,
            "kind",
            Object.keys(JOURNAL_LABELS) as (keyof typeof JOURNAL_LABELS)[],
          ),
          timestamp = date(input, "timestamp", false),
          quantity = number(input, "quantity", 0, 100000000, 0);
        if (timestamp < cycle.startAt)
          throw new InputError("Catatan tidak boleh sebelum tanggal tebar.");
        if (
          ["feed", "mortality", "sampling", "harvest"].includes(kind) &&
          quantity <= 0
        )
          throw new InputError("Jumlah harus lebih besar dari nol.");
        if (
          kind === "mortality" &&
          (!Number.isInteger(quantity) ||
            state.journals
              .filter((j) => j.cycleId === cycle.id && j.kind === "mortality")
              .reduce((sum, j) => sum + j.quantity, quantity) >
              cycle.stockedCount)
        )
          throw new InputError(
            "Kematian harus bilangan bulat dan tidak boleh melebihi jumlah tebar.",
          );
        if (kind === "water" && quantity > 100)
          throw new InputError("Penggantian air maksimum 100%.");
        const entry = {
          id: newId("journal"),
          pondId: cycle.pondId,
          cycleId: cycle.id,
          kind,
          timestamp,
          quantity,
          cost: number(input, "cost", 0, 100000000000, 0),
          note: text(input, "note", true, 2000),
          by: user.name,
          createdAt: now,
        };
        state.journals.push(entry);
        return { id: entry.id };
      }
      case "maintenance.create": {
        const device = deviceAccess(state, user, text(input, "deviceId")),
          kind = choice(input, "kind", ["calibration", "cleaning", "service"]);
        const entry = {
          id: newId("maintenance"),
          pondId: device.pondId,
          deviceId: device.id,
          kind,
          dueAt: date(input, "dueAt"),
          status: "planned" as const,
          note: text(input, "note", true, 2000),
          by: user.name,
          cost: number(input, "cost", 0, 100000000000, 0),
        };
        state.maintenance.push(entry);
        return { id: entry.id };
      }
      case "maintenance.complete": {
        const entry = state.maintenance.find((m) => m.id === text(input, "id"));
        if (!entry) throw new InputError("Pekerjaan tidak ditemukan.", 404);
        const device = deviceAccess(state, user, entry.deviceId);
        if (entry.status === "done")
          throw new InputError("Pekerjaan sudah selesai.");
        if (entry.kind === "calibration") {
          const metric = choice(
            input,
            "metric",
            Object.keys(METRICS) as Metric[],
          );
          if (
            ["energy", "power", "current", "voltage", "powerFactor"].includes(
              metric,
            )
          )
            throw new InputError(
              "Meter listrik harus dikalibrasi pada perangkat; koreksi aplikasi hanya untuk sensor air.",
            );
          const scale = number(input, "scale", 0.001, 100),
            offset = number(input, "offset", -1000, 1000);
          entry.metric = metric;
          entry.scale = scale;
          entry.offset = offset;
          device.calibration[metric] = { scale, offset, at: now };
        }
        entry.status = "done";
        entry.completedAt = now;
        entry.by = user.name;
        entry.note += `\nHasil: ${text(input, "note", true, 2000)}`;
        return { id: entry.id };
      }
      case "settings.save": {
        admin(user);
        const factor =
          input.carbonFactor === null
            ? null
            : number(input, "carbonFactor", 0, 5);
        const source = text(input, "carbonSource", false),
          year = text(input, "carbonYear", false),
          region = text(input, "carbonRegion", false);
        if (factor !== null && (!source || !/^20\d{2}$/.test(year) || !region))
          throw new InputError(
            "Faktor karbon memerlukan sumber, tahun (20xx), dan wilayah.",
          );
        state.settings = {
          tariffPerKwh: number(input, "tariffPerKwh", 0, 100000),
          carbonFactor: factor,
          carbonSource: source,
          carbonYear: year,
          carbonRegion: region,
          notificationCooldownMinutes: number(
            input,
            "notificationCooldownMinutes",
            1,
            1440,
          ),
        };
        return { saved: true };
      }
      case "ai.forecast":
        return forecast(state, user, input);
      case "ai.feedback": {
        const entry = state.aiRuns.find((r) => r.id === text(input, "id"));
        if (!entry) throw new InputError("Peramalan tidak ditemukan.", 404);
        pondAccess(state, user, entry.pondId);
        entry.feedback = choice(input, "feedback", [
          "helpful",
          "unhelpful",
          "applied",
        ] as const);
        entry.note = text(input, "note", true, 2000);
        entry.feedbackBy = user.name;
        return { id: entry.id };
      }
      case "notification.retry": {
        admin(user);
        const entry = state.notifications.find(
          (n) => n.id === text(input, "id"),
        );
        if (!entry) throw new InputError("Notifikasi tidak ditemukan.", 404);
        if (entry.status === "sent")
          throw new InputError("Notifikasi sudah terkirim.");
        entry.status = channelStatus()[entry.channel]
          ? "pending"
          : "unconfigured";
        entry.attempts = 0;
        entry.lastAttemptAt = undefined;
        return { id: entry.id };
      }
      default:
        throw new InputError("Tindakan tidak dikenal.");
    }
  });
}
export function snapshot(user: AppUser): Snapshot {
  // Reconcile on dashboard reads as well as ingest, so loss of telemetry creates an alarm.
  mutateState((state) => reconcile(state));
  const state = readState(),
    ids = new Set(
      state.ponds
        .filter((p) => canAccessPond(user, p))
        .map((p) => p.id),
    );
  const filtered = {
    partners: state.partners.filter((partner) => user.role === "admin" || user.partnerId === partner.id ||
      state.ponds.some((pond) => ids.has(pond.id) && pond.partnerId === partner.id)),
    ponds: state.ponds.filter((p) => ids.has(p.id)),
    devices: state.devices.filter((d) => ids.has(d.pondId)),
    readings: state.readings.filter((r) => ids.has(r.pondId)),
    alarms: state.alarms.filter((a) => ids.has(a.pondId)),
    cycles: state.cycles.filter((c) => ids.has(c.pondId)),
    journals: state.journals.filter((j) => ids.has(j.pondId)),
    maintenance: state.maintenance.filter((m) => ids.has(m.pondId)),
    aiRuns: state.aiRuns.filter((r) => ids.has(r.pondId)),
    notifications: state.notifications.filter((n) => ids.has(n.pondId)),
  };
  return {
    ...filtered,
    user,
    users: publicUsers().filter(
      (u) => user.role === "admin" || u.id === user.id,
    ),
    settings: state.settings,
    now: new Date().toISOString(),
    channels: channelStatus(),
    totalReadings: filtered.readings.length,
  };
}
let sending = false;
export async function deliverNotifications() {
  if (sending) return;
  sending = true;
  try {
    const jobs = mutateState((state) => {
      const pending = state.notifications
        .filter(
          (n) =>
            (n.status === "pending" ||
              (n.status === "failed" &&
                Date.now() - Date.parse(n.lastAttemptAt ?? n.createdAt) >=
                  Math.min(15, 2 ** Math.max(0, n.attempts - 1)) * 60000) ||
              (n.status === "sending" &&
                Date.now() - Date.parse(n.lastAttemptAt!) > 300000)) &&
            n.attempts < 5,
        )
        .slice(0, 3);
      for (const entry of pending) {
        entry.status = "sending";
        entry.attempts++;
        entry.lastAttemptAt = new Date().toISOString();
      }
      return pending;
    });
    const state = readState();
    await Promise.all(
      jobs.map(async (entry) => {
        const event = state.alarms.find((a) => a.id === entry.alarmId);
        if (!event) return;
        const message = `EBII ${event.severity === "critical" ? "BAHAYA" : "PERHATIAN"}\n${state.ponds.find((p) => p.id === event.pondId)?.name}\n${event.title}\nStatus saat pengiriman: ${event.active ? "aktif" : "sudah pulih / dinonaktifkan"}\n${event.createdAt}\nBuka dashboard untuk mencatat tindak lanjut.`;
        let error = "";
        const configured = channelStatus()[entry.channel];
        try {
          if (configured) {
            const response =
              entry.channel === "telegram"
                ? await fetch(
                    `https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendMessage`,
                    {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        chat_id: process.env.TELEGRAM_CHAT_ID,
                        text: message,
                      }),
                      signal: AbortSignal.timeout(8000),
                    },
                  )
                : await fetch(
                    `https://graph.facebook.com/${process.env.WHATSAPP_API_VERSION || "v23.0"}/${process.env.WHATSAPP_PHONE_ID}/messages`,
                    {
                      method: "POST",
                      headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`,
                      },
                      body: JSON.stringify({
                        messaging_product: "whatsapp",
                        to: process.env.WHATSAPP_RECIPIENT,
                        type: "template",
                        template: {
                          name: process.env.WHATSAPP_TEMPLATE,
                          language: {
                            code: process.env.WHATSAPP_LANGUAGE || "id",
                          },
                          components: [
                            {
                              type: "body",
                              parameters: [
                                {
                                  type: "text",
                                  text: message.replace(/\s+/g, " ").trim(),
                                },
                              ],
                            },
                          ],
                        },
                      }),
                      signal: AbortSignal.timeout(8000),
                    },
                  );
            if (!response.ok)
              error = `Penyedia menolak pengiriman (HTTP ${response.status}). Periksa kredensial, penerima, dan template.`;
            else {
              const receipt = await response.json();
              if (
                entry.channel === "telegram"
                  ? receipt.ok !== true
                  : !receipt.messages?.[0]?.id
              )
                error =
                  "Penyedia tidak memberikan bukti penerimaan permintaan. Periksa konfigurasi kanal.";
            }
          }
        } catch {
          error =
            "Pengiriman gagal atau timeout. Coba ulang setelah memeriksa koneksi.";
        }
        mutateState((current) => {
          const item = current.notifications.find((n) => n.id === entry.id);
          if (item) {
            item.status = !configured
              ? "unconfigured"
              : error
                ? "failed"
                : "sent";
            item.error = error || undefined;
          }
        });
      }),
    );
  } finally {
    sending = false;
  }
}
