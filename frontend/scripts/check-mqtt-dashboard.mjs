import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";
import { connect } from "mqtt";
import { request as httpRequest } from "node:http";

const base = process.env.EBII_TEST_URL || "http://127.0.0.1:3115";
assert(["127.0.0.1", "localhost", "[::1]"].includes(new URL(base).hostname), "All writes require isolated loopback QA.");
const broker = base.replace(/^http/, "ws") + "/mqtt";
let checks = 0;
const clients = [];
const check = (value, message) => { assert(value, message); checks++; };
function publicOrigin(protocol, host = "ebii.sivia.id") {
  return new Promise((resolve, reject) => {
    const request = httpRequest(base + "/api/health?probe=secure", { headers: { host, "x-forwarded-proto": protocol } }, (response) => {
      response.resume(); resolve({ status: response.statusCode, location: response.headers.location });
    });
    request.on("error", reject); request.end();
  });
}
async function call(path, { cookie, data, key, status = 200, method = data ? "POST" : "GET", origin } = {}) {
  const response = await fetch(base + path, { method, headers: { ...(cookie ? { cookie } : {}), ...(key ? { authorization: "Bearer " + key } : {}),
    ...(data ? { "content-type": "application/json" } : {}), ...(origin ? { origin } : {}) }, body: data ? JSON.stringify(data) : undefined, signal: AbortSignal.timeout(15000) });
  const result = await response.json();
  assert.equal(response.status, status, JSON.stringify(result)); checks++;
  return { result, cookie: response.headers.get("set-cookie")?.split(";")[0] };
}
async function session(phone, password) { return (await call("/api/auth", { data: { phoneNumber: phone, password } })).cookie; }
const act = async (cookie, data, status = 200) => (await call("/api/operations", { cookie, data, status })).result;
function mqtt(options, succeeds = true) {
  return new Promise((resolve, reject) => {
    const client = connect(broker, { ...options, clean: true, reconnectPeriod: 0, connectTimeout: 3000 });
    clients.push(client);
    client.on("error", () => {});
    client.once("connect", () => succeeds ? resolve(client) : reject(new Error("Unauthorized MQTT connection accepted")));
    client.once("error", (error) => succeeds ? reject(error) : (checks++, client.end(true), resolve()));
    client.once("close", () => { if (!succeeds) { checks++; resolve(); } });
  });
}
async function subscribe(client, topic, denied = false) {
  await new Promise((resolve, reject) => client.subscribe(topic, { qos: 0 }, (error, granted) => {
    const rejected = !!error || !granted?.length || granted.some((entry) => entry.qos > 1);
    if (rejected !== denied) reject(new Error("Incorrect MQTT ACL for " + topic)); else { checks++; resolve(); }
  }));
}
async function waitFor(predicate, label) {
  const deadline = Date.now() + 12000;
  while (!predicate()) { if (Date.now() > deadline) throw new Error("Timeout: " + label); await delay(30); }
  checks++;
}
const tag = Date.now().toString();
try {
  const redirect = await publicOrigin("http");
  check(redirect.status === 308 && redirect.location === "https://ebii.sivia.id/api/health?probe=secure", "Public HTTP is redirected to HTTPS with path/query preserved");
  const secureOrigin = await publicOrigin("https");
  check(secureOrigin.status === 200, "HTTPS tunnel traffic does not enter a redirect loop");
  const legacyHttps = await publicOrigin("https", "ebii.sivia.web.id");
  check(legacyHttps.status === 308 && legacyHttps.location === "https://ebii.sivia.id/api/health?probe=secure", "Legacy domain redirects permanently to ebii.sivia.id");
  await call("/api/iot/mqtt", { method: "POST", status: 401 });
  const admin = await session("081234560001", "Admin123!");
  const farmer = await session("081234560002", "Budi123!");
  await call("/api/iot/mqtt", { cookie: admin, method: "POST", origin: "https://evil.example", status: 403 });
  const input = { action: "device.save", deviceId: "field-" + tag, mqttClientId: "logger_" + tag, mqttUsername: "technician." + tag,
    password: "FieldLogger123!", name: "Virtual registered field logger", kind: "water", pondId: "pond-001" };
  const device = (await act(admin, input)).result;
  check(device.id === input.deviceId && device.clientId === input.mqttClientId && device.username === input.mqttUsername && device.password === input.password, "Custom identities and password provisioned once");
  await act(farmer, { ...input, deviceId: "farmer-" + tag }, 403);
  await act(admin, input, 409);
  await act(admin, { ...input, deviceId: "duplicate-" + tag }, 409);
  await act(admin, { ...input, deviceId: "invalid-" + tag, mqttClientId: "bad/identity" }, 400);
  await act(admin, { ...input, deviceId: "reserved-" + tag, mqttClientId: "dashboard-reserved" }, 400);
  await act(admin, { ...input, deviceId: "short-" + tag, mqttClientId: "short-" + tag, mqttUsername: "short-" + tag, password: "short" }, 400);
  await act(admin, { ...input, deviceId: "unicode-" + tag, mqttClientId: "unicode-" + tag, mqttUsername: "unicode-" + tag, password: "Password日本語123!" }, 400);
  const snapshot = (await call("/api/operations", { cookie: admin })).result;
  check(!JSON.stringify(snapshot).includes(input.password) && !JSON.stringify(snapshot).includes("scrypt:"), "No password/hash appears in dashboard snapshots");
  const originalDevice = snapshot.devices.find((entry) => entry.id === device.id);
  const edit = (await act(admin, { ...originalDevice, action: "device.save", password: "" })).result;
  check(!edit.password && !edit.apiKey && edit.clientId === device.clientId, "Blank edit password preserves credentials and never returns the secret");
  await mqtt({ clientId: device.clientId, username: "wrong", password: input.password }, false);
  await mqtt({ clientId: device.clientId, username: device.username, password: "WrongPassword123!" }, false);
  await mqtt({ clientId: device.id, username: device.username, password: input.password }, false);
  const field = await mqtt({ clientId: device.clientId, username: device.username, password: input.password });
  let receipt;
  field.on("message", (topic, payload) => { if (topic.endsWith("/telemetry/ack")) receipt = JSON.parse(payload); });
  await subscribe(field, `ebii/v1/devices/${device.id}/telemetry/ack`);
  await subscribe(field, `ebii/v1/devices/other/telemetry/ack`, true);
  const adminCredentials = (await call("/api/iot/mqtt", { cookie: admin, method: "POST" })).result;
  const farmerCredentials = (await call("/api/iot/mqtt", { cookie: farmer, method: "POST" })).result;
  check(adminCredentials.password !== input.password && adminCredentials.username === "ebii-dashboard", "Browser credentials are temporary and separate from device secrets");
  await mqtt({ ...adminCredentials, password: adminCredentials.password + "tampered" }, false);
  await mqtt({ ...adminCredentials, clientId: "dashboard-00000000-0000-0000-0000-000000000000" }, false);
  const viewer = await mqtt(adminCredentials), farmerViewer = await mqtt(farmerCredentials);
  let adminSnapshot, farmerSnapshot;
  viewer.on("message", (_, payload) => { adminSnapshot = JSON.parse(payload); });
  farmerViewer.on("message", (_, payload) => { farmerSnapshot = JSON.parse(payload); });
  await subscribe(viewer, adminCredentials.topic);
  await subscribe(farmerViewer, farmerCredentials.topic);
  await waitFor(() => adminSnapshot && farmerSnapshot, "Initial scoped MQTT snapshots");
  check(farmerSnapshot.ponds.every((pond) => pond.userId === farmerSnapshot.user.id), "MQTT farmer scope matches authenticated account");
  check(farmerSnapshot.users.length === 1 && farmerSnapshot.readings.every((row) => farmerSnapshot.ponds.some((pond) => pond.id === row.pondId)), "MQTT exposes neither foreign users nor foreign measurement history");
  await subscribe(farmerViewer, adminCredentials.topic, true);
  await subscribe(viewer, "ebii/v1/dashboard/#", true);
  await subscribe(viewer, `ebii/v1/devices/${device.id}/brush/command`, true);
  const values = { signalDbm: -71, temperature: 29.2, ph: 7.5, ammonia: 0.13, nitrate: 16, nitrite: 0.07, do: 6.4, salinity: 17, voltage: 221, current: 0.6, power: 110, energy: 130, powerFactor: 0.9, frequently: 50 };
  const timestamp = new Date().toISOString();
  field.publish(`ebii/v1/devices/${device.id}/telemetry`, JSON.stringify({ deviceId: device.id, timestamp, values }), { qos: 1 });
  await waitFor(() => receipt?.accepted, "Persisted MQTT receipt for custom field credentials");
  await waitFor(() => adminSnapshot.readings.some((row) => row.deviceId === device.id && row.timestamp === timestamp) && farmerSnapshot.readings.some((row) => row.deviceId === device.id && row.timestamp === timestamp), "MQTT snapshots deliver all persisted sensor data");
  check(Object.keys(values).every((key) => adminSnapshot.readings.find((row) => row.timestamp === timestamp && row.deviceId === device.id).values[key] === values[key]), "All 14 numeric fields survive MQTT dashboard delivery");
  for (let batch = 0; batch < 7; batch++) {
    await call("/api/iot/telemetry", { key: input.password, data: { deviceId: device.id, readings: Array.from({ length: 20 }, (_, index) => ({ timestamp: new Date(Date.now() - 600000 - (batch * 20 + index) * 1000).toISOString(), values, note: "x".repeat(900) })) } });
  }
  await waitFor(() => adminSnapshot.readings.filter((row) => row.deviceId === device.id).length >= 141, "Full history larger than the telemetry packet limit");
  check(Buffer.byteLength(JSON.stringify(adminSnapshot)) > 100000, "MQTT outgoing snapshot supports history beyond 100 KB while telemetry input stays bounded");
  const beforeCount = (await call("/api/operations", { cookie: admin })).result.readings.length;
  viewer.publish(`ebii/v1/devices/${device.id}/telemetry`, JSON.stringify({ deviceId: device.id, timestamp: new Date().toISOString(), values }), { qos: 1 }, () => {});
  await delay(500);
  check((await call("/api/operations", { cookie: admin })).result.readings.length === beforeCount, "Dashboard MQTT credential is strictly read-only");
  const lastFarmerSnapshot = farmerSnapshot;
  await call("/api/auth", { cookie: farmer, method: "DELETE" });
  const afterLogout = new Date().toISOString();
  await call("/api/iot/telemetry", { key: input.password, data: { deviceId: device.id, timestamp: afterLogout, values } });
  await delay(800);
  check(farmerSnapshot === lastFarmerSnapshot, "Logged-out MQTT session receives no subsequent data");
  await mqtt(farmerCredentials, false);
  const replacement = (await act(admin, { ...originalDevice, action: "device.save", password: "Replacement123!" })).result;
  check(replacement.password === "Replacement123!", "Admin explicitly resets the device password");
  await call("/api/iot/telemetry", { key: input.password, data: { deviceId: device.id, timestamp: new Date().toISOString(), values }, status: 401 });
  await call("/api/iot/telemetry", { key: replacement.password, data: { deviceId: device.id, timestamp: new Date().toISOString(), values } });
  field.end(true);
  await mqtt({ clientId: device.clientId, username: device.username, password: input.password }, false);
  const replacementField = await mqtt({ clientId: device.clientId, username: device.username, password: replacement.password });
  replacementField.end(true);
  const rotated = (await act(admin, { action: "device.rotate", deviceId: device.id })).result;
  check(rotated.clientId === device.clientId && rotated.username === device.username && rotated.password === rotated.apiKey, "Rotation preserves identities and returns a new random secret once");
  await call("/api/iot/telemetry", { key: replacement.password, data: { deviceId: device.id, timestamp: new Date().toISOString(), values }, status: 401 });
  await mqtt({ clientId: rotated.clientId, username: rotated.username, password: rotated.password });
  const customRotation = (await act(admin, { action: "device.rotate", deviceId: device.id, password: "ModalReplacement123!" })).result;
  check(customRotation.password === "ModalReplacement123!" && customRotation.clientId === rotated.clientId && customRotation.username === rotated.username, "Password modal rotation preserves MQTT identities");
  await call("/api/iot/telemetry", { key: rotated.password, data: { deviceId: device.id, timestamp: new Date().toISOString(), values }, status: 401 });
  await mqtt({ clientId: rotated.clientId, username: rotated.username, password: rotated.password }, false);
  const customField = await mqtt({ clientId: customRotation.clientId, username: customRotation.username, password: customRotation.password });
  customField.end(true);
  await call("/api/iot/telemetry", { key: customRotation.password, data: { deviceId: device.id, timestamp: new Date().toISOString(), values } });
  await act(admin, { ...originalDevice, action: "device.save", enabled: false });
  await call("/api/iot/telemetry", { key: customRotation.password, data: { deviceId: device.id, timestamp: new Date().toISOString(), values }, status: 409 });
  await mqtt({ clientId: customRotation.clientId, username: customRotation.username, password: customRotation.password }, false);
  // A stale connection with an old Client ID must not block the newly registered logger.
  const brushInput = { ...input, deviceId: "brush-" + tag, mqttClientId: "brush-old-" + tag,
    mqttUsername: "brush-" + tag, brushEnabled: true };
  const brushDevice = (await act(admin, brushInput)).result;
  const staleLogger = await mqtt({ clientId: brushDevice.clientId, username: brushDevice.username, password: brushDevice.password });
  await subscribe(staleLogger, `ebii/v1/devices/${brushDevice.id}/brush/command`);
  await call("/api/iot/brush", { key: brushDevice.password, data: { deviceId: brushDevice.id, state: "OFF", timestamp: new Date().toISOString(), acknowledgement: false } });
  const renamedId = "brush-new-" + tag;
  await act(admin, { ...brushInput, id: brushDevice.id, mqttClientId: renamedId, password: "" });
  const currentLogger = await mqtt({ clientId: renamedId, username: brushDevice.username, password: brushDevice.password });
  let receivedCommand;
  currentLogger.on("message", (_, payload) => { receivedCommand = JSON.parse(payload); });
  await subscribe(currentLogger, `ebii/v1/devices/${brushDevice.id}/brush/command`);
  const requested = (await call("/api/brush", { cookie: admin, status: 202, data: { deviceId: brushDevice.id, desired: "ON", durationSeconds: 5 } })).result.command;
  await waitFor(() => receivedCommand?.id === requested.id, "Brush command reaches the renamed Client ID despite a stale old connection");
  await call("/api/iot/brush", { key: brushDevice.password, data: { deviceId: brushDevice.id, commandId: requested.id, state: "ON", success: true, timestamp: new Date().toISOString(), acknowledgement: true } });
  await call("/api/iot/brush", { key: brushDevice.password, data: { deviceId: brushDevice.id, state: "OFF", timestamp: new Date().toISOString(), acknowledgement: false } });
  await act(admin, { ...brushInput, id: brushDevice.id, mqttClientId: renamedId, password: "", enabled: false });
  console.log(`PASS ${checks} MQTT dashboard/provisioning checks: real MQTT snapshots, role isolation, read-only tickets, revocation, custom credentials, large history and legacy compatibility.`);
} finally { await Promise.all(clients.map((client) => new Promise((resolve) => client.end(true, {}, resolve)))); }
