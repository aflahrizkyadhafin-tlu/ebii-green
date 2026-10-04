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
    .getByRole("textbox", { name: "Password Tampilkan password", exact: true })
    .fill(process.env.EBII_TEST_ADMIN_PASSWORD || "Admin123!");
  await page
    .getByRole("button", { name: "Masuk Dashboard", exact: true })
    .click();
  await page.waitForURL("**/dashboard");
  await page
    .getByRole("heading", {
      name: "Dashboard Tambak",
      exact: true,
    })
    .waitFor();
  check(true, "Login form works through normal browser interaction");
  await page.getByRole("heading", { name: "Kualitas Air Tambak", exact: true }).waitFor();
  const sidebar = page.getByRole("navigation", { name: "Navigasi dashboard", exact: true });
  check(await sidebar.locator('a:visible').count() === 9, "Admin sees only the nine legacy navigation items initially");
  check(!(await sidebar.getByRole("link", { name: "Perangkat & IoT", exact: true }).isVisible()),
    "Additional tools are collapsed by default");
  await sidebar.locator("summary").click();
  check(await sidebar.getByRole("link", { name: "Perangkat & IoT", exact: true }).isVisible(),
    "Advanced tools remain reachable without removing features");
  await sidebar.locator("summary").click();
  check(await page.getByText("Belum ada data", { exact: true }).count() === 5,
    "Empty pond does not display simulated measurements or a healthy water status");
  check(!(await page.getByRole("heading", { name: "Tren Kualitas Air", exact: true }).count()),
    "Simple view is the default for admin");
  await page.getByRole("button", { name: "Tampilan Detail", exact: true }).click();
  await page.getByRole("heading", { name: "Tren Kualitas Air", exact: true }).waitFor();
  check(true, "Detailed trends are available on request");
  await page.reload();
  await page.getByRole("heading", { name: "Tren Kualitas Air", exact: true }).waitFor();
  check(true, "Dashboard view choice persists across reload");
  await page.getByRole("button", { name: "Tampilan Ringkas", exact: true }).click();
  check(await sidebar.locator('a:visible').count() === 9, "Returning to simple view keeps legacy navigation compact");
  await page.screenshot({
    path: output + "/overview-desktop.png",
    fullPage: true,
  });
  const pages = [
    ["devices", "Perangkat & Integrasi IoT"],
    ["alerts", "Pusat Alarm & Tindak Lanjut"],
    ["aerators", "Aerator Intelligence"],
    ["do", "Oksigen Terlarut & Hasil Aerasi"],
    ["logbook", "Logbook & Siklus Budidaya"],
    ["costs", "Biaya Operasional, Energi & Karbon"],
    ["maintenance", "Kalibrasi & Perawatan"],
    ["ai-evaluation", "Peramalan, Rekomendasi & Evaluasi Model"],
    ["sensors", "Monitoring Sensor & Riwayat"],
    ["settings", "Threshold Kualitas Air"],
    ["ponds", "Manajemen Tambak"],
    ["users", "Pengguna & Cakupan Akses"],
    ["account", "Keamanan Akun"],
  ];
  for (const [route, heading] of pages) {
    const response = await page.goto(base + "/dashboard/" + route);
    check(response.status() === 200, `${route} responds successfully`);
    await page.getByRole("heading", { name: heading, exact: true }).waitFor();
    const selector = page.getByLabel("Tambak", { exact: true });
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
    if (pages.findIndex((row) => row[0] === route) < 8)
      await page.screenshot({
        path: `${output}/${route}-desktop.png`,
        fullPage: true,
      });
  }
  await page.goto(base + "/dashboard/do");
  await page
    .getByRole("heading", {
      name: "Oksigen Terlarut & Hasil Aerasi",
      exact: true,
    })
    .waitFor();
  const ponds = page.getByLabel("Tambak", { exact: true });
  const fixture = (await ponds.locator("option").allTextContents())
    .filter((name) => name.startsWith("Uji integrasi "))
    .at(-1);
  assert(
    fixture,
    "Run check:operations first to create the isolated test fixture.",
  );
  await ponds.selectOption({ label: fixture });
  await page
    .getByLabel("Oksigen terlarut (DO) (mg/L)", { exact: true })
    .fill("5.4");
  await page
    .getByLabel("Alat ukur, lokasi sampling, dan catatan *", { exact: true })
    .fill("Uji UI otomatis pada database lokal.");
  await page.getByRole("button", { name: "Simpan", exact: true }).click();
  await page
    .getByText("Data berhasil disimpan di server.", { exact: true })
    .waitFor();
  check(true, "Manual DO form saves successfully");
  for (const format of ["CSV", "Excel", "PDF"]) {
    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: format, exact: true }).click();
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
    if (["devices", "do", "costs"].includes(route))
      await page.screenshot({
        path: `${output}/${route}-mobile.png`,
        fullPage: true,
      });
  }
  check(
    errors.length === 0,
    `No browser runtime/console errors: ${errors.join("; ")}`,
  );
  await page.goto(base + "/dashboard");
  await page.getByRole("heading", { name: "Kualitas Air Tambak", exact: true }).waitFor();
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: width > 1000 ? 1000 : 844 });
    check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
      `Simple dashboard fits width ${width}`);
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await page.screenshot({ path: `${output}/overview-${width}.png`, fullPage: true });
  }
  await page.setViewportSize({ width: 390, height: 844 });
  const header = page.locator("header");
  await header.locator("details > summary").filter({ hasText: "Menu" }).click();
  const mobileNav = header.locator("nav");
  const menuBounds = await mobileNav.boundingBox();
  check(menuBounds.x >= 0 && menuBounds.x + menuBounds.width <= 390,
    "Open mobile menu is fully inside the viewport, including its left edge");
  check(await mobileNav.locator('a:visible').count() === 9, "Mobile menu also starts with only legacy items");
  await mobileNav.locator("summary").click();
  await mobileNav.getByRole("link", { name: "Perangkat & IoT", exact: true }).click();
  await page.getByRole("heading", { name: "Perangkat & Integrasi IoT", exact: true }).waitFor();
  check(!(await mobileNav.isVisible()), "Mobile menu closes after opening an advanced tool");

  const farmer = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: "Asia/Jakarta" });
  const farmerPage = await farmer.newPage();
  farmerPage.on("pageerror", (error) => errors.push(error.message));
  await farmerPage.goto(base + "/login");
  await farmerPage.getByRole("textbox", { name: "Nomor HP", exact: true }).fill("081234560002");
  await farmerPage.getByRole("textbox", { name: "Password Tampilkan password", exact: true }).fill("Budi123!");
  await farmerPage.getByRole("button", { name: "Masuk Dashboard", exact: true }).click();
  await farmerPage.getByRole("heading", { name: "Kualitas Air Tambak", exact: true }).waitFor();
  check(await farmerPage.getByRole("button", { name: "Detail", exact: true }).isVisible(), "Petambak defaults to the simple dashboard");
  await farmerPage.locator("header > div").last().locator("details > summary").filter({ hasText: "Menu" }).click();
  const farmerMenuBounds = await farmerPage.locator("header nav").boundingBox();
  check(farmerMenuBounds.x >= 0 && farmerMenuBounds.x + farmerMenuBounds.width <= 390,
    "Petambak mobile menu is not clipped offscreen");
  check(!(await farmerPage.getByRole("link", { name: "Manajemen User", exact: true }).count()), "Petambak menu does not expose admin-only tools");
  await farmerPage.screenshot({ path: `${output}/petambak-mobile.png`, fullPage: true });
  check(errors.length === 0, `No browser runtime errors after dashboard interactions: ${errors.join("; ")}`);
  console.log(
    `PASS ${checks} UI assertions: admin/petambak login, compact navigation, dashboard views, 13 pages, exports, and responsive layouts.`,
  );
} finally {
  await browser.close();
}
