import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";

const base = process.env.EBII_RELEASE_URL || "http://127.0.0.1:3107";
const destination = new URL(base);
assert(
  ["localhost", "127.0.0.1", "[::1]"].includes(destination.hostname) ||
    (destination.protocol === "https:" && destination.hostname === "ebii.sivia.id"),
  "Release checks must target the EBII app or an isolated loopback instance.",
);
const { chromium } = await import(process.env.EBII_PLAYWRIGHT_MODULE || "playwright");
const browser = await chromium.launch({ channel: process.env.EBII_BROWSER_CHANNEL || "msedge", headless: true });
const output = process.env.EBII_QA_DIR || "/tmp/ebii-release-qa";
await mkdir(output, { recursive: true });
let checks = 0;
const errors = [];
const check = (value, message) => { assert(value, message); checks++; };
const accounts = [
  ["admin", "081234560001", process.env.EBII_RELEASE_ADMIN_PASSWORD],
  ["petambak", "081234560002", process.env.EBII_RELEASE_FARMER_PASSWORD],
];
assert(accounts.every((account) => account[2]), "Supply release account passwords through environment variables.");
const legacyRoutes = ["sensors", "energy", "settings", "ai-recommendation", "ai-prediction", "ai-forecast"];

try {
  const anonymous = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const publicPage = await anonymous.newPage();
  check((await publicPage.goto(base + "/")).status() === 200, "Public website responds successfully");
  await publicPage.screenshot({ path: output + "/landing.png", fullPage: false });
  check((await publicPage.goto(base + "/guest")).status() === 200, "Guest demonstration remains reachable");
  await publicPage.goto(base + "/dashboard");
  await publicPage.waitForURL("**/login");
  check(true, "Anonymous dashboard requests remain protected by server authentication");
  check((await anonymous.request.get(base + "/api/operations")).status() === 401, "Anonymous operational data remains inaccessible");
  await anonymous.close();

  for (const [role, phoneNumber, password] of accounts) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, timezoneId: "Asia/Jakarta" });
    const page = await context.newPage();
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
    await page.goto(base + "/login");
    check(await page.getByText("Akun Demo Tersedia", { exact: true }).count() === 0, "Production login never reveals demo passwords");
    await page.getByRole("textbox", { name: "Nomor HP", exact: true }).fill(phoneNumber);
    await page.getByRole("textbox", { name: "Password Tampilkan password", exact: true }).fill(password);
    await page.getByRole("button", { name: "Masuk Dashboard", exact: true }).click();
    await page.getByTestId("legacy-dashboard").waitFor();
    check(true, role + " login uses the retained database credentials");
    const cookie = (await context.cookies()).find((entry) => entry.name === "ebii_session");
    check(cookie?.httpOnly, "Server session remains HttpOnly");
    if (destination.protocol === "https:") check(cookie.secure, "HTTPS session remains Secure");
    const response = await context.request.get(base + "/api/operations");
    check(response.ok(), "Authenticated snapshot API responds successfully");
    const snapshot = await response.json();
    check(snapshot.user.role === role, "Server determines the account role");
    const nav = page.getByRole("navigation", { name: "Navigasi dashboard", exact: true });
    check(await nav.locator("a:visible").count() === (role === "admin" ? 9 : 7), "Primary navigation matches the legacy commit");
    check(await nav.locator("summary").count() === 0, "No advanced sidebar group remains");
    check(await page.getByRole("heading", { name: "Analisis Tren Sensor", exact: true }).isVisible(), "Legacy detailed dashboard is restored");
    if (!snapshot.readings.length)
      check(await page.locator('[aria-label="Kualitas Air Tambak"]').getByText("Belum ada data", { exact: true }).count() === 8, "Empty production database has no fabricated measurements");
    if (role === "admin") {
      for (const label of ["Tambak Aktif", "Total Sensor", "Rata-rata pH", "Status Alert"])
        check(await page.getByText(label, { exact: true }).isVisible(), "Legacy KPI is visible: " + label);
      check(await page.getByRole("heading", { name: "Ringkasan Semua Tambak", exact: true }).isVisible(), "Original pond summary is restored");
      check(await page.getByRole("button", { name: "Tampilan Detail", exact: true }).count() === 0, "Admin retains the original dashboard behavior");
    } else {
      check(snapshot.ponds.every((pond) => pond.userId === snapshot.user.id), "Farmer snapshot is restricted to assigned ponds");
      check(await nav.getByRole("link", { name: "Manajemen User", exact: true }).count() === 0, "Admin menus remain absent for farmers");
      await page.getByRole("button", { name: "Tampilan Sederhana", exact: true }).click();
      await page.getByRole("button", { name: "Beralih ke Tampilan Detail", exact: true }).waitFor();
      if (!snapshot.readings.length)
        check(await page.getByRole("heading", { name: "DATA BELUM MENCUKUPI", exact: true }).isVisible(), "Unmeasured pond is never marked safe in simple mode");
      await page.screenshot({ path: output + "/petambak-simple.png", fullPage: true });
      await page.getByRole("button", { name: "Beralih ke Tampilan Detail", exact: true }).click();
      await page.getByTestId("legacy-dashboard").waitFor();
    }
    await page.screenshot({ path: output + "/" + role + "-desktop.png", fullPage: true });
    for (const width of [320, 390, 768]) {
      await page.setViewportSize({ width, height: 844 });
      check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), role + " dashboard fits width " + width);
    }
    await page.setViewportSize({ width: 390, height: 844 });
    check(await page.getByTestId("legacy-dashboard").count() === 1, "Phone view contains only one dashboard");
    check(await page.locator("header").count() === 1, "Phone view contains only one topbar");
    check(await page.getByRole("button", { name: "Keluar", exact: true }).isVisible(), "Phone logout has an accessible label");
    await page.screenshot({ path: output + "/" + role + "-mobile.png", fullPage: false, animations: "disabled" });
    await page.locator("header details > summary").click();
    const mobile = page.locator("header nav");
    check(await mobile.locator("a:visible").count() === (role === "admin" ? 9 : 7), "Mobile navigation matches the legacy role");
    await mobile.getByRole("link", { name: "Monitoring Sensor", exact: true }).click();
    await page.getByRole("heading", { name: "Monitoring Sensor & Riwayat", exact: true }).waitFor();
    check(!(await mobile.isVisible()), "Mobile navigation closes after selecting a page");
    for (const route of [...legacyRoutes, ...(role === "admin" ? ["ponds", "users"] : []), "account", "alerts", "aerators"]) {
      check((await page.goto(base + "/dashboard/" + route)).status() === 200, role + " route remains available: " + route);
      check(await page.locator("main").getByRole("alert").count() === 0, "No application error on " + route);
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole("button", { name: "Keluar", exact: true }).click();
    await page.waitForURL(base + "/");
    check((await context.request.get(base + "/api/operations")).status() === 401, "Logout terminates the server session");
    await context.close();
  }
  check(errors.length === 0, "No application runtime or console errors: " + errors.join("; "));
  console.log("PASS " + checks + " read-only release checks: legacy UI, protected access, database login, responsive views, routes, and logout.");
} finally {
  await browser.close();
}
