import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
const base = process.env.EBII_TEST_URL || "http://127.0.0.1:3115";
assert(["127.0.0.1", "localhost", "[::1]"].includes(new URL(base).hostname), "IoT UI writes require isolated loopback QA.");
const { chromium } = await import(process.env.EBII_PLAYWRIGHT_MODULE || "playwright");
const browser = await chromium.launch({ channel: process.env.EBII_BROWSER_CHANNEL || "msedge", headless: true });
const output = process.env.EBII_QA_DIR || "/tmp/ebii-iot-ui";
await mkdir(output, { recursive: true });
let checks = 0;
const check = (condition, message) => { assert(condition, message); checks++; };
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, timezoneId: "Asia/Jakarta" });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
  await page.goto(base + "/login");
  await page.getByRole("textbox", { name: "Nomor HP", exact: true }).fill("081234560001");
  await page.getByRole("textbox", { name: "Password Tampilkan password", exact: true }).fill("Admin123!");
  await page.getByRole("button", { name: "Masuk Dashboard", exact: true }).click();
  await page.getByTestId("latest-dashboard").waitFor();
  await page.locator("header").getByText("Realtime", { exact: true }).waitFor();
  check(true, "Dashboard opens the authenticated realtime connection");
  const response = await page.request.post(base + "/api/operations", { data: { action: "device.save", pondId: "pond-001", name: "Virtual Brush UI QA", kind: "water", brushEnabled: true } });
  check(response.ok(), "Virtual device exists only in the isolated QA database");
  const { result: device } = await response.json();
  await page.getByRole("button", { name: "Perbarui", exact: true }).click();
  const controls = page.getByTestId("brush-controls");
  await controls.getByLabel("Perangkat brush", { exact: true }).selectOption(device.id);
  check(!(await controls.getByRole("button", { name: "Brush ON", exact: true }).isEnabled()), "ON is disabled before a current device report");
  const report = async (state, commandId) => {
    const result = await page.request.post(base + "/api/iot/brush", { headers: { authorization: "Bearer " + device.apiKey }, data: {
      deviceId: device.id, timestamp: new Date().toISOString(), state,
      acknowledgement: Boolean(commandId), ...(commandId ? { commandId, success: true } : {}),
    } });
    check(result.ok(), "Virtual firmware report is stored through the HTTP Go service");
  };
  await report("OFF");
  await controls.getByText("OFF", { exact: true }).waitFor();
  const waterSource = page.getByLabel("Sumber data kualitas air", { exact: true });
  if (await waterSource.count()) await waterSource.selectOption(device.id);
  const quality = page.locator('[aria-label="Kualitas Air Tambak"]');
  const energySummary = page.locator("section").filter({ has: page.getByRole("heading", { name: "Energi & Karbon · 24 Jam Terakhir", exact: true }) });
  const beforeText = await energySummary.getByText("Konsumsi listrik", { exact: true }).locator("..").locator("p").last().textContent();
  const beforeKwh = Number(beforeText.replaceAll(".", "").replace(",", ".").replace(" kWh", "")) || 0;
  const metric = await page.request.post(base + "/api/iot/telemetry", { headers: { authorization: "Bearer " + device.apiKey }, data: {
    deviceId: device.id, timestamp: new Date().toISOString(), values: { signalDbm: -72, temperature: 29.1, ph: 7.8, ammonia: 0, nitrate: 12, nitrite: 0.06, do: 6.2, salinity: 16, voltage: 220, current: 0.5, power: 99, energy: 125.5, powerFactor: 0.9 },
  } });
  check(metric.ok(), "All 13 numeric fields are accepted through HTTP Go");
  for (const value of ["-72", "29,1", "7,8", "0", "12", "0,06", "6,2", "16"]) await quality.getByText(value, { exact: true }).waitFor({ timeout: 6000 });
  check(true, "All eight sensor fields refresh without clicking refresh or waiting for the 15-second poll");
  await page.getByLabel("Sumber meter", { exact: true }).selectOption(device.id);
  const meter = page.getByTestId("energy-meter-readings");
  for (const value of ["220 V", "0,5 A", "99 W", "125,5 kWh", "0,9"]) await meter.getByText(value, { exact: true }).waitFor({ timeout: 6000 });
  check(true, "Combined gateway meter values refresh live in their own panel");
  const partialMeter = await page.request.post(base + "/api/iot/telemetry", { headers: { authorization: "Bearer " + device.apiKey }, data: {
    deviceId: device.id, timestamp: new Date().toISOString(), values: { energy: 125.501 },
  } });
  check(partialMeter.ok(), "Partial cumulative meter frame is accepted");
  await meter.getByText("125,501 kWh", { exact: true }).waitFor({ timeout: 6000 });
  check(await quality.getByText("6,2", { exact: true }).isVisible(), "Meter-only updates preserve the latest DO measurement");
  const expectedKwh = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 3 }).format(beforeKwh + 0.001) + " kWh";
  await energySummary.getByText(expectedKwh, { exact: true }).waitFor({ timeout: 6000 });
  check(true, "Combined water gateway consumption uses two cumulative readings, not a sum of counters");
  await page.screenshot({ path: output + "/water-and-meter-desktop.png", fullPage: true });
  page.on("dialog", (dialog) => dialog.accept()); // Only a virtual controller in this loopback fixture.
  await controls.getByRole("button", { name: "Brush ON", exact: true }).click();
  await controls.getByText("Perintah ON: Dalam antrean", { exact: true }).waitFor();
  check(await controls.getByText("OFF", { exact: true }).isVisible(), "A queued ON does not optimistically change reported OFF");
  let commands = await (await page.request.get(base + "/api/iot/commands?deviceId=" + device.id, { headers: { authorization: "Bearer " + device.apiKey } })).json();
  check(commands.commands.length === 1 && commands.commands[0].desired === "ON", "HTTP command fallback returns only this device's pending ON");
  await report("ON", commands.commands[0].id);
  await controls.getByText("ON", { exact: true }).waitFor();
  await controls.getByText("Perintah ON: Dikonfirmasi perangkat", { exact: true }).waitFor();
  check(true, "Only a firmware acknowledgement changes the displayed state to ON");
  await controls.getByRole("button", { name: "Brush OFF", exact: true }).click();
  await controls.getByText("Perintah OFF: Dalam antrean", { exact: true }).waitFor();
  check(await controls.getByText("ON", { exact: true }).isVisible(), "A queued OFF does not optimistically change reported ON");
  commands = await (await page.request.get(base + "/api/iot/commands?deviceId=" + device.id, { headers: { authorization: "Bearer " + device.apiKey } })).json();
  await report("OFF", commands.commands[0].id);
  await controls.getByText("OFF", { exact: true }).waitFor();
  await controls.getByText("Perintah OFF: Dikonfirmasi perangkat", { exact: true }).waitFor();
  await controls.scrollIntoViewIfNeeded();
  await page.screenshot({ path: output + "/brush-desktop.png", fullPage: false });
  for (const width of [320, 390, 768]) {
    await page.setViewportSize({ width, height: 844 });
    await controls.scrollIntoViewIfNeeded();
    check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "Brush controls fit viewport " + width);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await controls.scrollIntoViewIfNeeded();
  await page.screenshot({ path: output + "/brush-mobile.png", fullPage: false });
  await page.goto(base + "/dashboard/devices");
  const guide = page.getByTestId("device-connection-guide");
  await guide.getByRole("heading", { name: "Panduan koneksi alat ke EBII", exact: true }).waitFor();
  await guide.getByText("2. Parameter dan contoh payload", { exact: true }).click();
  const json = JSON.parse(await guide.getByTestId("json-example").first().innerText());
  check(json.values.do === 6.2 && json.values.salinity === 15 && json.values.energy === 125.5 && typeof json.deviceId === "string", "Highlighted JSON remains valid and copyable with explicit Device ID and all new fields");
  for (const block of await guide.getByTestId("json-example").all())
    check(typeof JSON.parse(await block.textContent()) === "object", "Every telemetry, ACK and brush example is valid copyable JSON");
  await guide.screenshot({ path: output + "/connection-guide-json.png" });
  check(await page.getByText("Aktifkan kontrol brush pada perangkat", { exact: true }).isVisible(), "Admin can explicitly provision firmware-ready brush capability");
  await guide.getByText("4. Koneksi MQTT realtime", { exact: true }).click();
  check(await guide.locator("pre").filter({ hasText: "wss://ebii.sivia.web.id/mqtt" }).isVisible(), "MQTT guide uses the secure web domain");
  let startRequest, releaseRequest;
  const started = new Promise((resolve) => { startRequest = resolve; });
  const held = new Promise((resolve) => { releaseRequest = resolve; });
  await page.route("**/api/operations", async (route) => {
    if (route.request().method() === "GET") { startRequest(); await held; }
    // The held request is deliberately cancelled by logout before continuation.
    await route.continue().catch(() => {});
  });
  await page.getByRole("button", { name: "Perbarui", exact: true }).click();
  await started;
  const cancelled = page.waitForEvent("requestfailed", { predicate: (request) => request.url().endsWith("/api/operations"), timeout: 10000 });
  await page.getByRole("button", { name: "Keluar", exact: true }).click();
  check((await cancelled).failure()?.errorText === "net::ERR_ABORTED", "Logout aborts an in-flight snapshot request before removing the session");
  releaseRequest();
  await page.waitForURL(base + "/");
  check((await page.request.get(base + "/api/operations")).status() === 401, "Logout revokes authorization while background updates remain stopped");
  check(errors.length === 0, "No browser runtime or console errors: " + errors.join("; "));
  console.log("PASS " + checks + " IoT UI assertions: live water/meter updates, cumulative kWh, firmware-confirmed brush controls, HTTP command fallback, pretty JSON, responsive layouts and provisioning.");
} finally { await browser.close(); }
