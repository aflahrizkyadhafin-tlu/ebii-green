import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";

const base = process.env.EBII_RELEASE_URL || "http://127.0.0.1:3110";
const destination = new URL(base);
assert(["localhost", "127.0.0.1", "[::1]"].includes(destination.hostname) ||
  (destination.protocol === "https:" && destination.hostname === "ebii.sivia.id"),
  "Release checks must target EBII or an isolated loopback instance.");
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
assert(accounts.every((account) => account[2]), "Supply account passwords through environment variables.");
const routes = ["sensors", "energy", "settings", "ai-recommendation", "ai-prediction", "ai-forecast",
  "devices", "alerts", "aerators", "do", "logbook", "costs", "maintenance", "ai-evaluation", "account"];
async function logo(scope, tone) {
  const image = scope.getByRole("img", { name: "EBII Green System", exact: true });
  check(await image.count() === 1, "One real logo in the scoped " + tone + " surface");
  check((await image.getAttribute("src")).endsWith("Logo - " + tone + ".png"), "Correct " + tone + " logo asset");
  await image.evaluate((element) => element.decode());
  check(await image.evaluate((element) => element.naturalWidth === 1774), "Original logo loads without distortion or missing asset");
}
try {
  const anonymous = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const publicPage = await anonymous.newPage();
  check((await publicPage.goto(base + "/")).status() === 200, "Public website is reachable");
  await logo(publicPage.locator("nav"), "Dark");
  await publicPage.screenshot({ path: output + "/landing.png", fullPage: false, animations: "disabled" });
  check((await publicPage.goto(base + "/guest")).status() === 200, "Guest demonstration remains separate");
  await logo(publicPage.locator("nav"), "Light");
  await publicPage.goto(base + "/dashboard");
  await publicPage.waitForURL("**/login");
  check(true, "Anonymous dashboard access redirects to login");
  check((await anonymous.request.get(base + "/api/operations")).status() === 401, "Anonymous data access is denied");
  await anonymous.close();

  for (const [role, phoneNumber, password] of accounts) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, timezoneId: "Asia/Jakarta" });
    const page = await context.newPage();
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
    await page.goto(base + "/login");
    check(await page.getByText("Akun Demo Tersedia", { exact: true }).count() === 0, "Login never reveals demo passwords");
    await page.getByRole("textbox", { name: "Nomor HP", exact: true }).fill(phoneNumber);
    await page.getByRole("textbox", { name: "Password Tampilkan password", exact: true }).fill(password);
    await page.getByRole("button", { name: "Masuk Dashboard", exact: true }).click();
    await page.getByTestId("latest-dashboard").waitFor();
    check(true, role + " retains database-backed login");
    const cookie = (await context.cookies()).find((entry) => entry.name === "ebii_session");
    check(cookie?.httpOnly, "Session is HttpOnly");
    if (destination.protocol === "https:") check(cookie.secure, "HTTPS session is Secure");
    const response = await context.request.get(base + "/api/operations");
    check(response.ok(), "Authenticated snapshot API succeeds");
    const snapshot = await response.json();
    check(snapshot.user.role === role, "Role is determined by the server");
    const quality = page.locator('[aria-label="Kualitas Air Tambak"]');
    check(await quality.getByTestId("sensor-card").count() === 6, "Exactly six measured sensor cards");
    for (const label of ["Signal", "Temp", "pH", "Ammonia", "Nitrate", "Nitrite", "Status"])
      check(await quality.getByText(label, { exact: true }).isVisible(), "Required field is visible: " + label);
    check(await quality.getByText("dBm", { exact: true }).isVisible(), "Signal has dBm units");
    check(await quality.getByText("Alkali", { exact: true }).count() === 0 && await quality.getByText("Acid", { exact: true }).count() === 0, "Legacy optional slots are absent from the requested dashboard");
    if (!snapshot.readings.length) {
      check(await quality.getByTestId("sensor-card").getByText("Belum ada data", { exact: true }).count() === 6, "Missing values are never fabricated");
      check(await page.getByTestId("sensor-status").getByText("Normal", { exact: true }).count() === 0, "Empty pond is not marked normal");
    }
    await logo(page.locator("header"), "Light");
    if (role === "petambak")
      check(snapshot.ponds.every((pond) => pond.userId === snapshot.user.id), "Farmer sees only assigned ponds");
    check(await page.getByRole("heading", { name: "Tren Kualitas Air", exact: true }).count() === 0, "Latest simple view is the initial preference");
    await page.getByRole("button", { name: "Tampilan Detail", exact: true }).click();
    await page.getByRole("heading", { name: "Tren Kualitas Air", exact: true }).waitFor();
    check(true, "Detail toggle exposes the measured trend");
    const nav = page.getByRole("navigation", { name: "Navigasi dashboard", exact: true });
    check(await nav.locator("a:visible").count() === (role === "admin" ? 9 : 7), "Primary role menus remain concise");
    check(await nav.locator("summary").count() === 1, "Latest advanced modules are reachable");
    await logo(page.locator("aside"), "Dark");
    await nav.locator("summary").click();
    check(await nav.locator("a:visible").count() === (role === "admin" ? 18 : 16), "All operational modules remain accessible");
    if (role === "admin") {
      for (const label of ["Tambak aktif", "Perangkat terhubung", "Peringatan aktif", "Pengukuran tersimpan"])
        check(await page.getByText(label, { exact: true }).isVisible(), "Latest admin summary: " + label);
    } else
      check(await nav.getByRole("link", { name: "Manajemen User", exact: true }).count() === 0, "Farmer has no admin tools");
    await page.screenshot({ path: output + "/" + role + "-desktop.png", fullPage: true, animations: "disabled" });
    await page.reload();
    await page.getByRole("heading", { name: "Tren Kualitas Air", exact: true }).waitFor();
    check(true, "View preference survives reload");
    for (const width of [320, 390, 768]) {
      await page.setViewportSize({ width, height: 844 });
      check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), role + " fits viewport " + width);
    }
    await page.setViewportSize({ width: 390, height: 844 });
    check(await page.getByTestId("latest-dashboard").count() === 1 && await page.locator("header").count() === 1, "Phone view has no duplicated dashboard or topbar");
    check(await page.getByRole("button", { name: "Keluar", exact: true }).isVisible(), "Phone logout remains accessible");
    await page.screenshot({ path: output + "/" + role + "-mobile.png", fullPage: false, animations: "disabled" });
    await page.locator("header details > summary").click();
    const mobile = page.locator("header nav");
    check(await mobile.locator("a:visible").count() === (role === "admin" ? 18 : 16), "Mobile menu includes the latest modules with correct role scope");
    await mobile.getByRole("link", { name: "Monitoring Sensor", exact: true }).click();
    await page.getByRole("heading", { name: "Monitoring Sensor & Riwayat", exact: true }).waitFor();
    check(!(await mobile.isVisible()), "Mobile navigation closes after selection");
    await page.getByRole("heading", { name: "Data Sensor Tambak", exact: true }).waitFor();
    check(await page.getByText("Signal (dBm)", { exact: true }).count() > 0, "History lists the required signal column");
    for (const route of [...routes, ...(role === "admin" ? ["ponds", "users"] : [])]) {
      check((await page.goto(base + "/dashboard/" + route)).status() === 200, role + " route is reachable: " + route);
      check(await page.locator("main").getByRole("alert").count() === 0, "No application error on " + route);
    }
    await page.getByRole("button", { name: "Keluar", exact: true }).click();
    await page.waitForURL(base + "/");
    check((await context.request.get(base + "/api/operations")).status() === 401, "Logout ends server authorization");
    await context.close();
  }
  check(errors.length === 0, "No browser runtime or console errors: " + errors.join("; "));
  console.log("PASS " + checks + " read-only release checks: latest dashboard, six sensors plus Status, original logos, account scope, responsive views, modules, and logout.");
} finally { await browser.close(); }
