import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
import { DatabaseSync } from "node:sqlite";

const base = process.env.EBII_TEST_URL || "http://127.0.0.1:3131";
assert(["localhost", "127.0.0.1", "[::1]"].includes(new URL(base).hostname), "AI write checks require isolated loopback QA.");
const dbPath = process.env.EBII_TEST_DB_PATH;
assert(dbPath?.startsWith("/home/sivia/ebii-releases/analysis-20261013/qa-") || dbPath?.startsWith("/tmp/ebii-ai-"), "Supply an isolated AI QA database path for controlled actual-outcome fixtures.");
const output = process.env.EBII_QA_DIR || "/tmp/ebii-ai-ui";
await mkdir(output, { recursive: true });
let checks = 0;
const check = (condition, message) => { assert(condition, message); checks++; };
async function request(path, { body, cookie, key, status = 200 } = {}) {
  const response = await fetch(base + path, {
    method: body ? "POST" : "GET", headers: { ...(body ? { "Content-Type": "application/json" } : {}), ...(cookie ? { Cookie: cookie } : {}), ...(key ? { Authorization: "Bearer " + key } : {}) },
    body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(30000),
  });
  const result = await response.json(); assert.equal(response.status, status, JSON.stringify(result)); checks++;
  return { result, cookie: response.headers.get("set-cookie")?.split(";")[0] };
}
const { cookie: admin } = await request("/api/auth", { body: { phoneNumber: "081234560001", password: process.env.EBII_TEST_ADMIN_PASSWORD || "Admin123!" } });
const { cookie: farmer } = await request("/api/auth", { body: { phoneNumber: "081234560002", password: "Budi123!" } });
const act = async (body, cookie = admin, status = 200) => (await request("/api/operations", { body, cookie, status })).result;
const get = async () => (await request("/api/operations", { cookie: farmer })).result;
const initial = (await request("/api/operations", { cookie: admin })).result, partnerId = initial.partners[0].id;
const tag = Date.now();
const makePond = async (userId) => (await act({ action: "pond.save", partnerId, userId, name: `AI QA ${userId} ${tag}`, kind: "kolam", location: "QA", area: null })).result.id;
const pondId = await makePond("user-002"), foreignPond = await makePond("user-003");
const deviceInput = { action: "device.save", pondId, name: `AI QA Logger ${tag}`, kind: "water", enabled: true,
  staleAfterSeconds: 120, offlineAfterSeconds: 600, baselineW: 0, minPowerW: 0, maxPowerW: 1000, expectedOn: false, anomalySeconds: 30 };
const device = (await act(deviceInput)).result;
const foreign = (await act({ ...deviceInput, pondId: foreignPond, name: "Foreign AI logger" })).result;
await act({ action: "pond.threshold", pondId, doMin: 5, doMax: 12, phMin: 6.8, phMax: 8.2, temperatureMin: 26, temperatureMax: 32,
  signalDbmMin: -70, signalDbmMax: 0, ammoniaMin: 0, ammoniaMax: 0.02, nitriteMin: 0, nitriteMax: 0.03, nitrateMin: 0, nitrateMax: 10, salinityMin: 0, salinityMax: 5 });
const values = { signalDbm: -65, temperature: 28, ph: 7.3, ammonia: 0.07, nitrate: 4, nitrite: 0.01, do: 6, salinity: 1 };
const start = Date.now() - 60 * 60000;
const packets = Array.from({ length: 1801 }, (_, i) => ({ timestamp: new Date(start + i * 2000).toISOString(),
  values: { ...values, ph: 7 + i / 30 * 0.005, ammonia: 0.01 + i / 30 * 0.001 } }));
for (let i = 0; i < packets.length; i += 100)
  await request("/api/telemetry", { key: device.apiKey, body: { deviceId: device.id, readings: packets.slice(i, i + 100) } });
const input = { action: "ai.forecast", pondId, deviceId: device.id, metric: "ph", horizonMinutes: 15 };
const run = (await act(input, farmer)).result;
check(run.count >= 50 && run.rawCount === 1801 && run.sampleMinutes === 1, "Stored model spans the available hour despite two-second telemetry");
check(run.validationCount >= 3 && Number.isFinite(run.linearMae) && run.mae <= run.baselineMae, "Stored validation is comparable and no worse than persistence");
check(Number.isFinite(run.rmse) && run.validationPairs.length === run.validationCount, "RMSE and individual chronological test pairs are persisted");
const validationErrors = run.validationPairs.map((pair) => Math.abs(pair.predicted - pair.actual));
check(Math.abs(run.mae - validationErrors.reduce((a, b) => a + b, 0) / validationErrors.length) < 1e-10, "API MAE matches saved test pairs");
check(Math.abs(run.rmse - Math.sqrt(validationErrors.reduce((a, b) => a + b * b, 0) / validationErrors.length)) < 1e-10, "API RMSE matches saved test pairs");
check(run.modelKind === "linear" && run.points.length === 7, "Model choice and timeline are persisted");
assert.deepEqual(run.limits, { min: 6.8, max: 8.2 }); checks++;
check(run.actual === undefined && run.confidence === undefined, "A new forecast has no fabricated actual or confidence");
await request("/api/telemetry", { key: device.apiKey, body: { deviceId: device.id, timestamp: new Date().toISOString(), values: { ...values, ph: 7.4 } } });
check((await get()).aiRuns.find((r) => r.id === run.id).actual === undefined, "Fresh telemetry before the future target cannot mark a forecast evaluated");
await act({ ...input, horizonMinutes: 360 }, farmer, 400);
await act({ ...input, horizonMinutes: 15.5 }, farmer, 400);
await act({ ...input, pondId: foreignPond }, farmer, 403);
await act({ ...input, deviceId: foreign.id }, admin, 400);
await act({ ...input, metric: "unsupported" }, farmer, 400);
await act({ ...input, deviceId: "" }, farmer, 400);
await act({ ...deviceInput, id: device.id, enabled: false });
await act(input, farmer, 400);
await act({ ...deviceInput, id: device.id, enabled: true });
const staleDevice = (await act({ ...deviceInput, name: "Stale AI logger" })).result;
await request("/api/telemetry", { key: staleDevice.apiKey, body: { deviceId: staleDevice.id, timestamp: new Date(Date.now() - 180000).toISOString(), values } });
await act({ ...input, deviceId: staleDevice.id }, farmer, 400);

// Only the isolated QA state is shifted in time to test post-target ingestion without a 15-minute sleep.
const db = new DatabaseSync(dbPath);
db.exec("PRAGMA busy_timeout=5000; BEGIN IMMEDIATE");
try {
  const state = JSON.parse(db.prepare("SELECT body FROM state WHERE id=1").get().body);
  const fixture = state.aiRuns.find((r) => r.id === run.id); assert(fixture);
  fixture.createdAt = new Date(Date.now() - 16 * 60000).toISOString();
  fixture.targetAt = new Date(Date.now() - 1000).toISOString();
  db.prepare("UPDATE state SET body=? WHERE id=1").run(JSON.stringify(state)); db.exec("COMMIT");
} catch (error) { db.exec("ROLLBACK"); throw error; } finally { db.close(); }
await request("/api/telemetry", { key: device.apiKey, body: { deviceId: device.id, timestamp: new Date().toISOString(), values: { ...values, ph: 7.4 } } });
const matched = (await get()).aiRuns.find((r) => r.id === run.id);
check(matched.actual === 7.4 && matched.actualAt >= matched.targetAt, "Post-target telemetry evaluates the saved forecast through normal ingest");
check(Math.abs(matched.error - Math.abs(matched.actual - matched.predicted)) < 1e-10, "Stored actual error matches the original forecast");
await act({ action: "pond.threshold", pondId, doMin: 5, doMax: 12, phMin: 7, phMax: 8, temperatureMin: 26, temperatureMax: 32 });
assert.deepEqual((await get()).aiRuns.find((r) => r.id === run.id).limits, { min: 6.8, max: 8.2 }); checks++;
for (let i = 0; i < 12; i++) await act({ action: "reading.manual", pondId, timestamp: new Date(Date.now() - (11 - i) * 3 * 60000 - 100).toISOString(),
  values: { ...values, ph: 6.9, ammonia: 0, nitrate: 1 }, note: "Independent manual AI fixture" }, farmer);
console.log(`PASS ${checks} AI API checks before browser validation.`);

const { chromium } = await import(process.env.EBII_PLAYWRIGHT_MODULE || "playwright");
const browser = await chromium.launch({ channel: process.env.EBII_BROWSER_CHANNEL || "msedge", headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, timezoneId: "Asia/Jakarta", acceptDownloads: true });
const errors = [];
try {
  await context.request.post(base + "/api/auth", { data: { phoneNumber: "081234560002", password: "Budi123!" } });
  const page = await context.newPage(); page.on("pageerror", (error) => errors.push(error.message));
  const go = async (route) => {
    check((await page.goto(base + "/dashboard/" + route)).status() === 200, "AI route loads: " + route);
    const scope = page.getByTestId("partner-pond-select");
    await scope.locator("select").first().selectOption(partnerId); await scope.locator("select").last().selectOption(pondId);
    await page.getByTestId("ai-workspace").waitFor();
    check(await page.locator("main form").count() === 0, "Analysis actions stay inside dialogs");
  };
  await go("ai-recommendation");
  check(await page.getByRole("heading", { level: 1, name: "Rekomendasi Operasional", exact: true }).count() === 1, "Recommendations have a distinct page");
  const ammonia = page.getByTestId("recommendation-card").filter({ hasText: "Ammonia" });
  check(await ammonia.count() === 1 && (await ammonia.innerText()).includes("biofilter"), "Fresh ammonia violation produces specific feed/biofilter advice");
  check(await page.getByTestId("forecast-chart").count() === 0, "Recommendations do not duplicate the forecasting page");
  await go("ai-prediction");
  check(await page.getByRole("heading", { level: 1, name: "Prediksi Saat Ini", exact: true }).count() === 1, "Current prediction is distinct from sensor history");
  const estimates = page.locator("section").filter({ has: page.getByRole("heading", { name: "Estimasi pada sampel terbaru", exact: true }) });
  check(await estimates.locator("tbody tr").count() === 8, "Current estimates cover all eight measured parameters");
  await page.getByLabel("Parameter analisis", { exact: true }).selectOption("ph");
  check((await estimates.locator("tbody tr").filter({ has: page.getByRole("cell", { name: "pH", exact: true }) }).innerText()).includes("7,4"), "Current prediction shows the actual measured pH separately");
  check(await page.getByText("Penjelasan estimasi saat ini", { exact: true }).count() === 1, "Current prediction explains the past-only estimate and its error");
  const accuracy = page.getByTestId("ai-accuracy");
  check(await accuracy.locator("table").first().locator("tbody tr").count() === 8, "Accuracy summary covers every parameter independently");
  check((await accuracy.innerText()).includes("RMSE") && (await accuracy.innerText()).includes("MAE"), "Both absolute error metrics are visible");
  let writes = 0;
  page.on("request", (request) => { if (request.method() === "POST" && request.url().endsWith("/api/operations")) writes++; });
  const tolerance = accuracy.getByLabel("Toleransi galat pH", { exact: true });
  const phScore = accuracy.locator("table").first().locator("tbody tr").filter({ has: page.getByRole("button", { name: "pH", exact: true }) });
  const errorCells = await phScore.locator("td").nth(3).innerText() + "/" + await phScore.locator("td").nth(4).innerText();
  await tolerance.fill("100");
  check((await phScore.locator("td").last().innerText()).includes("100%"), "Explicit high tolerance includes every historical test error");
  await tolerance.fill("");
  check((await phScore.locator("td").last().innerText()).includes("Isi toleransi valid"), "Blank tolerance hides the percentage instead of inventing accuracy");
  check(errorCells === await phScore.locator("td").nth(3).innerText() + "/" + await phScore.locator("td").nth(4).innerText(), "Changing tolerance preserves MAE and RMSE");
  check(writes === 0, "Evaluation tolerance never changes server quality thresholds");
  await tolerance.fill("0.14");
  check(await page.getByTestId("ai-error-pairs").locator("tbody tr").count() === 8, "Per-pair evidence is paginated");
  const pairDownload = page.waitForEvent("download");
  await page.getByTestId("ai-error-pairs").getByRole("button", { name: "CSV", exact: true }).click();
  const pairCSV = await readFile(await (await pairDownload).path(), "utf8");
  check(pairCSV.split("\n").filter(Boolean).length > 9 && pairCSV.includes("Galat absolut"), "Pair export includes all test pairs beyond the visible page");
  await page.screenshot({ path: output + "/current-prediction.png", fullPage: true, animations: "disabled" });
  await go("ai-forecast");
  await page.getByLabel("Parameter analisis", { exact: true }).selectOption("ph");
  await page.getByTestId("forecast-chart").waitFor();
  check(await page.getByText("Pratinjau peramalan", { exact: true }).count() === 1, "Forecast preview is available before saving anything");
  await page.getByRole("button", { name: "Hasil aktual peramalan", exact: true }).click();
  check(await accuracy.getAttribute("data-evaluation") === "actual", "Actual outcomes are separate from historical model validation");
  const actualPH = accuracy.locator("table").first().locator("tbody tr").filter({ has: page.getByRole("button", { name: "pH", exact: true }) });
  check(await actualPH.locator("td").nth(2).innerText() === "1" && (await actualPH.innerText()).includes("Butuh 3 pasangan uji"), "One genuine matched forecast shows error and sample size without a misleading percentage");
  const additional = [(await act(input, farmer)).result.id, (await act(input, farmer)).result.id];
  const fixtureDB = new DatabaseSync(dbPath);
  fixtureDB.exec("PRAGMA busy_timeout=5000; BEGIN IMMEDIATE");
  try {
    const state = JSON.parse(fixtureDB.prepare("SELECT body FROM state WHERE id=1").get().body);
    for (const forecast of state.aiRuns.filter(item => additional.includes(item.id))) {
      forecast.createdAt = new Date(Date.now() - 16 * 60000).toISOString();
      forecast.targetAt = new Date(Date.now() - 1000).toISOString();
    }
    fixtureDB.prepare("UPDATE state SET body=? WHERE id=1").run(JSON.stringify(state)); fixtureDB.exec("COMMIT");
  } catch (error) { fixtureDB.exec("ROLLBACK"); throw error; } finally { fixtureDB.close(); }
  await request("/api/telemetry", { key: device.apiKey, body: { deviceId: device.id, timestamp: new Date().toISOString(), values: { ...values, ph: 7.4 } } });
  const outcomes = (await get()).aiRuns.filter(item => [run.id, ...additional].includes(item.id));
  check(outcomes.length === 3 && outcomes.every(item => item.actual === 7.4), "Three saved QA forecasts obtain genuine post-target matches through ingestion");
  await go("ai-forecast"); await page.getByLabel("Parameter analisis", { exact: true }).selectOption("ph");
  await page.getByRole("button", { name: "Hasil aktual peramalan", exact: true }).click();
  await accuracy.getByLabel("Toleransi galat pH", { exact: true }).fill("0.02");
  check(await actualPH.locator("td").nth(2).innerText() === "3", "Actual accuracy exposes the complete matched cohort");
  const expectedScore = outcomes.filter(item => Math.abs(item.predicted - item.actual) <= 0.02).length / 3 * 100;
  check(Math.abs(Number((await actualPH.locator("td").last().innerText()).replace("%", "").replace(",", ".")) - expectedScore) <= 0.005, "Actual percentage equals the verified tolerance-hit fraction");
  await page.getByLabel("Horizon peramalan", { exact: true }).selectOption("360");
  check(await actualPH.locator("td").nth(2).innerText() === "0", "Actual evaluation never mixes forecast horizons");
  await page.getByRole("button", { name: "Validasi historis model", exact: true }).click();
  check(await page.getByText("Riwayat belum cukup untuk menguji horizon ini. Pilih horizon lebih pendek atau tunggu data tambahan.", { exact: true }).count() === 1, "Unsupported long horizon explains the history requirement");
  await page.getByLabel("Horizon peramalan", { exact: true }).selectOption("15");
  await page.getByRole("button", { name: "Buat peramalan dari data terbaru", exact: true }).click();
  let dialog = page.getByRole("dialog"); await dialog.waitFor();
  check(await dialog.locator('[name="deviceId"]').inputValue() === device.id && await dialog.locator('[name="metric"]').inputValue() === "ph", "Save dialog follows the selected real device and parameter");
  await dialog.getByRole("button", { name: "Simpan", exact: true }).click(); await dialog.waitFor({ state: "detached" });
  const history = page.locator("section").filter({ has: page.getByRole("heading", { name: "Validasi dan hasil peramalan", exact: true }) });
  check(await history.locator("tbody tr").count() >= 2, "Saved forecast appears in its source and metric history");
  const download = page.waitForEvent("download"); await history.getByRole("button", { name: "CSV", exact: true }).click();
  const csv = await readFile(await (await download).path(), "utf8");
  check(csv.includes("pH") && !csv.includes("Ammonia"), "Export keeps errors and predictions scoped to one parameter");
  await history.getByRole("button", { name: "Evaluasi", exact: true }).first().click(); dialog = page.getByRole("dialog");
  await dialog.locator('[name="note"]').fill("Forecast QA feedback from actual workflow");
  await dialog.getByRole("button", { name: "Simpan", exact: true }).click(); await dialog.waitFor({ state: "detached" });
  check((await get()).aiRuns.some((r) => r.pondId === pondId && r.note === "Forecast QA feedback from actual workflow" && r.feedbackBy), "Farmer feedback is persisted with attribution");
  await page.getByLabel("Sumber analisis", { exact: true }).selectOption("manual");
  check(await history.locator("tbody tr").count() <= 1 && !(await history.innerText()).includes("Forecast QA feedback"), "Manual analysis does not show device forecast history");
  await page.getByTestId("forecast-chart").waitFor();
  await page.getByLabel("Sumber analisis", { exact: true }).selectOption(staleDevice.id);
  check(await page.getByTestId("forecast-chart").count() === 0, "Stale source has no current forecast curve");
  await page.getByLabel("Sumber analisis", { exact: true }).selectOption(device.id);
  const gapDevice = (await act({ ...deviceInput, name: "Gap history QA logger" })).result;
  const historicalEnd = Date.now() - 30 * 60000;
  await request("/api/telemetry", { key: gapDevice.apiKey, body: { deviceId: gapDevice.id, readings: Array.from({ length: 61 }, (_, i) => ({ timestamp: new Date(historicalEnd - (60 - i) * 60000).toISOString(), values })) } });
  await request("/api/telemetry", { key: gapDevice.apiKey, body: { deviceId: gapDevice.id, timestamp: new Date().toISOString(), values } });
  for (const route of ["ai-prediction", "ai-forecast"]) {
    await go(route); await page.getByLabel("Sumber analisis", { exact: true }).selectOption(gapDevice.id);
    const pairCounts = await accuracy.locator("table").first().locator("tbody tr").evaluateAll(rows => rows.map(row => Number(row.cells[2].textContent)));
    check(pairCounts.length === 8 && pairCounts.every(count => count >= 3), "Every parameter retains historical evaluation after a new isolated packet: " + route);
    check((await page.getByTestId("ai-error-pairs").innerText()).includes("Rentang riwayat evaluasi"), "Historical evidence exposes its actual time range: " + route);
    check(await page.getByTestId("forecast-chart").count() === 0, "Earlier history never enables a current forecast across an outage: " + route);
  }
  await page.screenshot({ path: output + "/historical-after-gap.png", fullPage: true, animations: "disabled" });
  await go("ai-forecast"); await page.getByLabel("Sumber analisis", { exact: true }).selectOption(device.id);
  await page.getByRole("combobox", { name: "Bahasa", exact: true }).selectOption("en");
  await page.getByRole("button", { name: "Dark mode", exact: true }).click();
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    check(await page.getByRole("heading", { level: 1, name: "Water Quality Forecast", exact: true }).count() === 1, "Forecast heading supports English");
    check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "Forecast page fits viewport " + width);
    await page.screenshot({ path: `${output}/forecast-dark-en-${width}.png`, fullPage: true, animations: "disabled" });
  }
  check(errors.length === 0, "No browser runtime errors: " + errors.join("; "));
  console.log(`PASS ${checks} AI API/browser checks: three distinct modules, live preview, scoped validation, post-target evaluation, feedback, export, source selection, mobile, and English/dark mode.`);
} finally {
  await context.request.delete(base + "/api/auth"); await browser.close();
}
