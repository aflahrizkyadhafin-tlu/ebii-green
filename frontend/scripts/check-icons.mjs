import assert from "node:assert/strict";
import { readFile, mkdir } from "node:fs/promises";

const base = process.env.EBII_RELEASE_URL || "http://127.0.0.1:3110";
const destination = new URL(base);
assert(["localhost", "127.0.0.1", "[::1]"].includes(destination.hostname) ||
  (destination.protocol === "https:" && destination.hostname === "ebii.sivia.web.id"));
const { chromium } = await import(process.env.EBII_PLAYWRIGHT_MODULE || "playwright");
const browser = await chromium.launch({ channel: process.env.EBII_BROWSER_CHANNEL || "msedge", headless: true });
const context = await browser.newContext();
let checks = 0;
const check = (value, label) => { assert(value, label); checks++; };
const accounts = [
  ["admin", "081234560001", process.env.EBII_RELEASE_ADMIN_PASSWORD],
  ["petambak", "081234560002", process.env.EBII_RELEASE_FARMER_PASSWORD],
];
assert(accounts.every((account) => account[2]), "Supply both QA account passwords through environment variables.");

async function pageIcons(page, path) {
  check((await page.goto(base + path)).status() === 200, path + " loads");
  const vector = page.locator('link[rel="icon"][type="image/svg+xml"]');
  check(await vector.count() === 1, path + " has one EBII vector favicon");
  check(/^\/icon\.svg\?.+/.test(await vector.getAttribute("href")), "Vector favicon URL is cache-versioned");
  check(await page.locator('link[rel="icon"][href^="/favicon.ico?"]').count() === 1, "Cache-versioned legacy ICO fallback remains available");
  check(await page.locator('link[rel="apple-touch-icon"][sizes="180x180"]').count() === 1, "Apple touch icon is correctly declared");
  check(await page.locator('link[rel="manifest"]').getAttribute("href") === "/manifest.webmanifest", "App manifest remains linked");
  const response = await context.request.get(new URL(await vector.getAttribute("href"), base).href);
  check(response.ok(), "Declared SVG URL loads");
}

try {
  const page = await context.newPage();
  for (const [path, source, mime] of [
    ["/icon.svg", "../app/icon.svg", "image/svg+xml"],
    ["/favicon.ico", "../app/favicon.ico", "image/x-icon"],
    ["/apple-icon.png", "../app/apple-icon.png", "image/png"],
    ["/ebii-icon-192.png", "../public/ebii-icon-192.png", "image/png"],
    ["/ebii-icon-512.png", "../public/ebii-icon-512.png", "image/png"],
  ]) {
    const response = await context.request.get(base + path);
    check(response.ok(), path + " loads");
    check(response.headers()["content-type"].includes(mime), path + " MIME type");
    check((await response.body()).equals(await readFile(new URL(source, import.meta.url))), path + " matches the release asset, not a stale cached icon");
  }
  const manifest = await (await context.request.get(base + "/manifest.webmanifest")).json();
  check(manifest.background_color === "#ffffff", "App launch background matches default light mode");
  for (const size of [192, 512]) {
    check(manifest.icons.some((icon) => icon.src === `/ebii-icon-${size}.png` && icon.sizes === `${size}x${size}` && icon.type === "image/png"), "Installable icon size " + size);
  }
  for (const path of ["/", "/login", "/guest"]) await pageIcons(page, path);
  for (const [role, phoneNumber, password] of accounts) {
    check((await context.request.post(base + "/api/auth", { data: { phoneNumber, password } })).ok(), role + " can still log in");
    for (const path of ["/dashboard", "/dashboard/sensors", "/dashboard/devices"]) await pageIcons(page, path);
    check((await context.request.delete(base + "/api/auth")).ok(), role + " can log out without modifying operational data");
  }
  await page.setContent(`<style>body{margin:0;font:16px system-ui}.row{display:flex;gap:28px;align-items:center;padding:32px}.dark{background:#0f172a;color:white}figure{margin:0;text-align:center}figcaption{margin-top:12px}</style>${["light", "dark"].map((theme) => `<div class="row ${theme}"><b>${theme}</b>${[16, 32, 48, 64, 180].map((size) => `<figure><img alt="EBII ${size}" src="${base}/icon.svg" width="${size}" height="${size}"><figcaption>${size}px</figcaption></figure>`).join("")}</div>`).join("")}`);
  for (const image of await page.locator("img").all()) {
    await image.evaluate((element) => element.decode());
    check(await image.evaluate((element) => element.naturalWidth === 64), "Vector preview loads on light/dark backgrounds");
  }
  if (process.env.EBII_QA_DIR) {
    await mkdir(process.env.EBII_QA_DIR, { recursive: true });
    await page.screenshot({ path: process.env.EBII_QA_DIR + "/favicon-sizes.png", fullPage: true });
  }
  console.log(`PASS ${checks} favicon checks: exact release bytes, cache-versioned SVG, ICO fallback, Apple/app icons, and both role dashboards.`);
} finally {
  await context.close();
  await browser.close();
}
