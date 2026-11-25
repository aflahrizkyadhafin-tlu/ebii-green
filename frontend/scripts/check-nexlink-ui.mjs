import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";

const base = process.env.EBII_TEST_URL || "http://127.0.0.1:8194";
assert(["127.0.0.1", "localhost", "[::1]"].includes(new URL(base).hostname), "Dashboard write checks require isolated loopback QA");
const output = process.env.EBII_QA_DIR || "/tmp/ebii-nexlink-ui";
await mkdir(output, { recursive: true });
const { chromium } = await import(process.env.EBII_PLAYWRIGHT_MODULE || "playwright");
const browser = await chromium.launch({ headless: true, executablePath: process.env.EBII_CHROMIUM_PATH, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
const results = [], errors = [];
const check = (value, label) => { assert(value, label); results.push(label); };
const login = async (context, farmer = false) => {
  const response = await context.request.post(base + "/api/auth", { headers: { Origin: base }, data: { phoneNumber: farmer ? "081234560002" : "081234560001", password: farmer ? "Budi123!" : "Admin123!" } });
  check(response.ok(), "QA authentication: " + (farmer ? "farmer" : "admin"));
};
async function auditStyles(page, label) {
  const issues = await page.locator(".ebii-dashboard").evaluate(root => {
    const visible = el => el.getClientRects().length && getComputedStyle(el).visibility !== "hidden" && !(el.closest("details:not([open])") && !el.closest("summary"));
    const failures = [];
    for (const el of root.querySelectorAll("button, select, input, textarea")) {
      if (!visible(el) || el.closest('[data-testid="preference-controls"]')) continue;
      if (el.matches('input[type="checkbox"],input[type="radio"],input[type="hidden"],#dashboard-menu-search')) continue;
      if (el.tagName === "BUTTON" && !/dashboard-(button|link-button|icon-button|mode-toggle|live|farmer-nav-item|switch|nav-link)/.test(el.className)) failures.push("button: " + el.textContent.trim().slice(0, 40));
      if (el.matches("select,input,textarea") && !el.classList.contains("dashboard-field")) failures.push("field: " + (el.getAttribute("aria-label") || el.name));
    }
    for (const el of root.querySelectorAll(".dashboard-card,.dashboard-modal,.dashboard-disclosure")) {
      if (!visible(el)) continue;
      if (!getComputedStyle(el).fontFamily.includes("Instrument")) failures.push("font: " + el.tagName);
      const radius = el.classList.contains("dashboard-chart-fullscreen") ? "0px" : el.classList.contains("dashboard-disclosure") ? "8px" : "10px";
      if (getComputedStyle(el).borderRadius !== radius) failures.push("radius: " + el.className);
    }
    if (root.querySelector('[style*="Times New Roman"]')) failures.push("serif override");
    return failures;
  });
  check(!issues.length, label + " uses shared Nexlink controls, panels and typography: " + issues.join("; "));
}
try {
  const admin = await browser.newContext({ viewport: { width: 1600, height: 1100 }, timezoneId: "Asia/Jakarta" });
  await admin.addCookies([{ name: "ebii_language", value: "id", url: base }]);
  await admin.addInitScript(() => localStorage.setItem("ebii_dashboard_view_v2", "detail"));
  await login(admin);
  const act = async data => { const r = await admin.request.post(base + "/api/operations", { headers: { Origin: base }, data }); assert(r.ok(), await r.text()); return (await r.json()).result; };
  const original = await (await admin.request.get(base + "/api/operations")).json();
  const pond = await act({ action: "pond.save", partnerId: original.partners[0].id, userId: "user-002", name: "Nexlink UI " + Date.now(), kind: "kolam", location: "Isolated QA" });
  await act({ action: "pond.threshold", pondId: pond.id, doMin: 4, doMax: 12, phMin: 6.8, phMax: 8.2, temperatureMin: 26, temperatureMax: 32, ammoniaMin: 0, ammoniaMax: 0.02, nitrateMin: 0, nitrateMax: 50, nitriteMin: 0, nitriteMax: 0.1, salinityMin: 0, salinityMax: 5, signalDbmMin: -80, signalDbmMax: -30 });
  const device = await act({ action: "device.save", pondId: pond.id, name: "Logger UI", kind: "water", staleAfterSeconds: 300, offlineAfterSeconds: 900 });
  const now = Date.now(), values = { signalDbm: -65, temperature: 28.52, ph: 7.43, ammonia: 0.002, nitrate: 15.12, nitrite: 0.01, do: 6.2, salinity: 1, voltage: 220, current: 0.5, power: 99, energy: 125.5, powerFactor: 0.9, frequently: 50 };
  const readings = Array.from({ length: 49 }, (_, i) => ({ timestamp: new Date(now - (48 - i) * 600000).toISOString(), values: { ...values, ph: 7.3 + 0.1 * Math.sin(i / 8), energy: 125 + i * 0.0165 } }));
  const ingest = await admin.request.post(base + "/api/telemetry", { headers: { Authorization: "Bearer " + device.apiKey }, data: { deviceId: device.id, readings } });
  check(ingest.ok(), "Measured fixture includes eight sensors and six electrical fields");
  const page = await admin.newPage(); page.on("pageerror", error => errors.push(error.message));
  const scope = async () => { const selector = page.getByTestId("partner-pond-select"); await selector.locator("select").first().selectOption(original.partners[0].id); await selector.locator("select").last().selectOption(pond.id); };
  await page.goto(base + "/dashboard"); await page.getByTestId("latest-dashboard").waitFor(); await scope();
  check(await page.getByTestId("sensor-card").count() === 8, "Eight measured sensor cards preserved");
  check(await page.getByTestId("dashboard-condition-summary").locator("meter").getAttribute("value") === "7", "Coverage represents seven current parameters with limits");
  check((await page.getByTestId("sensor-card").allTextContents()).some(text => text.includes("0,002")), "Ammonia precision preserved after redesign");
  const style = await page.locator(".ebii-dashboard").evaluate(el => ({ font: getComputedStyle(el).fontFamily, primary: getComputedStyle(el).getPropertyValue("--dashboard-primary").trim() }));
  check(style.font.includes("Instrument") && style.primary === "#5955d1", "Nexlink typography and primary color loaded");
  await page.screenshot({ path: output + "/desktop.png", fullPage: true });
  await page.getByRole("button", { name: "Ringkas navigasi", exact: true }).click();
  check(await page.locator(".dashboard-sidebar").getAttribute("data-collapsed") === "true", "Sidebar collapses to icon rail");
  check(await page.locator(".dashboard-sidebar").getByRole("link", { name: "Monitoring Sensor", exact: true }).isVisible(), "Collapsed navigation keeps individual pages accessible");
  await page.getByRole("button", { name: "Perluas navigasi", exact: true }).click();
  const live = page.getByTestId("realtime-toggle");
  await live.click(); check(await live.getAttribute("aria-pressed") === "false", "Realtime control switches to periodic HTTPS");
  await live.click(); check(await live.getAttribute("aria-pressed") === "true", "Realtime control can be re-enabled");
  await page.getByRole("button", { name: "Tampilan Sederhana", exact: true }).click();
  check(!await page.getByRole("heading", { name: "Tren Kualitas Air", exact: true }).count(), "Admin view switch keeps compact behavior");
  await page.getByRole("button", { name: "Tampilan Detail", exact: true }).click();
  await page.getByRole("heading", { name: "Tren Kualitas Air", exact: true }).waitFor();
  check(true, "Admin view switch restores detailed charts");
  const search = page.getByRole("searchbox", { name: "Cari menu", exact: true });
  await search.fill("peramalan");
  check(await page.locator(".dashboard-search-results").getByRole("link").count() === 1, "Search filters real dashboard menu items");
  await search.press("Enter"); await page.waitForURL("**/dashboard/ai-forecast");
  await search.fill("no-such-menu-123");
  check(await page.getByText("Menu tidak ditemukan.", { exact: true }).isVisible(), "Search has an empty state");
  await search.press("Escape"); check(!await page.locator(".dashboard-search-results").count(), "Search dismisses with Escape");
  await page.goto(base + "/dashboard"); await scope();
  const chart = page.getByTestId("interactive-chart").first(); await chart.waitFor();
  const before = Number(await chart.getAttribute("data-to")) - Number(await chart.getAttribute("data-from"));
  await chart.getByRole("button", { name: "Perbesar grafik", exact: true }).click();
  check(Number(await chart.getAttribute("data-to")) - Number(await chart.getAttribute("data-from")) < before, "Chart zoom changes visible time domain");
  await chart.getByRole("button", { name: "Label titik", exact: true }).click();
  await chart.getByRole("button", { name: "Layar penuh", exact: true }).click();
  await page.getByRole("dialog", { name: /^Layar penuh/ }).waitFor();
  check(true, "Chart fullscreen retains functional dialog");
  await page.keyboard.press("Escape"); check(!await page.getByRole("dialog").count(), "Escape closes chart fullscreen");
  const routes = ["", "sensors", "graphs", "energy", "settings", "water-quality-guide", "devices", "alerts", "aerators", "logbook", "costs", "maintenance", "ai-evaluation", "account", "ai-recommendation", "ai-prediction", "ai-forecast", "ai-baseline", "ponds", "users"];
  for (const width of [1600, 390]) {
    await page.setViewportSize({ width, height: 1000 });
    for (const theme of ["light", "dark"]) {
      await admin.addCookies([{ name: "ebii_theme", value: theme, url: base }]);
      for (const route of routes) {
      await page.goto(base + "/dashboard/" + route); await page.getByRole("heading", { level: 1 }).first().waitFor();
      await page.locator("main details").evaluateAll(nodes => nodes.forEach(node => { node.open = true; }));
      check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${route || "overview"} fits viewport ${width}/${theme}`);
      await auditStyles(page, `${route || "overview"}/${width}/${theme}`);
      }
      console.log(`Reviewed ${routes.length} administrator pages at ${width}px/${theme}`);
    }
  }
  await admin.addCookies([{ name: "ebii_theme", value: "light", url: base }]);
  await page.goto(base + "/dashboard"); await page.getByTestId("latest-dashboard").waitFor();
  for (const width of [320, 768, 1280, 1920]) { await page.setViewportSize({ width, height: 1000 }); check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `Dashboard reflows at ${width}`); }
  await page.setViewportSize({ width: 1600, height: 1100 });
  await page.getByRole("button", { name: "Mode gelap", exact: true }).click();
  check(await page.locator("html").getAttribute("data-theme") === "dark", "Dark mode works with template palette");
  await page.screenshot({ path: output + "/dark.png" });
  await page.getByRole("button", { name: "Bahasa", exact: true }).click();
  check(await page.getByRole("searchbox", { name: "Search menus", exact: true }).count() === 1, "Header labels follow selected language");
  await page.getByRole("button", { name: "Language", exact: true }).click();
  await page.getByRole("button", { name: "Mode terang", exact: true }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: output + "/admin-phone.png" });
  await page.locator(".dashboard-mobile-menu summary").click();
  const nav = page.locator(".dashboard-mobile-menu nav"), box = await nav.boundingBox();
  check(box.x >= 0 && box.x + box.width <= 390 && await nav.getByRole("link").count() === 20, "Mobile menu fits and exposes every authorized admin page");
  check(await nav.getByRole("button", { name: "Keluar", exact: true }).isVisible(), "Mobile menu keeps logout accessible");
  await nav.getByRole("button", { name: "Mode gelap", exact: true }).click();
  check(await page.locator("html").getAttribute("data-theme") === "dark", "Phone theme control works inside the menu");
  await nav.getByRole("button", { name: "Mode terang", exact: true }).click();
  await nav.getByRole("link", { name: "Perangkat & IoT", exact: true }).click();
  await page.getByRole("button", { name: "Daftarkan perangkat", exact: true }).click();
  const modal = page.getByRole("dialog"); await modal.waitFor();
  check(await modal.getByRole("textbox").count() > 0 && (await modal.boundingBox()).width < 390, "Form dialog fits phone and retains fields");
  await auditStyles(page, "Open device registration dialog");
  await modal.screenshot({ path: output + "/device-dialog.png" });
  await page.keyboard.press("Escape"); check(!await modal.count(), "Form dialog dismisses with Escape");

  const farmer = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await farmer.addCookies([{ name: "ebii_language", value: "id", url: base }]);
  await login(farmer, true);
  const phone = await farmer.newPage(); phone.on("pageerror", error => errors.push(error.message));
  await phone.goto(base + "/dashboard"); await phone.getByTestId("latest-dashboard").waitFor();
  check(await phone.getByTestId("petambak-layout").getAttribute("data-mode") === "simple", "Farmer defaults to phone layout");
  await auditStyles(phone, "Farmer simple overview");
  await phone.getByRole("button", { name: "Lainnya", exact: true }).click();
  check(!await phone.getByRole("dialog").getByRole("link", { name: "Manajemen User", exact: true }).count(), "Farmer menu excludes administrator tools");
  await phone.getByRole("dialog").getByRole("link", { name: "Panduan Kualitas Air", exact: true }).click(); await phone.getByTestId("water-quality-guide").waitFor();
  await phone.screenshot({ path: output + "/farmer-phone.png" });
  await phone.getByRole("button", { name: "Tampilan Detail", exact: true }).click();
  await phone.setViewportSize({ width: 1600, height: 1000 });
  check(await phone.getByTestId("petambak-layout").getAttribute("data-mode") === "detail" && await phone.locator(".dashboard-sidebar").isVisible(), "Farmer detail mode uses full website template");
  await phone.getByRole("button", { name: "Tampilan Sederhana", exact: true }).click();
  check((await phone.getByTestId("petambak-layout").boundingBox()).width <= 480, "Simple mode remains phone-sized on wide screens");
  const farmerRoutes = routes.filter(route => !["users", "ponds", "ai-baseline"].includes(route)).concat("guide");
  for (const [mode, width] of [["simple", 390], ["detail", 1600]]) {
    await phone.evaluate(mode => localStorage.setItem("ebii_dashboard_view_v2", mode), mode);
    await phone.setViewportSize({ width, height: 1000 });
    for (const route of farmerRoutes) {
      await phone.goto(base + "/dashboard/" + route); await phone.getByRole("heading", { level: 1 }).first().waitFor();
      await phone.waitForFunction(mode => document.querySelector('[data-testid="petambak-layout"]')?.dataset.mode === mode, mode);
      await phone.locator("main details").evaluateAll(nodes => nodes.forEach(node => { node.open = true; }));
      check(await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `Farmer ${mode}/${route || "overview"} fits ${width}`);
      await auditStyles(phone, `Farmer ${mode}/${route || "overview"}`);
    }
  }
  await phone.evaluate(() => localStorage.setItem("ebii_dashboard_view_v2", "simple"));
  await phone.setViewportSize({ width: 390, height: 844 });
  await phone.goto(base + "/dashboard/guide");
  await phone.getByRole("button", { name: "Mulai panduan interaktif", exact: true }).click();
  await phone.getByRole("dialog").waitFor();
  await auditStyles(phone, "Farmer walkthrough dialog");
  await phone.getByRole("button", { name: "Tutup panduan", exact: true }).click();
  await farmer.close();
  await page.route("**/api/operations", route => route.fulfill({ status: 503, json: { error: "Server QA tidak tersedia" } }));
  await page.goto(base + "/dashboard"); await page.getByRole("button", { name: "Coba lagi", exact: true }).waitFor();
  check(true, "Error state exposes retry action");
  await page.unroute("**/api/operations"); await page.getByRole("button", { name: "Coba lagi", exact: true }).click(); await page.getByTestId("latest-dashboard").waitFor();
  await page.setViewportSize({ width: 1600, height: 1100 });
  for (const [name, route] of [["Buka pusat alarm", "alerts"], ["Logbook Budidaya", "logbook"], ["Keamanan Akun", "account"]]) {
    await page.locator("header").getByRole("link", { name, exact: true }).click(); await page.waitForURL("**/dashboard/" + route);
    check(true, "Header link opens " + route);
  }
  await page.getByRole("button", { name: "Keluar", exact: true }).click(); await page.waitForURL(base + "/");
  check((await admin.request.get(base + "/api/auth")).status() === 401, "Logout destroys the authenticated session");
  check(errors.length === 0, "No browser runtime errors: " + errors.join("; "));
  await writeFile(output + "/results.json", JSON.stringify({ checks: results.length, results, errors }, null, 2));
  console.log(`PASS ${results.length} Nexlink dashboard browser assertions`);
} finally { await browser.close(); }
