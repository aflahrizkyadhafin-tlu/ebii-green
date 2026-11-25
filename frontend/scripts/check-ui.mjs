import assert from "node:assert/strict";
import { mkdir, readFile, stat } from "node:fs/promises";
const base = process.env.EBII_TEST_URL || "http://127.0.0.1:3104";
assert(
  ["localhost", "127.0.0.1", "[::1]"].includes(new URL(base).hostname),
  "UI write tests require an isolated local database.",
);
const { chromium } = await import(
  process.env.EBII_PLAYWRIGHT_MODULE || "playwright"
);
const browser = await chromium.launch({
  channel: process.env.EBII_BROWSER_CHANNEL || "msedge",
  headless: true,
});
let checks = 0;
const check = (value, message) => {
  assert(value, message);
  checks++;
};
const errors = [];
const output = process.env.EBII_QA_DIR || "../.work/ebii-feature-qa";
await mkdir(output, { recursive: true });
try {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    timezoneId: "Asia/Jakarta",
  });
  await context.addCookies([{ name: "ebii_language", value: "id", url: base }]);
  const page = await context.newPage();
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await page.goto(base + "/login");
  await page
    .getByRole("textbox", { name: "Nomor HP", exact: true })
    .fill("081234560001");
  await page
    .getByLabel("Password", { exact: true })
    .fill(process.env.EBII_TEST_ADMIN_PASSWORD || "Admin123!");
  await page
    .getByRole("button", { name: "Masuk Dashboard", exact: true })
    .click();
  await page.waitForURL("**/dashboard");
  await page.getByTestId("latest-dashboard").waitFor();
  check(true, "Database-backed login opens the latest dashboard");
  const sidebar = page.getByRole("navigation", { name: "Navigasi dashboard", exact: true });
  check(await sidebar.locator("a:visible").count() === 9, "Admin navigation initially shows nine primary items");
  check(await sidebar.locator("summary").count() === 1, "Latest operational modules remain in the advanced menu");
  for (const label of ["Kolam/Tambak aktif", "Perangkat terhubung", "Peringatan aktif", "Pengukuran tersimpan"]) {
    check(await page.getByText(label, { exact: true }).isVisible(), `Latest admin summary is visible: ${label}`);
  }
  const quality = page.locator('[aria-label="Kualitas Air Kolam/Tambak"]');
  check(await quality.getByTestId("sensor-card").getByText("Belum ada data", { exact: true }).count() === 8, "Missing measurements stay unavailable in all eight sensor cards");
  check(await page.getByRole("heading", { name: "Tren Kualitas Air", exact: true }).count() === 0, "Latest simple view is the default");
  await page.getByRole("button", { name: "Tampilan Detail", exact: true }).click();
  await page.getByRole("heading", { name: "Tren Kualitas Air", exact: true }).waitFor();
  check(true, "Detail toggle displays the measured trend");
  check(await page.getByRole("switch").count() === 0, "Dashboard does not introduce false hardware controls");
  await page.getByRole("button", { name: "Ringkas navigasi", exact: true }).click();
  check(await page.getByRole("button", { name: "Perluas navigasi", exact: true }).isVisible(), "Original collapsible sidebar works");
  await page.getByRole("button", { name: "Perluas navigasi", exact: true }).click();
  await page.getByRole("heading", { name: "Kualitas Air Kolam/Tambak", exact: true }).waitFor();
  const snapshot = await (await page.request.get(base + "/api/operations")).json();
  const measuredPond = (await (await page.request.post(base + "/api/operations", { data: {
    action: "pond.save", partnerId: snapshot.partners[0].id, name: "Measured UI " + Date.now(), kind: "tambak",
    location: "Isolated QA", area: null, userId: "user-003",
  } })).json()).snapshot.ponds.at(-1);
  assert(measuredPond, "Isolated seed pond is required for measured-data UI checks.");
  const measured = await page.request.post(base + "/api/operations", { data: {
    action: "reading.manual", pondId: measuredPond.id, timestamp: new Date().toISOString(),
    values: { signalDbm: -65, signalStrength: 87, temperature: 28.4, ph: 7.4, ammonia: 0.12, nitrate: 15, nitrite: 0.08, do: 6.2, salinity: 16 },
    note: "Pengukuran uji UI pada database lokal terisolasi.",
  } });
  check(measured.ok(), "Measured-data fixture is written only to the isolated test database");
  await page.getByRole("button", { name: "Perbarui", exact: true }).click();
  await page.getByLabel("Kolam/Tambak", { exact: true }).selectOption(measuredPond.id);
  for (const value of ["-65", "28,4", "7,4", "0,12", "15", "0,08", "6,2", "16"])
    await quality.getByText(value, { exact: true }).waitFor();
  check(true, "All eight measured fields reach the latest cards without demo fallback");
  const partial = await page.request.post(base + "/api/operations", { data: {
    action: "reading.manual", pondId: measuredPond.id, timestamp: new Date().toISOString(),
    values: { ammonia: 0 }, note: "Nilai nol terukur; paket parsial uji UI.",
  } });
  check(partial.ok(), "Partial measured packet is accepted");
  await page.getByRole("button", { name: "Perbarui", exact: true }).click();
  await quality.getByText("0", { exact: true }).waitFor();
  check(await quality.getByText("7,4", { exact: true }).isVisible(), "New partial packet preserves the latest pH and a real zero stays valid");
  const late = await page.request.post(base + "/api/operations", { data: {
    action: "reading.manual", pondId: measuredPond.id, timestamp: new Date(Date.now() - 3600000).toISOString(),
    values: { ph: 5.5 }, note: "Paket historis uji; tidak boleh menggantikan pH terbaru.",
  } });
  check(late.ok(), "Delayed measurement is retained in local test history");
  await page.getByRole("button", { name: "Perbarui", exact: true }).click();
  check(await quality.getByText("7,4", { exact: true }).isVisible(), "Delayed packet does not overwrite the latest card");
  await page.screenshot({ path: output + "/overview-measured.png", fullPage: false });
  await page.goto(base + "/dashboard/sensors");
  await page.getByRole("heading", { name: "Data Sensor Kolam/Tambak", exact: true }).waitFor();
  await page.getByLabel("Kolam/Tambak", { exact: true }).selectOption(measuredPond.id);
  const sensorTable = page.locator("section").filter({ has: page.getByRole("heading", { name: "Data Sensor Kolam/Tambak", exact: true }) });
  for (const format of ["CSV", "Excel", "PDF"]) {
    const pendingDownload = page.waitForEvent("download");
    await sensorTable.getByRole("button", { name: format, exact: true }).click();
    const download = await pendingDownload;
    const bytes = await readFile(await download.path());
    check(download.suggestedFilename().startsWith("EBII-Data-Sensor-Kolam-Tambak-"), `${format} exports the sensor and meter table`);
    check(bytes.length > 100, `${format} sensor report is nonempty`);
    if (format === "CSV") {
      const csv = bytes.toString("utf8");
      check(["Signal (dBm)", "Temp (°C)", "pH", "Ammonia (mg/L)", "Nitrate (mg/L)", "Nitrite (mg/L)", "DO (mg/L)", "Salinitas (ppt)", "Meter kumulatif (kWh)", "Status"].every((label) => csv.includes(label)), "Sensor CSV contains every requested field and unit");
      check(csv.includes('"-65"') && !csv.includes('"87"'), "Export preserves measured dBm without treating legacy percent as RSSI");
    } else check(format === "PDF" ? bytes.subarray(0, 5).toString() === "%PDF-" : bytes.subarray(0, 2).toString() === "PK", `${format} sensor report has a valid file signature`);
  }
  await page.goto(base + "/dashboard");
  await page.getByTestId("latest-dashboard").waitFor();
  await page.getByLabel("Kolam/Tambak", { exact: true }).selectOption("pond-001");
  check(await quality.getByTestId("sensor-card").getByText("Belum ada data", { exact: true }).count() === 8, "Switching ponds never carries measurements into a different pond");
  await page.screenshot({
    path: output + "/overview-desktop.png",
    fullPage: false,
  });
  const pages = [
    ["devices", "Perangkat & Integrasi IoT"],
    ["alerts", "Pusat Alarm & Tindak Lanjut"],
    ["aerators", "Aerator Intelligence"],
    ["logbook", "Logbook & Siklus Budidaya"],
    ["costs", "Biaya Operasional, Energi & Karbon"],
    ["maintenance", "Kalibrasi & Perawatan"],
    ["ai-evaluation", "Peramalan, Rekomendasi & Evaluasi Model"],
    ["sensors", "Monitoring Sensor & Riwayat"],
    ["settings", "Threshold Kualitas Air"],
    ["ponds", "Manajemen Mitra & Kolam/Tambak"],
    ["users", "Pengguna & Cakupan Akses"],
    ["account", "Keamanan Akun"],
  ];
  for (const [route, heading] of pages) {
    const response = await page.goto(base + "/dashboard/" + route);
    check(response.status() === 200, `${route} responds successfully`);
    await page.getByRole("heading", { name: heading, exact: true }).waitFor();
    const selector = page.getByLabel("Kolam/Tambak", { exact: true });
    if (await selector.count()) {
      const options = await selector.locator("option").allTextContents();
      const fixture = options
        .filter((name) => name.startsWith("Uji integrasi "))
        .at(-1);
      if (fixture) await selector.selectOption({ label: fixture });
    }
    check(
      !(await page.locator("main").getByRole("alert").count()),
      `${route} has no visible application error`,
    );
    for (const action of await page.locator("main tbody button").all())
      check((await action.innerText()).trim() === "" && await action.locator("svg").count() === 1 && !!(await action.getAttribute("aria-label")) && !!(await action.getAttribute("title")), `${route} table action is an accessible icon without visible text`);
    if (pages.findIndex((row) => row[0] === route) < 8)
      await page.screenshot({
        path: `${output}/${route}-desktop.png`,
        fullPage: false,
      });
  }
  await page.goto(base + "/dashboard/do");
  await page.waitForURL("**/dashboard/sensors");
  check(true, "Legacy DO URL safely redirects to the current sensor history");
  await page
    .getByRole("heading", {
      name: "Monitoring Sensor & Riwayat",
      exact: true,
    })
    .waitFor();
  const ponds = page.getByLabel("Kolam/Tambak", { exact: true });
  const fixture = (await ponds.locator("option").allTextContents())
    .filter((name) => name.startsWith("Uji integrasi "))
    .at(-1);
  assert(
    fixture,
    "Run check:operations first to create the isolated test fixture.",
  );
  await ponds.selectOption({ label: fixture });
  await page.getByRole("button", { name: "Input manual", exact: true }).click();
  await page.getByRole("dialog", { name: "Catat hasil ukur manual", exact: true }).waitFor();
  await page
    .getByLabel("Temp (°C)", { exact: true })
    .fill("28.4");
  await page.getByLabel("DO (mg/L)", { exact: true }).fill("6.2");
  await page.getByLabel("Salinitas (ppt)", { exact: true }).fill("15");
  await page.getByLabel("Meter kumulatif (kWh)", { exact: true }).fill("125.5");
  await page
    .getByLabel("Alat ukur, lokasi sampling, dan catatan *", { exact: true })
    .fill("Uji UI otomatis pada database lokal.");
  await page.getByRole("button", { name: "Simpan", exact: true }).click();
  await page
    .getByText("Data berhasil disimpan di server.", { exact: true })
    .waitFor();
  const manualSnapshot = await (await page.request.get(base + "/api/operations")).json();
  check(manualSnapshot.readings.some((r) => r.source === "manual" && r.values.do === 6.2 && r.values.salinity === 15 && r.values.energy === 125.5), "Manual form saves DO, salinity and meter kWh without inventing an IoT source");
  await page.getByRole("button", { name: "Tutup", exact: true }).last().click();
  const history = page.locator("section").filter({ has: page.getByRole("heading", { name: "Riwayat & ekspor", exact: true }) });
  for (const format of ["CSV", "Excel", "PDF"]) {
    const downloadPromise = page.waitForEvent("download");
    await history.getByRole("button", { name: format, exact: true }).click();
    const download = await downloadPromise;
    const path = await download.path();
    check(
      (await stat(path)).size > 100,
      `${format} export generates a nonempty file`,
    );
    const bytes = await readFile(path);
    check(
      format === "PDF"
        ? bytes.subarray(0, 5).toString() === "%PDF-"
        : format === "Excel"
          ? bytes.subarray(0, 2).toString() === "PK"
          : bytes.toString("utf8").includes(fixture),
      `${format} file has the expected format/content`,
    );
  }
  await page.setViewportSize({ width: 390, height: 844 });
  for (const [route, heading] of pages.slice(0, 8)) {
    await page.goto(base + "/dashboard/" + route);
    await page.getByRole("heading", { name: heading, exact: true }).waitFor();
    const widths = await page.evaluate(() => ({
      scroll: document.documentElement.scrollWidth,
      viewport: innerWidth,
    }));
    check(
      widths.scroll <= widths.viewport + 1,
      `${route} does not overflow the mobile viewport (${widths.scroll}/${widths.viewport})`,
    );
    if (["devices", "sensors", "costs"].includes(route))
      await page.screenshot({
        path: `${output}/${route}-mobile.png`,
        fullPage: false,
      });
  }
  check(
    errors.length === 0,
    `No browser runtime/console errors: ${errors.join("; ")}`,
  );
  await page.goto(base + "/dashboard");
  await page.getByTestId("latest-dashboard").waitFor();
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: width > 1000 ? 1000 : 844 });
    check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
      `Latest dashboard fits width ${width}`);
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await page.screenshot({ path: `${output}/overview-${width}.png`, fullPage: false });
  }
  await page.setViewportSize({ width: 390, height: 844 });
  const header = page.locator("header");
  await header.locator("details > summary").filter({ hasText: "Menu" }).click();
  const mobileNav = header.locator("nav");
  const menuBounds = await mobileNav.boundingBox();
  check(menuBounds.x >= 0 && menuBounds.x + menuBounds.width <= 390,
    "Open mobile menu is fully inside the viewport, including its left edge");
  check(await mobileNav.locator('a:visible').count() === 17, "Mobile menu exposes current primary and operational items without DO");
  await mobileNav.getByRole("link", { name: "Monitoring Sensor", exact: true }).click();
  await page.getByRole("heading", { name: "Monitoring Sensor & Riwayat", exact: true }).waitFor();
  check(!(await mobileNav.isVisible()), "Mobile menu closes after opening a dashboard page");

  const farmer = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: "Asia/Jakarta" });
  await farmer.addCookies([{ name: "ebii_language", value: "id", url: base }]);
  const farmerPage = await farmer.newPage();
  farmerPage.on("pageerror", (error) => errors.push(error.message));
  await farmerPage.goto(base + "/login");
  await farmerPage.getByRole("textbox", { name: "Nomor HP", exact: true }).fill("081234560002");
  await farmerPage.getByLabel("Password", { exact: true }).fill("Budi123!");
  await farmerPage.getByRole("button", { name: "Masuk Dashboard", exact: true }).click();
  await farmerPage.getByTestId("latest-dashboard").waitFor();
  check(await farmerPage.getByRole("button", { name: "Tampilan Detail", exact: true }).isVisible(), "Petambak defaults to the latest simple view");
  check(await farmerPage.getByTestId("sensor-status").getByText("Normal", { exact: true }).count() === 0, "Unmeasured farmer water is not marked safe");
  await farmerPage.getByRole("button", { name: "Tampilan Detail", exact: true }).click();
  await farmerPage.getByRole("heading", { name: "Tren Kualitas Air", exact: true }).waitFor();
  await farmerPage.reload();
  await farmerPage.getByRole("heading", { name: "Tren Kualitas Air", exact: true }).waitFor();
  check(true, "Farmer mode preference persists on reload");
  await farmerPage.locator("header > div").last().locator("details > summary").filter({ hasText: "Menu" }).click();
  const farmerMenuBounds = await farmerPage.locator("header nav").boundingBox();
  check(farmerMenuBounds.x >= 0 && farmerMenuBounds.x + farmerMenuBounds.width <= 390,
    "Petambak mobile menu is not clipped offscreen");
  check(!(await farmerPage.getByRole("link", { name: "Manajemen User", exact: true }).count()), "Petambak menu does not expose admin-only tools");
  await farmerPage.screenshot({ path: `${output}/petambak-mobile.png`, fullPage: false });
  check(errors.length === 0, `No browser runtime errors after dashboard interactions: ${errors.join("; ")}`);
  console.log(
    `PASS ${checks} UI assertions: admin/petambak login, latest navigation, eight measured fields and status, manual DO/salinity/meter, database-backed views, 13 pages, exports, and responsive layouts.`,
  );
} finally {
  await browser.close();
}
