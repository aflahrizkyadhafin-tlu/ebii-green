import assert from "node:assert/strict";
import { readFile, mkdir } from "node:fs/promises";
import { execFileSync } from "node:child_process";
const base = process.env.EBII_TEST_URL || "http://127.0.0.1:3134";
const production = base === "https://ebii.sivia.id" && process.env.EBII_READ_ONLY_PRODUCTION === "1";
assert(production || ["127.0.0.1", "localhost", "[::1]"].includes(new URL(base).hostname), "Only isolated QA or explicitly enabled read-only production checks");
let password = "Admin123!";
if (production) {
  const config = JSON.parse(execFileSync("docker", ["inspect", "ebii-green-system-frontend"], { encoding: "utf8" }))[0];
  password = config.Config.Env.find((value) => value.startsWith("EBII_ADMIN_PASSWORD="))?.slice("EBII_ADMIN_PASSWORD=".length);
  assert(password);
}
const output = process.env.EBII_QA_DIR || "/tmp/ebii-energy-simulation-ui";
await mkdir(output, { recursive: true });
const { chromium } = await import(process.env.EBII_PLAYWRIGHT_MODULE || "playwright");
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, timezoneId: "Asia/Jakarta", acceptDownloads: true });
await context.addCookies([{ name: "ebii_language", value: "id", url: base }]);
let checks = 0;
const check = (value, label) => { assert(value, label); checks++; };
try {
  check((await context.request.post(base + "/api/auth", { data: { phoneNumber: "081234560001", password } })).ok(), "Administrator login");
  const before = await (await context.request.get(base + "/api/operations")).json();
  const page = await context.newPage(), errors = [], writes = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("request", (request) => { if (request.method() === "POST" && new URL(request.url()).pathname === "/api/operations") writes.push(request.url()); });
  check((await page.goto(base + "/dashboard/energy")).status() === 200, "Energy and carbon page loads");
  const source = page.getByLabel("Sumber laporan energi", { exact: true }); await source.waitFor();
  check(await source.inputValue() === "operational" && await page.getByTestId("energy-simulation").count() === 0, "Operational readings remain the default");
  await source.selectOption("simulation");
  const simulation = page.getByTestId("energy-simulation"); await simulation.waitFor();
  check(await simulation.getByRole("heading", { name: "SIMULASI — Skenario energi efisien", exact: true }).count() === 1, "Synthetic provenance is visible");
  check((await simulation.innerText()).includes("bukan penghematan alat yang telah diverifikasi"), "Scenario is not presented as verified savings");
  const energyText = await simulation.getByText("Konsumsi simulasi", { exact: true }).first().locator("xpath=ancestor::section[1]").locator("p").first().innerText();
  const energyValue = Number(energyText.replace(" kWh", "").replaceAll(".", "").replace(",", "."));
  check(Math.abs(energyValue - 20.16) < 0.001 && (await simulation.innerText()).includes("33,33%"), "Energy and baseline difference are calculated");
  check((await simulation.innerText()).includes("0,8 kg CO₂e/kWh") && (await simulation.innerText()).includes("Rp1.500/kWh"), "Illustrative factor and tariff are stated");
  check(await page.getByRole("button", { name: "Pengaturan tarif dan sumber faktor karbon", exact: true }).count() === 0, "Simulation cannot overwrite operational factors");
  const meters = simulation.locator("section").filter({ has: page.getByRole("heading", { name: "Pembacaan meter akhir simulasi", exact: true }) });
  for (const label of ["Tegangan", "Arus", "Daya aktif", "Meter kumulatif", "Faktor daya", "Frekuensi listrik"])
    check(await meters.getByText(label, { exact: true }).count() === 1, "Generated meter displays " + label);
  const daily = simulation.locator("section").filter({ has: page.getByRole("heading", { name: "Konsumsi harian — simulasi", exact: true }) });
  check(await daily.locator("tbody tr").count() === 7, "Daily report contains seven complete days");
  await daily.locator(".recharts-bar").first().waitFor({ state: "attached" });
  const csvEvent = page.waitForEvent("download"); await daily.getByRole("button", { name: "CSV", exact: true }).click();
  const csvDownload = await csvEvent, csv = await readFile(await csvDownload.path(), "utf8");
  check(csvDownload.suggestedFilename().includes("SIMULASI"), "Export filename preserves synthetic provenance");
  check(csv.split("\r\n").length === 8 && csv.split("\r\n").slice(1).every((line) => line.includes("SIMULASI / SYNTHETIC") && line.includes('"1500"') && line.includes('"0.8"')), "Every exported daily row includes provenance and assumptions");
  const pdfEvent = page.waitForEvent("download"); await daily.getByRole("button", { name: "PDF", exact: true }).click();
  const pdfDownload = await pdfEvent; check(pdfDownload.suggestedFilename().includes("SIMULASI"), "PDF remains labelled simulation");
  await pdfDownload.saveAs(output + "/simulation-report.pdf");
  const parameters = simulation.getByLabel("Parameter simulasi", { exact: true });
  for (const metric of ["voltage", "current", "power", "energy", "powerFactor", "frequently"]) {
    await parameters.selectOption(metric);
    const trend = simulation.getByTestId("measured-trend");
    check(await trend.getAttribute("data-metric") === metric && await trend.getAttribute("data-point-count") === "200", "Real generated points drive the chart for " + metric);
  }
  const raw = simulation.locator("section").filter({ has: page.getByRole("heading", { name: "Data meter — simulasi", exact: true }) });
  check(await raw.locator("tbody tr").count() === 8, "Generated records use pagination");
  const rawEvent = page.waitForEvent("download"); await raw.getByRole("button", { name: "CSV", exact: true }).click();
  const rawDownload = await rawEvent, rawCsv = await readFile(await rawDownload.path(), "utf8");
  await rawDownload.saveAs(output + "/simulation-meter.csv");
  check(rawCsv.split("\r\n").length === 674 && rawCsv.includes("Frekuensi listrik (Hz)"), "Export includes all 673 records and six measurements");
  check(rawCsv.split("\r\n").slice(1).every((line) => line.includes("SIMULASI / SYNTHETIC")), "Every raw exported record is marked synthetic");
  await page.screenshot({ path: output + "/energy-simulation-desktop.png", fullPage: true, animations: "disabled" });
  await page.getByRole("button", { name: "Bahasa", exact: true }).click();
  await page.getByRole("button", { name: "Dark mode", exact: true }).click();
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    check(await simulation.getByRole("heading", { name: "SIMULATION — Efficient Energy Scenario", exact: true }).count() === 1, "Simulation labels are translated");
    check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "Simulation fits viewport " + width);
    await page.screenshot({ path: `${output}/energy-simulation-en-dark-${width}.png`, fullPage: true, animations: "disabled" });
  }
  await page.getByLabel("Energy report source", { exact: true }).selectOption("operational");
  check(await simulation.count() === 0, "Returning to operational readings removes all generated values");
  const after = await (await context.request.get(base + "/api/operations")).json();
  for (const key of ["ponds", "settings", "cycles", "journals", "maintenance", "aiRuns"]) { assert.deepEqual(after[key], before[key]); checks++; }
  const savedReadings = new Map(after.readings.map((row) => [row.id, row]));
  check(before.readings.every((row) => JSON.stringify(savedReadings.get(row.id)) === JSON.stringify(row)), "Operational readings remain intact");
  check(!after.readings.some((row) => row.deviceId?.startsWith("simulation-energy-")), "Synthetic readings never enter operational storage");
  check(writes.length === 0 && errors.length === 0, "Simulation, charts and exports have no operational writes or browser errors");
  console.log(`PASS ${checks} ${production ? "read-only production" : "QA"} energy simulation UI checks: labelled scenario, six meters, energy/carbon calculations, seven days, all-record exports, charts, mobile, English/dark mode and unchanged operational data.`);
} finally { await context.request.delete(base + "/api/auth"); await browser.close(); }
