import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";
import { connect } from "mqtt";
const base = process.env.EBII_TEST_URL || "http://127.0.0.1:3127";
assert(["127.0.0.1", "localhost", "[::1]"].includes(new URL(base).hostname), "Realtime writes require isolated loopback QA.");
let checks = 0;
const check = (value, label) => { assert(value, label); checks++; };
const clients = [], abort = new AbortController();
async function call(path, { cookie = "", data, key, status = 200, method = data ? "POST" : "GET" } = {}) {
  const response = await fetch(base + path, { method, headers: { Cookie: cookie, ...(data ? { "Content-Type": "application/json" } : {}), ...(key ? { Authorization: "Bearer " + key } : {}) },
    body: data ? JSON.stringify(data) : undefined, signal: AbortSignal.timeout(15000) });
  const body = await response.json(); assert.equal(response.status, status, JSON.stringify(body)); checks++;
  return { body, cookie: response.headers.get("set-cookie")?.split(";")[0] };
}
const login = async (phoneNumber, password) => (await call("/api/auth", { data: { phoneNumber, password } })).cookie;
const until = async (predicate, label) => { const deadline = Date.now() + 15000; while (!predicate()) {
  if (Date.now() > deadline) throw new Error("Timeout: " + label); await delay(30);
} checks++; };
try {
  const admin = await login("081234560001", process.env.EBII_TEST_ADMIN_PASSWORD || "Admin123!");
  const act = async (data) => (await call("/api/operations", { cookie: admin, data })).body.result;
  const tag = Date.now(), partner = await act({ action: "partner.save", name: "Realtime Shared " + tag, kind: "company" });
  const foreignPartner = await act({ action: "partner.save", name: "Realtime Private " + tag, kind: "other" });
  const input = { action: "user.save", role: "petambak", status: "Aktif", partnerId: partner.id, email: "", password: "Realtime-User123!" };
  const phoneA = "086" + String(tag).slice(-10), phoneB = String(BigInt(phoneA) + 1n).padStart(phoneA.length, "0");
  const first = await act({ ...input, name: "Shared A", phoneNumber: phoneA });
  const second = await act({ ...input, name: "Shared B", phoneNumber: phoneB });
  const pondInput = { action: "pond.save", location: "QA", kind: "kolam", area: null, partnerId: partner.id };
  const a = await act({ ...pondInput, name: "Shared A", userId: first.id });
  const b = await act({ ...pondInput, name: "Shared B", userId: second.id });
  const foreign = await act({ ...pondInput, name: "Private", partnerId: foreignPartner.id, userId: "user-003" });
  const logger = { action: "device.save", kind: "water", enabled: true, brushEnabled: true, staleAfterSeconds: 120, offlineAfterSeconds: 600 };
  const ownDevice = await act({ ...logger, name: "Own brush QA", pondId: b.id });
  const foreignDevice = await act({ ...logger, name: "Private brush QA", pondId: foreign.id });
  const cookieA = await login(phoneA, input.password), cookieB = await login(phoneB, input.password);
  const received = [null, null];
  for (const [index, cookie] of [cookieA, cookieB].entries()) {
    const credentials = (await call("/api/iot/mqtt", { cookie, method: "POST" })).body;
    const client = connect(base.replace(/^http/, "ws") + "/mqtt", { ...credentials, clean: true, reconnectPeriod: 0, connectTimeout: 5000 });
    clients.push(client); client.on("error", () => {});
    await new Promise((resolve, reject) => { client.once("connect", resolve); client.once("error", reject); });
    client.on("message", (_, payload) => { received[index] = JSON.parse(payload); });
    await new Promise((resolve, reject) => client.subscribe(credentials.topic, { qos: 0 }, (error, granted) => {
      if (error || granted?.some((entry) => entry.qos > 1)) reject(error || new Error("Subscription denied")); else resolve();
    }));
  }
  await until(() => received.every(Boolean), "Initial MQTT partner snapshots");
  for (const snapshot of received) {
    check(snapshot.ponds.length === 2 && snapshot.ponds.every((pond) => [a.id, b.id].includes(pond.id)), "Actual MQTT snapshot scopes both accounts to the shared partner");
    check(snapshot.users.length === 1 && !snapshot.devices.some((device) => device.id === foreignDevice.id), "MQTT hides foreign contacts and devices");
  }
  const brushes = (await call("/api/brush", { cookie: cookieA })).body;
  check(brushes.devices.some((device) => device.id === ownDevice.id) && !brushes.devices.some((device) => device.id === foreignDevice.id), "Brush status shares the partner scope");
  await call("/api/brush", { cookie: cookieA, data: { deviceId: ownDevice.id, desired: "OFF", durationSeconds: 0 }, status: 202 });
  await call("/api/brush", { cookie: cookieA, data: { deviceId: foreignDevice.id, desired: "OFF", durationSeconds: 0 }, status: 403 });
  const stream = await fetch(base + "/api/iot/events", { headers: { Cookie: cookieA }, signal: abort.signal });
  check(stream.ok, "Partner-scoped legacy SSE connects");
  const events = []; const reader = stream.body.getReader(), decoder = new TextDecoder();
  const reading = (async () => { let pending = ""; try { while (true) {
    const { done, value } = await reader.read(); if (done) break; pending += decoder.decode(value, { stream: true });
    let end; while ((end = pending.indexOf("\n\n")) >= 0) {
      const frame = pending.slice(0, end); pending = pending.slice(end + 2);
      const line = frame.split("\n").find((line) => line.startsWith("data: "));
      if (line) events.push(JSON.parse(line.slice(6)));
    }
  } } catch (error) { if (!abort.signal.aborted) throw error; } })();
  const telemetry = async (device) => call("/api/iot/telemetry", { key: device.apiKey,
    data: { deviceId: device.id, timestamp: new Date().toISOString(), values: { ph: 7.3, do: 6.2 } } });
  await telemetry(foreignDevice); await delay(200); await telemetry(ownDevice);
  await until(() => events.some((event) => event.pondId === b.id), "Shared partner SSE receives a non-owner pond update");
  check(events.every((event) => event.pondId !== foreign.id), "SSE never forwards foreign partner events");
  await until(() => received.every((snapshot) => snapshot.readings.some((row) => row.deviceId === ownDevice.id)), "Both MQTT accounts receive shared measurements");
  check(received.every((snapshot) => snapshot.readings.every((row) => row.deviceId !== foreignDevice.id)), "Foreign measurements never leak through MQTT");
  await act({ ...input, id: first.id, name: "Shared A", phoneNumber: phoneA, password: "Realtime-Replaced123!" });
  await telemetry(ownDevice);
  await until(() => !clients[0].connected, "Password change disconnects the authenticated MQTT session");
  await call("/api/operations", { cookie: cookieA, status: 401 });
  check(clients[1].connected, "Other partner accounts retain their own sessions");
  abort.abort(); await reading;
  console.log(`PASS ${checks} shared-partner MQTT, SSE, brush, cross-partner isolation and realtime session revocation checks.`);
} finally { abort.abort(); for (const client of clients) client.end(true); }
