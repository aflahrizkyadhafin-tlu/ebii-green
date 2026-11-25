import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
const base = process.env.EBII_TEST_URL || "http://127.0.0.1:3127";
assert(["127.0.0.1", "localhost", "[::1]"].includes(new URL(base).hostname), "UI writes require isolated loopback QA.");
const { chromium } = await import(process.env.EBII_PLAYWRIGHT_MODULE || "playwright");
const browser = await chromium.launch({ channel: process.env.EBII_BROWSER_CHANNEL || "msedge", headless: true });
const output = process.env.EBII_QA_DIR || "/tmp/ebii-workspace-ui";
await mkdir(output, { recursive: true });
let checks = 0;
const check = (value, label) => { assert(value, label); checks++; };
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, timezoneId: "UTC" });
await context.addCookies([{ name: "ebii_language", value: "id", url: base }]);
const errors = [];
try {
  await context.request.post(base + "/api/auth", { data: { phoneNumber: "081234560001", password: process.env.EBII_TEST_ADMIN_PASSWORD || "Admin123!" } });
  const act = async (data) => { const response = await context.request.post(base + "/api/operations", { data });
    const body = await response.json(); assert(response.ok(), JSON.stringify(body)); return body; };
  const tag = Date.now();
  const partner = (await act({ action: "partner.save", name: "Workspace UI " + tag, kind: "company", address: "QA" })).result.id;
  const pond = (await act({ action: "pond.save", name: "Workspace UI pond " + tag, partnerId: partner, kind: "kolam", location: "QA", area: null, userId: "user-003" })).result.id;
  const now = Date.now(), yesterday = new Date(now + 7 * 3600000 - 86400000).toISOString().slice(0, 10);
  const previous = new Date(now + 7 * 3600000 - 2 * 86400000).toISOString().slice(0, 10);
  for (const [day, ph] of [[previous, 6.1], [yesterday, 7.1]])
    await act({ action: "reading.manual", pondId: pond, timestamp: `${day}T12:00:00+07:00`, values: { ph }, note: "Date QA " + day });
  await act({ action: "reading.manual", pondId: pond, timestamp: new Date(now).toISOString(), values: { ph: 8.1 }, note: "Date QA today" });
  for (let i = 0; i < 24; i++) await act({ action: "reading.manual", pondId: pond, timestamp: new Date(now - i * 60000 - 10000).toISOString(), values: { ph: 7.2 + i * 0.01 }, note: "Page QA " + i });
  const device = (await act({ action: "device.save", pondId: pond, name: "QA Meter " + tag, kind: "aerator", enabled: true,
    staleAfterSeconds: 120, offlineAfterSeconds: 600, baselineW: 100, minPowerW: 0, maxPowerW: 1000, expectedOn: false, anomalySeconds: 30 })).result;
  for (const [timestamp, energy] of [[`${previous}T23:30:00+07:00`, 10], [`${yesterday}T00:30:00+07:00`, 11], [`${yesterday}T01:30:00+07:00`, 13]]) {
    const response = await context.request.post(base + "/api/telemetry", { headers: { Authorization: "Bearer " + device.apiKey },
      data: { deviceId: device.id, timestamp, values: { energy, power: 100 } } });
    check(response.ok(), "Isolated meter fixture accepted");
  }
  const page = await context.newPage(); page.on("pageerror", (error) => errors.push(error.message));
  const go = async (route, scope = true) => {
    await page.goto(base + "/dashboard/" + route);
    await page.getByRole("heading", { level: 1 }).waitFor();
    if (scope) {
      const scope = page.getByTestId("partner-pond-select");
      await scope.locator("select").nth(0).selectOption(partner);
      await scope.locator("select").nth(1).selectOption(pond);
    }
    check(await page.locator("main form").count() === 0, route + " has no inline write forms");
    for (const table of await page.locator("main table").all()) {
      check(await table.locator("tbody tr").count() <= 8, route + " table is paginated");
      const container = table.locator("..").locator("..");
      check(await container.getByRole("button", { name: /^(Halaman berikutnya|Next page)$/ }).count() >= 1, route + " table has pagination controls");
    }
  };
  const open = async (label) => {
    await page.getByRole("button", { name: label, exact: true }).click();
    const modal = page.getByRole("dialog"); await modal.waitFor();
    check(await page.evaluate(() => document.activeElement?.closest("dialog") !== null), label + " traps initial focus");
    check(await page.evaluate(() => document.body.style.overflow === "hidden"), label + " locks background scroll");
    return modal;
  };
  const save = async (modal, label = "Simpan") => {
    await modal.getByRole("button", { name: label, exact: true }).click();
    await modal.waitFor({ state: "detached" }); check(true, "Modal saves and closes: " + label);
    await page.waitForFunction(() => document.body.style.overflow !== "hidden");
  };
  const custom = async (from, to) => {
    const select = page.getByRole("combobox", { name: /^(Periode|Periode laporan)$/ });
    await select.selectOption("custom");
    await page.getByLabel("Dari tanggal", { exact: true }).fill(from);
    await page.getByLabel("Sampai tanggal", { exact: true }).fill(to);
  };
  for (const route of ["sensors", "alerts", "aerators", "logbook", "costs", "maintenance", "ai-evaluation"]) {
    await go(route);
    check(await page.getByRole("combobox", { name: /^(Periode|Periode laporan)$/ }).locator('option[value="custom"]').count() === 1, route + " has a custom period");
    await custom(yesterday, yesterday);
    check(await page.getByLabel("Dari tanggal", { exact: true }).isVisible(), route + " exposes date range");
    check(await page.locator("main").getByRole("alert").count() === 0, route + " accepts a valid custom period");
  }
  await go("sensors");
  const history = page.locator("section").filter({ has: page.getByRole("heading", { name: "Riwayat & ekspor", exact: true }) });
  await page.getByLabel("Sumber data", { exact: true }).selectOption("manual");
  await page.getByLabel("Periode", { exact: true }).selectOption("all");
  await history.getByRole("button", { name: "Halaman berikutnya", exact: true }).click();
  check(await history.getByRole("button", { name: "2", exact: true }).getAttribute("aria-current") === "page", "History pagination advances");
  await custom(yesterday, yesterday);
  check(await history.locator("tbody tr").count() === 1 && (await history.locator("tbody").innerText()).includes("7,1"), "Custom range filters measurement date, in WIB even with UTC browser");
  check(await history.getByRole("button", { name: "1", exact: true }).getAttribute("aria-current") === "page", "Filter change resets pagination");
  const pending = page.waitForEvent("download"); await history.getByRole("button", { name: "CSV", exact: true }).click();
  const csv = await readFile(await (await pending).path(), "utf8");
  check(csv.includes("Date QA " + yesterday) && !csv.includes("Date QA " + previous) && !csv.includes("Date QA today"), "Export uses exactly the selected custom range");
  const startTime = page.getByLabel("Waktu mulai (WIB)", { exact: true });
  const endTime = page.getByLabel("Waktu akhir (WIB)", { exact: true });
  check(await startTime.inputValue() === "00:00" && await endTime.inputValue() === "23:59", "Custom sensor times start with full-day coverage");
  for (const [clock, note] of [["11:59:59.999", "Time QA before"], ["12:00:59.999", "Time QA inclusive end"], ["12:01:00", "Time QA after"]])
    await act({ action: "reading.manual", pondId: pond, timestamp: `${yesterday}T${clock}+07:00`, values: { ph: 7.2 }, note });
  const refreshed = page.waitForResponse((response) => new URL(response.url()).pathname === "/api/operations" && response.request().method() === "GET");
  await page.getByRole("button", { name: "Perbarui", exact: true }).click(); await refreshed;
  await startTime.fill("12:00"); await endTime.fill("12:00");
  check(await page.getByTestId("measured-trend").getAttribute("data-point-count") === "2", "Sensor chart includes both start and final millisecond of the selected WIB minute");
  check(await history.locator("tbody tr").count() === 2, "History follows custom sensor times");
  const sensorTable = page.locator("section").filter({ has: page.getByRole("heading", { name: "Data Sensor Kolam/Tambak", exact: true }) });
  check(await sensorTable.locator("tbody tr").count() === 2, "Full sensor table follows the same selected time range");
  const timeDownload = page.waitForEvent("download"); await history.getByRole("button", { name: "CSV", exact: true }).click();
  const timedCsv = await readFile(await (await timeDownload).path(), "utf8");
  check(timedCsv.includes("Time QA inclusive end") && !timedCsv.includes("Time QA before") && !timedCsv.includes("Time QA after"), "Export excludes samples outside the selected minute");
  await page.setViewportSize({ width: 390, height: 844 });
  check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "Custom date and time controls fit mobile");
  await page.screenshot({ path: output + "/sensor-time-mobile.png", animations: "disabled" });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await endTime.fill("");
  await page.getByRole("alert").filter({ hasText: "Isi waktu" }).waitFor();
  check(await history.getByRole("button", { name: "CSV", exact: true }).isDisabled(), "Empty end time cannot export unfiltered data");
  await endTime.fill("11:59");
  await page.getByRole("alert").filter({ hasText: "Waktu mulai" }).waitFor();
  check(await page.getByTestId("measured-trend").getAttribute("data-point-count") === "0", "Reversed same-day time range does not display unfiltered records");
  await startTime.fill("00:00"); await endTime.fill("23:59");
  await page.getByLabel("Dari tanggal", { exact: true }).fill(new Date(now + 7 * 3600000).toISOString().slice(0, 10));
  await page.getByRole("alert").filter({ hasText: "Tanggal awal" }).waitFor();
  check(await history.getByRole("button", { name: "CSV", exact: true }).isDisabled(), "Reversed range cannot export unfiltered data");
  await go("costs"); await custom(yesterday, yesterday);
  const actual = page.locator("section").filter({ has: page.getByText("Energi meter aktual", { exact: true }) });
  check((await actual.innerText()).includes("2 kWh"), "Custom meter report excludes the crossing boundary interval");
  await go("users", false);
  let modal = await open("Tambah pengguna");
  const username = "UI Operator " + tag, phone = "087" + String(tag).slice(-10);
  await modal.locator('[name="name"]').fill(username);
  await modal.locator('[name="phoneNumber"]').fill(phone);
  await modal.locator('[name="partnerId"]').selectOption(partner);
  await modal.locator('[name="password"]').fill("Ui-Operator-12345!");
  await save(modal);
  const userRow = page.getByRole("row").filter({ hasText: username });
  // New records may be on another page; navigate without altering the stored data.
  while (!(await userRow.count()) && !(await page.getByRole("button", { name: "Halaman berikutnya", exact: true }).isDisabled()))
    await page.getByRole("button", { name: "Halaman berikutnya", exact: true }).click();
  check((await userRow.innerText()).includes("Workspace UI " + tag), "New user is linked to the selected partner");
  await userRow.getByRole("button", { name: "Edit pengguna", exact: true }).click();
  modal = page.getByRole("dialog");
  check(await modal.locator('[name="password"]').inputValue() === "", "Edit never reveals stored password");
  await modal.locator('[name="name"]').fill(username + " Edited"); await save(modal);
  const updated = page.getByRole("row").filter({ hasText: username + " Edited" });
  await updated.getByRole("button", { name: "Hapus pengguna", exact: true }).click();
  modal = page.getByRole("dialog");
  check(await modal.getByText(/Riwayat operasional tetap disimpan/).isVisible(), "Deletion requires a clear confirmation modal");
  await save(modal, "Hapus pengguna"); check(await updated.count() === 0, "Deleted user is removed from management");
  await go("logbook");
  modal = await open("Mulai siklus baru");
  await modal.locator('[name="name"]').fill("UI Cycle " + tag);
  await modal.locator('[name="species"]').fill("Nila");
  await modal.locator('[name="startAt"]').fill(previous + "T01:00");
  await modal.locator('[name="stockedCount"]').fill("1000"); await save(modal);
  modal = await open("Catat kegiatan");
  await modal.locator('[name="quantity"]').fill("3");
  await modal.locator('[name="note"]').fill("UI feed QA"); await save(modal);
  check((await page.locator("main").innerText()).includes("UI feed QA"), "Journal entry persists through its modal");
  modal = await open("Tutup siklus"); await save(modal, "Tutup siklus budidaya");
  check(await page.getByRole("button", { name: "Catat kegiatan", exact: true }).count() === 0, "Closing a cycle removes further journal writes");
  await go("maintenance");
  modal = await open("Jadwalkan pekerjaan");
  await modal.locator('[name="kind"]').selectOption("cleaning");
  await modal.locator('[name="note"]').fill("UI cleaning QA"); await save(modal);
  await page.getByRole("button", { name: "Catat hasil", exact: true }).click(); modal = page.getByRole("dialog");
  await modal.locator('[name="note"]').fill("UI completed QA"); await save(modal);
  check((await page.locator("main").innerText()).includes("UI completed QA"), "Maintenance completion persists through its modal");
  await go("ai-evaluation");
  modal = await open("Buat peramalan dari data terbaru");
  await modal.locator('[name="deviceId"]').selectOption(""); await modal.locator('[name="metric"]').selectOption("ph");
  await save(modal);
  await page.getByRole("button", { name: "Evaluasi", exact: true }).click(); modal = page.getByRole("dialog");
  await modal.locator('[name="note"]').fill("UI evaluation QA"); await save(modal);
  await go("settings"); modal = await open("Edit batas kualitas air");
  const thresholdValues = { signalDbm: [-85, -30], ammonia: [0, 0.5], nitrate: [0, 50], nitrite: [0, 0.5], salinity: [10, 25] };
  for (const [metric, [min, max]] of Object.entries(thresholdValues)) {
    check(await modal.locator(`[name="${metric}Min"]`).inputValue() === "" && await modal.locator(`[name="${metric}Max"]`).inputValue() === "", metric + " limits start unconfigured");
    await modal.locator(`[name="${metric}Min"]`).fill(String(min));
    await modal.locator(`[name="${metric}Max"]`).fill(String(max));
  }
  await modal.locator('[name="phMin"]').fill("6.5"); await save(modal);
  check((await page.getByRole("row").filter({ hasText: "pH" }).innerText()).includes("6.5"), "Threshold summary updates after saving its modal");
  check(await page.locator("main tbody tr").count() === 8, "All eight sensor thresholds fit on one table page");
  await go("settings"); modal = await open("Edit batas kualitas air");
  for (const [metric, [min, max]] of Object.entries(thresholdValues)) {
    check(Number(await modal.locator(`[name="${metric}Min"]`).inputValue()) === min && Number(await modal.locator(`[name="${metric}Max"]`).inputValue()) === max, metric + " limits persist after reload");
  }
  await modal.locator('[name="signalDbmMin"]').fill("-20");
  await modal.getByRole("button", { name: "Simpan", exact: true }).click();
  await modal.getByRole("alert").waitFor();
  check(await modal.isVisible(), "Invalid negative dBm range keeps the modal open with an error");
  await modal.locator('[name="signalDbmMin"]').fill("-85");
  await modal.locator('[name="ammoniaMax"]').fill("");
  await modal.getByRole("button", { name: "Simpan", exact: true }).click();
  await modal.getByRole("alert").waitFor();
  check(await modal.isVisible(), "A single empty optional bound is rejected");
  for (const metric of Object.keys(thresholdValues)) {
    await modal.locator(`[name="${metric}Min"]`).fill("");
    await modal.locator(`[name="${metric}Max"]`).fill("");
  }
  await save(modal);
  const thresholdSnapshot = await (await context.request.get(base + "/api/operations")).json();
  check(Object.keys(thresholdSnapshot.ponds.find((p) => p.id === pond).qualityLimits).length === 0, "Clearing every optional pair disables all five limits through the real form");
  await go("costs"); modal = await open("Pengaturan tarif dan sumber faktor karbon");
  await modal.locator('[name="tariffPerKwh"]').fill("1600"); await save(modal);
  await go("account", false); modal = await open("Ganti password akun");
  await page.keyboard.press("Escape"); await modal.waitFor({ state: "detached" });
  await page.waitForFunction(() => document.body.style.overflow !== "hidden");
  check(await page.evaluate(() => document.body.style.overflow !== "hidden"), "Cancel restores background scrolling without saving");
  await go("users", false);
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    modal = await open("Tambah pengguna");
    check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "Modal fits viewport " + width);
    await page.screenshot({ path: `${output}/users-modal-${width}.png`, animations: "disabled" });
    await page.keyboard.press("Escape"); await modal.waitFor({ state: "detached" });
  }
  await page.getByRole("button", { name: "Bahasa", exact: true }).click();
  await page.getByRole("button", { name: "Dark mode", exact: true }).click();
  modal = await open("Add user");
  check(await modal.getByLabel("User partner *", { exact: true }).isVisible(), "User modal supports English");
  await page.screenshot({ path: output + "/users-modal-dark-en.png", animations: "disabled" });
  await page.keyboard.press("Escape"); await modal.waitFor({ state: "detached" });
  await go("sensors"); await page.getByRole("combobox", { name: "Period", exact: true }).selectOption("custom");
  check(await page.getByLabel("From date", { exact: true }).isVisible(), "Custom dates support English and dark mode");
  await page.screenshot({ path: output + "/custom-period-dark-en.png", animations: "disabled" });
  await go("settings");
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    modal = await open("Edit water-quality limits");
    for (const [label, unit] of [["Signal", "dBm"], ["Ammonia", "mg/L"], ["Nitrate", "mg/L"], ["Nitrite", "mg/L"], ["Salinity", "ppt"]])
      check(await modal.getByLabel(`Minimum ${label} (${unit}) · optional`, { exact: true }).count() === 1 && await modal.getByLabel(`Maximum ${label} (${unit}) · optional`, { exact: true }).count() === 1, label + " threshold labels support English");
    check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "Threshold modal fits viewport " + width);
    await page.screenshot({ path: `${output}/thresholds-modal-dark-en-${width}.png`, animations: "disabled" });
    await page.keyboard.press("Escape"); await modal.waitFor({ state: "detached" });
  }
  check(errors.length === 0, "No browser runtime errors: " + errors.join("; "));
  console.log(`PASS ${checks} workspace UI assertions: custom dates, exports, meter boundaries, pagination, real CRUD modals, mobile, English and dark mode.`);
} finally { await context.request.delete(base + "/api/auth"); await browser.close(); }
