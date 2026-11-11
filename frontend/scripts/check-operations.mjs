import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";
const base = process.env.EBII_TEST_URL || "http://127.0.0.1:3104";
assert(
  ["localhost", "127.0.0.1", "[::1]"].includes(new URL(base).hostname),
  "This write test must only target an isolated local database.",
);
let checks = 0;
const check = (condition, message) => {
  assert(condition, message);
  checks++;
};
async function request(
  path,
  { cookie = "", method = "GET", body, headers = {}, status = 200 } = {},
) {
  const response = await fetch(base + path, {
    method,
    headers: {
      ...(cookie ? { Cookie: cookie } : {}),
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(30000),
  });
  const result = await response.json();
  assert.equal(response.status, status, JSON.stringify(result));
  checks++;
  return { result, cookie: response.headers.get("set-cookie")?.split(";")[0] };
}
const { result: health } = await request("/api/health");
check(health.storage === "sqlite", "Durable storage health");
await request("/api/operations", { status: 401 });
await request("/api/auth", {
  method: "POST",
  body: { phoneNumber: "081234560001", password: "invalid" },
  status: 401,
});
const { cookie: admin } = await request("/api/auth", {
  method: "POST",
  body: {
    phoneNumber: "081234560001",
    password: process.env.EBII_TEST_ADMIN_PASSWORD || "Admin123!",
  },
});
const { cookie: farmer } = await request("/api/auth", {
  method: "POST",
  body: { phoneNumber: "081234560002", password: "Budi123!" },
});
const act = async (body, cookie = admin, status = 200) =>
  (await request("/api/operations", { method: "POST", body, cookie, status }))
    .result;
await act({ action: "unknown" }, admin, 400);
await request("/api/operations", {
  method: "POST",
  cookie: admin,
  body: { action: "unknown" },
  headers: { Origin: "https://evil.example" },
  status: 403,
});
const tag = Date.now();
const initial = (await request("/api/operations", { cookie: admin })).result;
const { result: { id: foreignPondId } } = await act({ action: "pond.save", partnerId: initial.partners[0].id,
  name: `Foreign QA ${tag}`, location: "Isolated QA", userId: "user-003", kind: "tambak", area: null });
const {
  result: { id: pondId },
} = await act({
  action: "pond.save",
  partnerId: initial.partners[0].id,
  name: `Uji integrasi ${tag}`,
  location: "Database pengujian lokal",
  area: 0.01,
  userId: "user-002",
  monitoringEnabled: true,
});
await act(
  {
    action: "pond.save",
    name: "Tidak boleh",
    location: "Uji",
    area: 1,
    userId: "user-002",
  },
  farmer,
  403,
);
const deviceInput = {
  action: "device.save",
  pondId,
  name: `Aerator uji ${tag}`,
  kind: "aerator",
  enabled: true,
  staleAfterSeconds: 60,
  offlineAfterSeconds: 120,
  baselineW: 30,
  minPowerW: 10,
  maxPowerW: 50,
  expectedOn: true,
  anomalySeconds: 10,
};
const {
  result: { id: deviceId, apiKey },
} = await act(deviceInput);
const {
  result: { id: waterId, apiKey: waterKey },
} = await act({
  ...deviceInput,
  name: "Sensor air uji",
  kind: "water",
  staleAfterSeconds: 10,
  offlineAfterSeconds: 20,
});
const iso = (offset) => new Date(Date.now() + offset).toISOString();
async function send(key, payload, status = 200) {
  return (
    await request("/api/telemetry", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}` },
      body: payload,
      status,
    })
  ).result;
}
await send(
  "invalid",
  { deviceId, timestamp: iso(0), values: { power: 22 } },
  401,
);
await send(apiKey, { deviceId, timestamp: iso(0), values: { ph: 15 } }, 400);
let before = (await request("/api/operations", { cookie: admin })).result
  .readings.length;
await send(
  apiKey,
  {
    deviceId,
    readings: [
      { timestamp: iso(-30000), values: { power: 22 } },
      { timestamp: iso(-1000), values: { power: -1 } },
    ],
  },
  400,
);
check(
  (await request("/api/operations", { cookie: admin })).result.readings
    .length === before,
  "Invalid batches roll back atomically",
);
const lowA = iso(-25000),
  lowB = iso(-5000);
const batch = {
  deviceId,
  readings: [
    { timestamp: lowA, values: { power: 0, energy: 1 }, running: false },
    { timestamp: lowB, values: { power: 0, energy: 1.01 }, running: false },
  ],
};
check((await send(apiKey, batch)).inserted === 2, "Real telemetry accepted");
check(
  (await send(apiKey, batch)).duplicates === 2,
  "Duplicate packets ignored",
);
let snapshot = (await request("/api/operations", { cookie: admin })).result;
check(
  snapshot.alarms.some(
    (a) => a.deviceId === deviceId && a.code === "no-load" && a.active,
  ),
  "Sustained no-load creates alarm",
);
await send(apiKey, {
  deviceId,
  timestamp: iso(0),
  values: {
    power: 22,
    energy: 1.02,
    voltage: 220,
    current: 0.12,
    powerFactor: 0.9,
  },
  running: true,
});
snapshot = (await request("/api/operations", { cookie: admin })).result;
check(
  snapshot.alarms.some(
    (a) => a.deviceId === deviceId && a.code === "no-load" && !a.active,
  ),
  "Recovery clears condition without inventing acknowledgement",
);
const alarm = snapshot.alarms.find(
  (a) => a.deviceId === deviceId && a.code === "no-load",
);
await act(
  {
    action: "alarm.update",
    id: alarm.id,
    acknowledge: true,
    assignedTo: "user-002",
    note: "Motor diperiksa pada pengujian otomatis.",
  },
  farmer,
);
await act(
  {
    action: "reading.manual",
    pondId: foreignPondId,
    timestamp: iso(0),
    values: { do: 5 },
    note: "Akses tidak boleh",
  },
  farmer,
  403,
);
await act(
  {
    action: "reading.manual",
    pondId,
    timestamp: iso(-100),
    values: { do: 2.5, ph: 7.4, temperature: 28 },
    note: "Pembacaan manual pengujian",
  },
  farmer,
);
const thresholdInput = {
  action: "pond.threshold",
  pondId,
  doMin: 4,
  doMax: 12,
  phMin: 6.8,
  phMax: 8.2,
  temperatureMin: 26,
  temperatureMax: 32,
  ammoniaMin: 0,
  ammoniaMax: 0.5,
};
await act(thresholdInput, farmer);
await act({ ...thresholdInput, ammoniaMin: 1, ammoniaMax: 0.5 }, farmer, 400);
const manualTime = iso(-50);
await act(
  {
    action: "reading.manual",
    pondId,
    timestamp: manualTime,
    values: { ammonia: 1 },
    note: "Pengujian ambang kimia opsional",
  },
  farmer,
);
await act(
  {
    action: "reading.manual",
    pondId,
    timestamp: manualTime,
    values: { ammonia: 1 },
    note: "Duplikat manual harus jelas",
  },
  farmer,
  409,
);
snapshot = (await request("/api/operations", { cookie: farmer })).result;
check(
  snapshot.alarms.some(
    (a) => a.pondId === pondId && a.code === "ammonia" && a.active,
  ),
  "Configured optional chemistry threshold creates alarm",
);
check(
  snapshot.readings.some(
    (r) => r.timestamp === manualTime && r.recordedBy === "user-002",
  ),
  "Manual readings retain operator audit",
);
await act({ ...thresholdInput, ammoniaMin: null, ammoniaMax: null }, farmer);
check(
  !(await request("/api/operations", { cookie: farmer })).result.ponds.find(
    (p) => p.id === pondId,
  ).qualityLimits.ammonia,
  "Optional chemistry threshold can be disabled explicitly",
);
const {
  result: { id: maintenanceId },
} = await act(
  {
    action: "maintenance.create",
    deviceId: waterId,
    kind: "calibration",
    dueAt: iso(0),
    cost: 10000,
    note: "Alat referensi uji",
  },
  farmer,
);
await act(
  {
    action: "maintenance.complete",
    id: maintenanceId,
    metric: "do",
    scale: 1,
    offset: 0.2,
    note: "Offset diverifikasi terhadap alat referensi.",
  },
  farmer,
);
await send(waterKey, {
  deviceId: waterId,
  timestamp: iso(0),
  values: { do: 4, ph: 7.3, temperature: 28, signalDbm: -65, signalStrength: 87 },
});
snapshot = (await request("/api/operations", { cookie: admin })).result;
check(
  snapshot.readings.some(
    (r) =>
      r.deviceId === waterId && r.values.do === 4.2 && r.rawValues.do === 4,
  ),
  "Calibration preserves raw data and corrects new readings",
);
check(snapshot.readings.some((r) => r.deviceId === waterId && r.values.signalDbm === -65 && r.values.signalStrength === 87 && r.rawValues.signalDbm === -65),
  "New dBm and original percentage values coexist without rewriting history");
await send(waterKey, { deviceId: waterId, timestamp: iso(10), values: { signalDbm: 87 } }, 400);
await send(waterKey, { deviceId: waterId, timestamp: iso(20), values: { signalDbm: -201 } }, 400);
await act({ action: "reading.manual", pondId, timestamp: iso(30), values: { signalDbm: -72, temperature: 28, ph: 7.4, ammonia: 0, nitrate: 15, nitrite: 0.08 }, note: "Enam parameter pada basis data pengujian terisolasi." }, farmer);
const extended = { signalDbm: -65, temperature: 28.5, ph: 7.4, ammonia: 0.12, nitrate: 15, nitrite: 0.08,
  do: 6.2, salinity: 15, voltage: 220, current: 0.5, power: 99, energy: 125.5, powerFactor: 0.9, frequently: 50.1 };
const extendedTime = iso(100);
await send(waterKey, { deviceId: waterId, timestamp: extendedTime, values: extended });
snapshot = (await request("/api/operations", { cookie: farmer })).result;
const extendedStored = snapshot.readings.find((r) => r.deviceId === waterId && r.timestamp === extendedTime);
check(Object.entries(extended).every(([key, value]) => extendedStored.rawValues[key] === value), "All 14 numeric fields retain raw values in SQLite");
check(extendedStored.values.frequently === 50.1, "values.frequently preserves fractional Hz without conversion");
check(extendedStored.values.do === 6.4 && extendedStored.values.salinity === 15 && extendedStored.values.energy === 125.5, "DO calibration and unmodified salinity/kWh coexist in one gateway");
for (const [metric, invalid] of [["salinity", -1], ["salinity", 101], ["do", 31], ["energy", -0.1], ["powerFactor", 1.1], ["salinity", "15"], ["salinity", null], ["frequently", -1], ["frequently", 1001], ["frequently", "50"], ["frequently", null]])
  await send(waterKey, { deviceId: waterId, timestamp: iso(200), values: { [metric]: invalid } }, 400);
for (const [index, frequently] of [0, 1000].entries()) {
  const timestamp = iso(210 + index);
  await send(waterKey, { deviceId: waterId, timestamp, values: { frequently } });
  const latest = (await request("/api/operations", { cookie: farmer })).result;
  check(latest.readings.some((r) => r.deviceId === waterId && r.timestamp === timestamp && r.values.frequently === frequently && r.rawValues.frequently === frequently), "Frequency API accepts either boundary including zero");
}
await act({ action: "pond.threshold", pondId, doMin: 4, doMax: 12, phMin: 6.8, phMax: 8.2,
  temperatureMin: 26, temperatureMax: 32, salinityMin: 10, salinityMax: 25 }, farmer);
await send(waterKey, { deviceId: waterId, timestamp: iso(300), values: { salinity: 30 } });
snapshot = (await request("/api/operations", { cookie: farmer })).result;
check(snapshot.alarms.some((a) => a.deviceId === waterId && a.code === "salinity" && a.active), "Salinity beyond configured ppt bounds raises an alarm");
await send(waterKey, { deviceId: waterId, timestamp: iso(-100000), values: { salinity: 15 } });
snapshot = (await request("/api/operations", { cookie: farmer })).result;
check(snapshot.alarms.some((a) => a.deviceId === waterId && a.code === "salinity" && a.active), "Late in-range salinity does not clear current alarm evidence");
await send(waterKey, { deviceId: waterId, timestamp: iso(400), values: { salinity: 15 } });
snapshot = (await request("/api/operations", { cookie: farmer })).result;
check(!snapshot.alarms.some((a) => a.deviceId === waterId && a.code === "salinity" && a.active), "Newer in-range salinity clears the alarm");
await act({ action: "reading.manual", pondId, timestamp: iso(500), values: extended, note: "Input lengkap DO, salinitas, dan meter; bukan telemetri IoT." }, farmer);
snapshot = (await request("/api/operations", { cookie: farmer })).result;
check(snapshot.readings.some((r) => r.values.signalDbm === -72 && r.recordedBy === "user-002"), "Farmer manual dBm keeps operator audit and access scope");
const {
  result: { id: cycleId },
} = await act(
  {
    action: "cycle.create",
    pondId,
    name: "Siklus uji",
    species: "Nila",
    startAt: iso(-86400000),
    stockedCount: 1000,
    initialBiomassKg: 10,
  },
  farmer,
);
await act(
  {
    action: "cycle.create",
    pondId,
    name: "Siklus ganda",
    species: "Nila",
    startAt: iso(-86400000),
    stockedCount: 1000,
    initialBiomassKg: 10,
  },
  farmer,
  400,
);
for (const [kind, quantity, cost] of [
  ["feed", 100, 150000],
  ["mortality", 50, 0],
  ["sampling", 20, 0],
  ["harvest", 100, 0],
  ["expense", 0, 50000],
])
  await act(
    {
      action: "journal.create",
      cycleId,
      kind,
      timestamp: iso(-1000),
      quantity,
      cost,
      note: "Catatan pengujian otomatis.",
    },
    farmer,
  );
await act(
  {
    action: "journal.create",
    cycleId,
    kind: "mortality",
    timestamp: iso(-500),
    quantity: 1001,
    cost: 0,
    note: "Nilai tidak valid",
  },
  farmer,
  400,
);
await act({ action: "cycle.close", id: cycleId, endAt: iso(0) }, farmer);
await act(
  {
    action: "journal.create",
    cycleId,
    kind: "feed",
    timestamp: iso(0),
    quantity: 1,
    cost: 0,
    note: "Siklus ditutup",
  },
  farmer,
  400,
);
await act({
  action: "settings.save",
  tariffPerKwh: 1500,
  carbonFactor: 0.5,
  carbonSource: "Faktor khusus pengujian, bukan faktor produksi",
  carbonYear: "2026",
  carbonRegion: "Uji lokal",
  notificationCooldownMinutes: 30,
});
await act(
  {
    action: "settings.save",
    tariffPerKwh: 1500,
    carbonFactor: 0.5,
    carbonSource: "",
    carbonYear: "",
    carbonRegion: "",
    notificationCooldownMinutes: 30,
  },
  admin,
  400,
);
for (let i = 0; i < 16; i++)
  await act(
    {
      action: "reading.manual",
      pondId,
      timestamp: iso(-60 * 60000 + i * 4 * 60000),
      values: {
        ph: 7.0 + i * 0.03,
        temperature: 28 + i * 0.1,
        do: 5 + i * 0.05,
      },
      note: "Deret waktu khusus uji model",
    },
    farmer,
  );
const { result: forecast } = await act(
  {
    action: "ai.forecast",
    pondId,
    deviceId: "",
    metric: "ph",
    horizonMinutes: 15,
  },
  farmer,
);
check(
  Number.isFinite(forecast.mae) &&
    Number.isFinite(forecast.baselineMae) &&
    forecast.count >= 6,
  "Chronological holdout metrics exist",
);
check(forecast.confidence === undefined, "No fabricated confidence percentage");
await act(
  {
    action: "ai.feedback",
    id: forecast.id,
    feedback: "helpful",
    note: "Model memiliki data dan penjelasan validasi.",
  },
  farmer,
);
snapshot = (await request("/api/operations", { cookie: farmer })).result;
check(
  snapshot.ponds.every((p) => p.userId === "user-002"),
  "Farmer reads only assigned ponds",
);
check(
  snapshot.users.every((u) => u.id === "user-002"),
  "Private user roster scoped",
);
check(
  !JSON.stringify(snapshot).includes(apiKey) &&
    !JSON.stringify(snapshot).includes(waterKey),
  "API keys never returned in snapshots",
);
const {
  result: { apiKey: rotated },
} = await act({ action: "device.rotate", deviceId });
await send(apiKey, { deviceId, timestamp: iso(0), values: { power: 22 } }, 401);
await send(rotated, {
  deviceId,
  timestamp: iso(0),
  values: { power: 22, energy: 1.03 },
  running: true,
});
await act({ action: "device.rotate", deviceId, password: "short" }, admin, 400);
await act({ action: "device.rotate", deviceId, password: "Replacement123!" }, farmer, 403);
const { result: replacement } = await act({ action: "device.rotate", deviceId, password: "Replacement123!" });
check(replacement.apiKey === "Replacement123!" && replacement.password === replacement.apiKey, "Admin can set a custom device password during rotation");
await send(rotated, { deviceId, timestamp: iso(0), values: { power: 22 } }, 401);
await send(replacement.apiKey, { deviceId, timestamp: iso(0), values: { power: 22 } });
await act({ ...deviceInput, id: deviceId, enabled: false });
await send(
  replacement.apiKey,
  { deviceId, timestamp: iso(0), values: { power: 22 } },
  409,
);
console.log(
  `PASS ${checks} checks before timed offline detection; waiting 22s…`,
);
await delay(22000);
snapshot = (await request("/api/operations", { cookie: farmer })).result;
check(
  snapshot.alarms.some(
    (a) => a.deviceId === waterId && a.code === "offline" && a.active,
  ),
  "Missing telemetry creates offline alarm",
);
check(
  snapshot.notifications.every((n) => ["queued", "sending", "sent", "failed", "unknown", "canceled"].includes(n.status)),
  "Notification history exposes only actual WhatsApp delivery states",
);
check(
  snapshot.cycles.some((c) => c.id === cycleId && c.status === "closed"),
  "Cycle state survives independent requests",
);
const { result: nitrogenDevice } = await act({ action: "device.save", pondId, kind: "water", name: "Nitrogen precision QA" });
const nitrogenRule = { action: "device.nitrogen", deviceId: nitrogenDevice.id, ammoniaForm: "nh3", nitriteScale: 0.1, temporary: true, zeroReference: 0.002 };
await act(nitrogenRule, farmer, 403);
for (const patch of [{ ammoniaForm: "invalid" }, { ammoniaForm: "unknown" }, { nitriteScale: 0 }, { zeroReference: -1 }, { zeroReference: "0.002" }])
  await act({ ...nitrogenRule, ...patch }, admin, 400);
await act(nitrogenRule);
const nitrogenAt = Date.now() - 1000;
const nitrogenPacket = (index, values) => ({ deviceId: nitrogenDevice.id, timestamp: new Date(nitrogenAt + index).toISOString(), values });
const zeroPacket = nitrogenPacket(0, { ammonia: 0, nitrite: 0.1, nitrate: 4, ph: 7.4, temperature: 30 });
await send(nitrogenDevice.apiKey, zeroPacket);
await send(nitrogenDevice.apiKey, zeroPacket);
let nitrogenSnapshot = (await request("/api/operations", { cookie: admin })).result;
let nitrogenRows = nitrogenSnapshot.readings.filter((reading) => reading.deviceId === nitrogenDevice.id);
check(nitrogenRows.length === 1, "A retry cannot apply nitrogen correction twice");
check(nitrogenRows[0].rawValues.ammonia === 0 && nitrogenRows[0].values.ammonia === 0.002 && nitrogenRows[0].nitrogen.temporary, "Zero reference preserves raw zero and explicitly marks temporary ammonia");
check(Math.abs(nitrogenRows[0].values.nitrite - 0.01) < 1e-12 && nitrogenRows[0].rawValues.nitrite === 0.1, "Nitrite correction retains raw scale and corrects incoming values");
check(nitrogenRows[0].values.nitrite === 0.01, "Stored nitrite correction has no binary arithmetic tail");
check(!nitrogenSnapshot.alarms.some((alarm) => alarm.deviceId === nitrogenDevice.id && alarm.code === "ammonia"), "Temporary ammonia cannot create measured threshold evidence");
await send(nitrogenDevice.apiKey, nitrogenPacket(1, { ammonia: 0.00456789, nitrite: 0.2 }));
await send(nitrogenDevice.apiKey, nitrogenPacket(2, { nitrate: 5 }));
nitrogenSnapshot = (await request("/api/operations", { cookie: admin })).result;
nitrogenRows = nitrogenSnapshot.readings.filter((reading) => reading.deviceId === nitrogenDevice.id);
check(nitrogenRows.some((reading) => reading.values.ammonia === 0.00456789 && !reading.nitrogen.temporary), "A positive sensor reading immediately replaces the temporary value without truncation");
check(nitrogenRows.some((reading) => reading.values.nitrate === 5 && reading.values.ammonia === undefined), "A missing ammonia field cannot manufacture a reference measurement");
const originalNitriteCalibration = nitrogenSnapshot.devices.find((device) => device.id === nitrogenDevice.id).calibration.nitrite.at;
await act({ ...nitrogenRule, referenceVerified: true });
await send(nitrogenDevice.apiKey, nitrogenPacket(4, { ammonia: 0 }));
nitrogenSnapshot = (await request("/api/operations", { cookie: admin })).result;
check(nitrogenSnapshot.devices.find((device) => device.id === nitrogenDevice.id).nitrogen.referenceVerified === true, "Admin water-test verification persists on the reference rule");
check(nitrogenSnapshot.devices.find((device) => device.id === nitrogenDevice.id).calibration.nitrite.at === originalNitriteCalibration, "Verifying ammonia does not reset the nitrite calibration history");
check(nitrogenSnapshot.readings.some((reading) => reading.deviceId === nitrogenDevice.id && reading.nitrogen.verified && reading.rawValues.ammonia === 0 && reading.values.ammonia === 0.002), "New zero-reference readings inherit the water-test verification");
await act({ ...nitrogenRule, temporary: false, nitriteScale: 1 });
await send(nitrogenDevice.apiKey, nitrogenPacket(3, { ammonia: 0, nitrite: 0.01 }));
nitrogenSnapshot = (await request("/api/operations", { cookie: admin })).result;
check(nitrogenSnapshot.readings.some((reading) => reading.deviceId === nitrogenDevice.id && reading.values.ammonia === 0 && reading.values.nitrite === 0.01 && !reading.nitrogen.temporary), "Admin can disable the temporary reference and restore the native nitrite scale");
check(nitrogenSnapshot.maintenance.some((entry) => entry.deviceId === nitrogenDevice.id && entry.kind === "calibration" && entry.status === "done"), "Nitrogen rules retain an operator audit record");
await request("/api/auth", { method: "DELETE", cookie: farmer });
await request("/api/operations", { cookie: farmer, status: 401 });
console.log(
  `PASS ${checks} assertions: authentication, RBAC, atomic ingest, deduplication, alarms, DO, calibration, cycles, costs, AI, persistence, key rotation, and logout.`,
);
