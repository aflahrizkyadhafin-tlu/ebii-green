import assert from "node:assert/strict";

const base = process.env.EBII_TEST_URL || "http://127.0.0.1:3127";
assert(["127.0.0.1", "localhost", "[::1]"].includes(new URL(base).hostname), "Threshold writes require isolated loopback QA.");
let checks = 0;
const check = (condition, message) => { assert(condition, message); checks++; };
async function request(path, { cookie, body, status = 200, key } = {}) {
  const response = await fetch(base + path, {
    method: body ? "POST" : "GET",
    headers: { ...(cookie ? { Cookie: cookie } : {}), ...(body ? { "Content-Type": "application/json" } : {}), ...(key ? { Authorization: "Bearer " + key } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15000),
  });
  const result = await response.json();
  assert.equal(response.status, status, JSON.stringify(result)); checks++;
  return { result, cookie: response.headers.get("set-cookie")?.split(";")[0] };
}
const { cookie: admin } = await request("/api/auth", { body: { phoneNumber: "081234560001", password: process.env.EBII_TEST_ADMIN_PASSWORD || "Admin123!" } });
const { cookie: farmer } = await request("/api/auth", { body: { phoneNumber: "081234560002", password: "Budi123!" } });
const act = async (body, cookie = admin, status = 200) => (await request("/api/operations", { body, cookie, status })).result;
const snapshot = async () => (await request("/api/operations", { cookie: farmer })).result;
const initial = (await request("/api/operations", { cookie: admin })).result;
const createPond = async (userId) => (await act({ action: "pond.save", partnerId: initial.partners[0].id, name: "Threshold QA " + userId + " " + Date.now(), location: "QA", kind: "kolam", area: null, userId })).result.id;
const pondId = await createPond("user-002"), foreignId = await createPond("user-003");
const device = (await act({ action: "device.save", pondId, name: "Threshold QA logger", kind: "water", enabled: true,
  staleAfterSeconds: 900, offlineAfterSeconds: 3600, baselineW: 0, minPowerW: 0, maxPowerW: 1000, expectedOn: false, anomalySeconds: 30 })).result;
const bounds = { signalDbm: [-85, -30], ammonia: [0, 0.5], nitrate: [0, 50], nitrite: [0, 0.5], salinity: [10, 25] };
const required = { action: "pond.threshold", pondId, doMin: 4, doMax: 12, phMin: 6.8, phMax: 8.2, temperatureMin: 26, temperatureMax: 32 };
const configured = { ...required, ...Object.fromEntries(Object.entries(bounds).flatMap(([metric, [min, max]]) => [[metric + "Min", min], [metric + "Max", max]])) };
const limits = async () => (await snapshot()).ponds.find((p) => p.id === pondId).qualityLimits;
const active = async (metric, source = device.id) => (await snapshot()).alarms.some((a) => a.pondId === pondId && (a.deviceId ?? null) === source && a.code === metric && a.active);
let measuredAt = Date.now() - 60000;
const send = async (values, timestamp = new Date(measuredAt += 500).toISOString()) => request("/api/telemetry", { key: device.apiKey, body: { deviceId: device.id, timestamp, values } });
check(!(await limits()), "New ponds have no invented signal or chemistry limits");
await act({ ...configured, pondId: foreignId }, farmer, 403);
await act(configured, farmer);
const saved = await limits();
for (const [metric, [min, max]] of Object.entries(bounds)) {
  assert.deepEqual(saved[metric], { min, max }); checks++;
  for (const invalid of [
    { [metric + "Min"]: max },
    { [metric + "Min"]: max + 1 },
    { [metric + "Min"]: null },
    { [metric + "Max"]: null },
    { [metric + "Min"]: String(min) },
  ]) await act({ ...configured, ...invalid, doMin: 5 }, farmer, 400);
  const after = (await snapshot()).ponds.find((p) => p.id === pondId);
  assert.deepEqual(after.qualityLimits, saved); checks++;
  check(after.doMin === 4, "Invalid " + metric + " update rolls back all threshold changes");
}
for (const invalid of [{ signalDbmMin: -201 }, { signalDbmMax: 1 }, { ammoniaMin: -1 }, { ammoniaMax: 1001 },
  { nitrateMin: -1 }, { nitrateMax: 10001 }, { nitriteMin: -1 }, { nitriteMax: 1001 }, { salinityMin: -1 }, { salinityMax: 101 }])
  await act({ ...configured, ...invalid }, farmer, 400);
await act(required, farmer);
assert.deepEqual(await limits(), saved); checks++;
for (const side of [0, 1]) {
  await send(Object.fromEntries(Object.entries(bounds).map(([metric, range]) => [metric, range[side]])));
  for (const metric of Object.keys(bounds)) check(!(await active(metric)), metric + " is normal exactly at either bound");
}
await act({ ...configured, ...Object.fromEntries(Object.entries(bounds).map(([metric, [min, max]]) => [metric + "Min", (min + max) / 2])) }, farmer);
await send(Object.fromEntries(Object.entries(bounds).map(([metric, [min]]) => [metric, min])));
for (const metric of Object.keys(bounds)) check(await active(metric), metric + " below its configured minimum creates an alarm");
await act(configured, farmer);
for (const metric of Object.keys(bounds)) check(!(await active(metric)), "Restoring " + metric + " limits clears its previous lower-bound violation");
const violations = { signalDbm: -90, ammonia: 0.6, nitrate: 51, nitrite: 0.6, salinity: 30 };
await send(violations);
for (const metric of Object.keys(bounds)) check(await active(metric), metric + " violation creates an alarm");
await send({ signalDbm: -65 });
check(!(await active("signalDbm")), "A fresh in-range signal clears its alarm");
check(await active("ammonia"), "Partial signal telemetry preserves another parameter's alarm");
await send({ ph: 7.4 });
await act({ ...required, signalDbmMin: -60, signalDbmMax: -30, ammoniaMin: 0, ammoniaMax: 0.8 }, farmer);
check(await active("signalDbm"), "Tightening signal limits reassesses its latest measurement despite a newer partial pH packet");
check(!(await active("ammonia")), "Widening ammonia limits clears its alarm despite a newer partial packet");
check(await active("nitrate"), "Omitted nitrate limits and its active alarm are preserved");
await send({ signalDbm: -50, ammonia: 0.2, nitrate: 15, nitrite: 0.1, salinity: 15 });
for (const metric of Object.keys(bounds)) check(!(await active(metric)), metric + " recovery clears its alarm");
await send(violations, new Date(measuredAt - 750).toISOString());
for (const metric of Object.keys(bounds)) check(!(await active(metric)), "Older " + metric + " evidence cannot overwrite the newer in-range measurement");
await send(violations, new Date(Date.now() - 901000).toISOString());
await act(required, farmer);
for (const metric of Object.keys(bounds)) check(!(await active(metric)), "Stale " + metric + " telemetry cannot create a current alarm");
await send({ signalStrength: 10 });
check(!(await active("signalDbm")), "Legacy percent signal is never compared with dBm thresholds");
await act(configured, farmer);
await act({ action: "reading.manual", pondId, timestamp: new Date().toISOString(), values: violations, note: "Threshold QA manual" }, farmer);
for (const metric of Object.keys(bounds)) {
  check(await active(metric, null), "Manual " + metric + " can create its own alarm");
  check(!(await active(metric)), "Manual " + metric + " does not change the device source's alarm");
}
await send(violations);
const disabled = Object.fromEntries(Object.keys(bounds).flatMap((metric) => [[metric + "Min", null], [metric + "Max", null]]));
await act({ ...required, ...disabled }, farmer);
const cleared = await snapshot();
check(Object.keys(cleared.ponds.find((p) => p.id === pondId).qualityLimits).length === 0, "Clearing both bounds removes all five optional limits");
check(!cleared.alarms.some((a) => a.pondId === pondId && Object.hasOwn(bounds, a.code) && a.active), "Disabling limits clears both device and manual alarms");
check(cleared.alarms.some((a) => a.pondId === pondId && a.code === "signalDbm" && a.actions.some((action) => action.by === "user-002")), "Disabling a signal alarm retains operator audit");
console.log(`PASS ${checks} threshold assertions: five parameters, atomic validation, bounds, partial telemetry, source isolation, stale evidence, recovery, disabling, and access control.`);
