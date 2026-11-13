import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";

const base = process.env.EBII_TEST_URL || "http://127.0.0.1:8194";
assert(["127.0.0.1", "localhost", "[::1]"].includes(new URL(base).hostname), "Sidebar checks require isolated loopback QA");
const output = process.env.EBII_QA_DIR || "/tmp/ebii-sidebar-ui";
await mkdir(output, { recursive: true });
const { chromium } = await import(process.env.EBII_PLAYWRIGHT_MODULE || "playwright");
const browser = await chromium.launch({ headless: true, executablePath: process.env.EBII_CHROMIUM_PATH, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
const results = [], errors = [];
function check(value, label) { assert(value, label); results.push(label); }
try {
  for (const [role, phoneNumber, password, count] of [["admin", "081234560001", "Admin123!", 20], ["petambak", "081234560002", "Budi123!", 18]]) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    await context.addCookies([{ name: "ebii_language", value: "id", url: base }]);
    await context.addInitScript(() => localStorage.setItem("ebii_dashboard_view_v2", "detail"));
    const auth = await context.request.post(base + "/api/auth", { headers: { Origin: base }, data: { phoneNumber, password } });
    check(auth.ok(), role + " authenticates");
    const page = await context.newPage(); page.on("pageerror", error => errors.push(error.message));
    await page.goto(base + "/dashboard");
    const sidebar = page.locator(".dashboard-sidebar"); await sidebar.waitFor();
    if (role === "petambak") await page.waitForFunction(() => document.querySelector('[data-testid="petambak-layout"]')?.dataset.mode === "detail");
    const expanded = await sidebar.locator(".dashboard-navigation a").evaluateAll(links => links.map(link => link.getAttribute("href")));
    await page.locator(".dashboard-collapse").click();
    const menu = sidebar.locator(".dashboard-mini-nav"); await menu.waitFor();
    check(await sidebar.locator("nav").count() === 1, role + " has one collapsed menu, without duplicate quick-access groups");
    const links = await menu.locator("a").evaluateAll(nodes => nodes.map(link => ({ href: link.getAttribute("href"), label: link.getAttribute("aria-label"), title: link.title })));
    check(links.length === count && new Set(links.map(link => link.href)).size === count, role + " has every menu exactly once");
    check(JSON.stringify(links.map(link => link.href)) === JSON.stringify(expanded), role + " keeps the expanded menu order");
    check(links.every(link => link.label && link.label === link.title), role + " keeps accessible names and hover labels");
    check(await sidebar.locator('a[href="/dashboard/account"]').count() === 1, role + " has no duplicate account icon");
    if (role === "petambak") check(!await sidebar.locator('a[href="/dashboard/users"]').count(), "Farmer compact menu excludes administrator tools");
    for (const [width, height] of [[1200, 500], [1280, 720], [1440, 900], [1920, 1080]]) {
      await page.setViewportSize({ width, height });
      await menu.evaluate(node => { node.scrollTop = 0; });
      const geometry = await sidebar.evaluate(element => {
        const nav = element.querySelector(".dashboard-mini-nav"), bounds = element.getBoundingClientRect(), n = nav.getBoundingClientRect();
        const brand = element.querySelector(".dashboard-rail-brand img").getBoundingClientRect();
        return { width: bounds.width, height: bounds.height, navTop: n.top, navBottom: n.bottom, brandCenter: brand.x + brand.width / 2,
          rows: [...nav.querySelectorAll("a")].map(link => { const box = link.getBoundingClientRect(), svg = link.querySelector("svg").getBoundingClientRect(); return { x: box.x, y: box.y, w: box.width, h: box.height, cx: svg.x + svg.width / 2, cy: svg.y + svg.height / 2, sw: svg.width, sh: svg.height }; }) };
      });
      check(geometry.width === 80 && geometry.height <= height, `${role} compact sidebar fits ${width}×${height}`);
      check(geometry.rows.every(row => row.w >= 44 && row.h >= 44 && row.sw === 20 && row.sh === 20), `${role} uses consistent icon and target sizes at ${height}px`);
      check(geometry.rows.every(row => Math.abs(row.cx - geometry.brandCenter) <= 1 && Math.abs(row.cy - (row.y + row.h / 2)) <= 1), `${role} icons align with the logo and their targets at ${height}px`);
      check(geometry.rows.every((row, index) => index === 0 || row.y >= geometry.rows[index - 1].y + geometry.rows[index - 1].h), `${role} rows do not overlap at ${height}px`);
      await menu.locator("a").first().focus();
      await menu.locator("a").last().focus();
      const last = await menu.locator("a").last().boundingBox(), viewport = await menu.boundingBox();
      check(last.y >= viewport.y && last.y + last.height <= viewport.y + viewport.height + 1, `${role} keyboard focus reveals the final menu at ${height}px`);
      check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${role} page has no horizontal overflow at ${width}px`);
    }
    await page.setViewportSize({ width: 1440, height: 900 }); await menu.evaluate(node => { node.scrollTop = 0; });
    await page.screenshot({ path: `${output}/${role}-compact.png` });
    await menu.getByRole("link", { name: "Monitoring Sensor", exact: true }).click();
    await page.waitForURL("**/dashboard/sensors");
    check(await sidebar.getAttribute("data-collapsed") === "true", role + " stays collapsed after navigation");
    check(await menu.locator('a[aria-current="page"]').getAttribute("href") === "/dashboard/sensors", role + " highlights only the active destination");
    await page.getByRole("button", { name: "Mode gelap", exact: true }).click();
    await page.screenshot({ path: `${output}/${role}-compact-dark.png` });
    check(await menu.locator('a[aria-current="page"]').isVisible(), role + " retains the active icon in dark mode");
    await page.getByRole("button", { name: "Bahasa", exact: true }).click();
    check(await menu.getByRole("link", { name: "Sensor Monitoring", exact: true }).getAttribute("title") === "Sensor Monitoring", role + " hover labels follow the selected language");
    await page.locator(".dashboard-collapse").click();
    check((await sidebar.boundingBox()).width === 320 && await sidebar.locator(".dashboard-navigation").isVisible(), role + " expands back to the full sidebar");
    await page.setViewportSize({ width: 390, height: 844 });
    check(!await sidebar.isVisible() && await page.locator(".dashboard-mobile-menu summary").isVisible(), role + " keeps mobile navigation available");
    await context.close();
  }
  check(!errors.length, "No browser runtime errors: " + errors.join("; "));
  await writeFile(output + "/results.json", JSON.stringify({ checks: results.length, results, errors }, null, 2));
  console.log(`PASS ${results.length} compact sidebar assertions`);
} finally { await browser.close(); }
