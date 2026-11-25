import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";

const base = process.env.EBII_TEST_URL || "http://127.0.0.1:3115";
assert(["127.0.0.1", "localhost", "[::1]"].includes(new URL(base).hostname), "Sensor write checks require isolated loopback QA.");
const { chromium } = await import(process.env.EBII_PLAYWRIGHT_MODULE || "playwright");
const browser = await chromium.launch({ channel: process.env.EBII_BROWSER_CHANNEL || "chrome", headless: true });
const output = process.env.EBII_QA_DIR || "/tmp/ebii-sensor-ui";
await mkdir(output, { recursive: true });
let checks = 0;
const check = (value, label) => { assert(value, label); checks++; };
const errors = [];
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, timezoneId: "Asia/Jakarta" });
  await context.addCookies([{ name: "ebii_language", value: "id", url: base }]);
  const page = await context.newPage();
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (entry) => { if (entry.type() === "error" && !entry.text().includes("400 (Bad Request)")) errors.push(entry.text()); });
  await page.goto(base + "/login");
  await page.getByRole("textbox", { name: "Nomor HP", exact: true }).fill("081234560001");
  await page.getByRole("textbox", { name: "Password Tampilkan password", exact: true }).fill("Admin123!");
  await page.getByRole("button", { name: "Masuk Dashboard", exact: true }).click();
  await page.getByTestId("latest-dashboard").waitFor();
  const act = async (data) => {
    const response = await context.request.post(base + "/api/operations", { data });
    assert(response.ok(), await response.text()); return (await response.json()).result;
  };
  const snapshot = async () => (await context.request.get(base + "/api/operations")).json();
  const original = await snapshot(), tag = Date.now();
  const partner = await act({ action: "partner.save", name: "Sensor UI " + tag, kind: "other", address: "Isolated QA" });
  const pond = await act({ action: "pond.save", partnerId: partner.id, name: "Kolam Grafik", kind: "kolam", location: "Isolated QA", userId: "user-002" });
  const empty = await act({ action: "pond.save", partnerId: partner.id, name: "Kolam Kosong", kind: "kolam", location: "Isolated QA", userId: "user-002" });
  const device = await act({ action: "device.save", pondId: pond.id, name: "Logger A", kind: "water" });
  const other = await act({ action: "device.save", pondId: pond.id, name: "Logger B", kind: "water" });
  const values = { signalDbm: -65, temperature: 28.4, ph: 7.4, ammonia: 0, nitrate: 15, nitrite: 0.08, do: 6.2, salinity: 0, voltage: 220, current: 0.5, power: 99, energy: 125.5, powerFactor: 0.9, frequently: 50.1 };
  for (const age of [48 * 3600000, 90000, 60000, 30000]) {
    const response = await context.request.post(base + "/api/telemetry", { headers: { authorization: "Bearer " + device.apiKey }, data: { deviceId: device.id, timestamp: new Date(Date.now() - age).toISOString(), values: { ...values, ph: age <= 60000 ? 7.6 : 7.4, temperature: age <= 60000 ? 28.6 : 28.4, signalDbm: age <= 60000 ? -67 : -65 } } });
    check(response.ok(), "Isolated device fixture accepted");
  }
  const otherResponse = await context.request.post(base + "/api/telemetry", { headers: { authorization: "Bearer " + other.apiKey }, data: { deviceId: other.id, timestamp: new Date().toISOString(), values: { ph: 11 } } });
  check(otherResponse.ok(), "Separate device fixture accepted");
  await act({ action: "reading.manual", pondId: pond.id, timestamp: new Date(Date.now() - 1800000).toISOString(), values: { ph: 6.8 }, note: "Manual QA source" });
  await page.goto(base + "/dashboard/sensors");
  await page.getByLabel("Mitra", { exact: true }).selectOption(partner.id);
  await page.getByLabel("Kolam/Tambak", { exact: true }).selectOption(pond.id);
  const trend = page.getByTestId("measured-trend");
  const sensor = page.getByLabel("Sensor", { exact: true });
  const chartType = page.getByLabel("Jenis grafik", { exact: true });
  const source = page.getByLabel("Sumber data", { exact: true });
  await sensor.waitFor();
  check(await sensor.locator("option").count() === 14, "All eight sensors and six meter parameters are selectable");
  check(await page.locator("main input[type=number]").count() === 0, "Manual inputs do not clutter the monitoring page");
  await source.selectOption(device.id);
  for (const metric of Object.keys(values)) {
    await sensor.selectOption(metric);
    for (const [type, selector] of [["line", ".recharts-line"], ["area", ".recharts-area"], ["bar", ".recharts-bar"]]) {
      await chartType.selectOption(type);
      await page.waitForFunction(({ metric, type }) => {
        const element = document.querySelector('[data-testid="measured-trend"]');
        return element?.dataset.metric === metric && element.dataset.chartType === type && element.dataset.pointCount === "3";
      }, { metric, type });
      await trend.locator(selector).waitFor({ state: "attached" });
      check(await trend.getAttribute("data-chart-type") === type && await trend.getAttribute("data-metric") === metric, "Actual " + type + " chart renders " + metric);
      check(await trend.getAttribute("data-point-count") === "3", "No cross-source or out-of-period points for " + metric);
      check(await trend.locator("svg path[d]").evaluateAll((paths) => paths.every((path) => !/NaN|Infinity/.test(path.getAttribute("d")))), "Finite geometry for " + metric + "/" + type);
    }
  }
  await sensor.selectOption("ph");
  await page.getByLabel("Periode", { exact: true }).selectOption("168");
  check(await trend.getAttribute("data-point-count") === "4", "Seven-day period includes the older reading");
  await source.selectOption(other.id);
  check(await trend.getAttribute("data-point-count") === "1", "Separate device is never merged with logger A");
  await source.selectOption("manual");
  check(await trend.getAttribute("data-point-count") === "1", "Manual source is never merged with device telemetry");
  await source.selectOption(device.id);
  await chartType.selectOption("area");
  await page.screenshot({ path: output + "/sensors-desktop.png", fullPage: false, animations: "disabled" });
  const open = page.getByRole("button", { name: "Input manual", exact: true });
  await open.click();
  let dialog = page.getByRole("dialog", { name: "Catat hasil ukur manual", exact: true });
  await dialog.waitFor();
  check(await dialog.locator('input[type="number"]').count() === 14, "Modal contains all 14 optional numeric inputs");
  check(await page.evaluate(() => document.body.style.overflow === "hidden" && document.querySelector("dialog").contains(document.activeElement)), "Modal locks background scrolling and moves focus inside");
  await page.keyboard.press("Shift+Tab");
  check(await page.evaluate(() => document.querySelector("dialog").contains(document.activeElement)), "Keyboard focus stays in the native modal");
  await page.keyboard.press("Escape");
  await page.locator("dialog").waitFor({ state: "detached" });
  check(await page.getByRole("dialog").count() === 0 && await open.evaluate((element) => document.activeElement === element), "Escape dismisses and restores focus to the trigger");
  await open.click();
  dialog = page.getByRole("dialog", { name: "Catat hasil ukur manual", exact: true });
  await dialog.getByLabel("Alat ukur, lokasi sampling, dan catatan *", { exact: true }).fill("Isolated empty-value validation");
  await dialog.getByRole("button", { name: "Simpan", exact: true }).click();
  await dialog.getByRole("alert").waitFor();
  check(await dialog.isVisible(), "Invalid submission keeps the modal open with a server error");
  await dialog.getByLabel("DO (mg/L)", { exact: true }).fill("31");
  check(await dialog.getByLabel("DO (mg/L)", { exact: true }).evaluate((element) => !element.checkValidity()), "Physical range validation remains enabled");
  await dialog.getByLabel("DO (mg/L)", { exact: true }).fill("6.3");
  await dialog.getByLabel("Ammonia (mg/L)", { exact: true }).fill("0");
  await dialog.getByLabel("Meter kumulatif (kWh)", { exact: true }).fill("126.5");
  await dialog.getByLabel("Frekuensi listrik (Hz)", { exact: true }).fill("50.2");
  await dialog.getByLabel("Alat ukur, lokasi sampling, dan catatan *", { exact: true }).fill("Saved from sensor modal QA");
  let release;
  const gate = new Promise((resolve) => { release = resolve; });
  await page.route("**/api/operations", async (route) => {
    if (route.request().method() === "POST" && route.request().postDataJSON()?.action === "reading.manual") await gate;
    await route.continue();
  });
  await dialog.getByRole("button", { name: "Simpan", exact: true }).click();
  await dialog.getByRole("button", { name: "Menyimpan…", exact: true }).waitFor();
  await page.keyboard.press("Escape");
  check(await dialog.isVisible() && await dialog.getByRole("button", { name: "Tutup", exact: true }).last().isDisabled(), "Pending save cannot be dismissed or submitted twice");
  release();
  await dialog.getByText("Data berhasil disimpan di server.", { exact: true }).waitFor();
  await page.unroute("**/api/operations");
  const saved = (await snapshot()).readings.filter((reading) => reading.pondId === pond.id && reading.note === "Saved from sensor modal QA");
  check(saved.length === 1 && saved[0].pondId === pond.id && saved[0].source === "manual" && !saved[0].deviceId, "One real modal submission is stored only in the selected pond as manual");
  check(saved[0].values.ammonia === 0 && saved[0].values.do === 6.3 && saved[0].values.energy === 126.5 && saved[0].values.frequently === 50.2 && !Object.hasOwn(saved[0].values, "ph"), "Measured zero is preserved and empty inputs are omitted");
  await dialog.getByRole("button", { name: "Tutup", exact: true }).last().click();
  await page.locator("dialog").waitFor({ state: "detached" });
  await page.waitForFunction(() => document.body.style.overflow !== "hidden");
  check(await page.evaluate(() => document.body.style.overflow !== "hidden"), "Closing restores background scrolling");
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "Monitoring fits width " + width);
    await open.click();
    await dialog.waitFor();
    const bounds = await dialog.boundingBox();
    check(bounds.x >= 0 && bounds.x + bounds.width <= width && bounds.y >= 0 && bounds.y + bounds.height <= 844, "Scrollable modal fits viewport " + width);
    if (width === 390) await page.screenshot({ path: output + "/manual-mobile.png", fullPage: false, animations: "disabled" });
    await dialog.getByRole("button", { name: "Tutup", exact: true }).last().click();
    await page.locator("dialog").waitFor({ state: "detached" });
  }
  await page.setViewportSize({ width: 1440, height: 1000 });
  const denseStart = Date.now() - 23 * 3600000;
  const dense = Array.from({ length: 1801 }, (_, i) => ({ timestamp: new Date(denseStart + i * 23 * 3600000 / 1800).toISOString(), values: { ph: i === 300 ? 2 : i === 1300 ? 13 : 7.4 } }));
  for (let i = 0; i < dense.length; i += 100) {
    const response = await context.request.post(base + "/api/telemetry", { headers: { authorization: "Bearer " + device.apiKey }, data: { deviceId: device.id, readings: dense.slice(i, i + 100) } });
    check(response.ok(), "Dense period fixture accepted");
  }
  await page.reload();
  await page.getByLabel("Mitra", { exact: true }).selectOption(partner.id);
  await page.getByLabel("Kolam/Tambak", { exact: true }).selectOption(pond.id);
  await sensor.waitFor(); await source.selectOption(device.id); await sensor.selectOption("ph");
  check(await trend.getAttribute("data-view") === "history", "Monitoring opens with selected-period history");
  check(Number(await trend.getAttribute("data-raw-count")) >= 1804 && Number(await trend.getAttribute("data-point-count")) <= 400, "Dense full-period chart is bounded without dropping its raw cohort");
  check(Date.parse(await trend.getAttribute("data-first-at")) === Date.parse(dense[0].timestamp) && Date.parse(await trend.getAttribute("data-last-at")) === Date.parse(dense.at(-1).timestamp), "Period chart spans the first and final readings of the selected day");
  const archive = page.locator("section").filter({ has: page.getByRole("heading", { name: "Riwayat & ekspor", exact: true }) });
  const denseDownload = page.waitForEvent("download"); await archive.getByRole("button", { name: "CSV", exact: true }).click();
  const denseCSV = await readFile(await (await denseDownload).path(), "utf8");
  check(denseCSV.split("\n").filter(Boolean).length === Number(await trend.getAttribute("data-raw-count")) + 1, "CSV includes every reading rather than the chart sample or visible table page");
  await page.getByRole("button", { name: "Realtime terbaru", exact: true }).click();
  check(await trend.getAttribute("data-view") === "realtime" && await trend.getAttribute("data-point-count") === "200", "Realtime remains available independently with 200 latest points");
  const realtimeAt = await trend.getAttribute("data-first-at");
  await page.getByLabel("Periode", { exact: true }).selectOption("168");
  check(await trend.getAttribute("data-view") === "history" && Date.parse(await trend.getAttribute("data-first-at")) < Date.parse(realtimeAt), "Changing the period selects its full history automatically");
  await page.getByRole("button", { name: "Mode gelap", exact: true }).click();
  await page.getByRole("button", { name: "Bahasa", exact: true }).click();
  check(await page.getByRole("combobox", { name: "Chart type", exact: true }).isVisible(), "Chart controls follow English language");
  await page.getByRole("button", { name: "Manual input", exact: true }).click();
  await page.getByRole("dialog", { name: "Record a Manual Measurement", exact: true }).waitFor();
  for (const label of ["Salinity (ppt)", "Voltage (V)", "Current (A)", "Active power (W)", "Cumulative meter (kWh)", "Power factor (unitless)", "Electrical frequency (Hz)"])
    check(await page.getByLabel(label, { exact: true }).isVisible(), "Modal field is localized: " + label);
  await page.screenshot({ path: output + "/manual-dark-en.png", fullPage: false, animations: "disabled" });
  await page.getByRole("button", { name: "Close", exact: true }).last().click();
  await page.locator("dialog").waitFor({ state: "detached" });
  await page.getByLabel("Pond", { exact: true }).selectOption(empty.id);
  check(await trend.getAttribute("data-point-count") === "0" && await trend.locator("svg").count() === 0, "Switching to an empty pond never carries chart data across units");
  check(await page.getByText("No measurements yet", { exact: false }).count() > 0, "Empty chart remains explicit, not fabricated");
  check((await snapshot()).users.length === original.users.length, "Existing accounts retained");
  check(errors.length === 0, "No unexpected browser errors: " + errors.join("; "));
  console.log("PASS " + checks + " sensor UI checks: 14 parameters x 3 real chart types, source/period/pond isolation, native manual modal, validation, pending save, persisted zero values, keyboard focus, responsive layouts and ID/EN dark mode.");
} finally { await browser.close(); }
