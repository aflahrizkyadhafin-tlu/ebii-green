import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";

const base = process.env.EBII_TEST_URL || "http://127.0.0.1:8194";
assert(["localhost", "127.0.0.1", "[::1]"].includes(new URL(base).hostname), "Authentication checks require isolated local storage");
const output = process.env.EBII_QA_DIR || "/tmp/ebii-public-ui";
await mkdir(output, { recursive: true });
const { chromium } = await import(process.env.EBII_PLAYWRIGHT_MODULE || "playwright");
const browser = await chromium.launch({ headless: true, executablePath: process.env.EBII_CHROMIUM_PATH, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
const results = [], errors = [];
function check(value, message) { assert(value, message); results.push(message); }
function contrast(a, b) {
  function luminance(hex) { const full = hex.length === 4 ? "#" + [...hex.slice(1)].map(x => x + x).join("") : hex; const c = full.match(/[a-f\d]{2}/gi).map(x => parseInt(x, 16) / 255).map(x => x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); return c[0] * .2126 + c[1] * .7152 + c[2] * .0722; }
  const x = luminance(a), y = luminance(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05);
}
try {
  for (const theme of ["light", "dark"]) {
    const context = await browser.newContext();
    await context.addCookies([{ name: "ebii_theme", value: theme, url: base }, { name: "ebii_language", value: "id", url: base }]);
    const page = await context.newPage(); page.on("pageerror", error => errors.push(error.message));
    for (const route of ["/", "/login"]) {
      await page.goto(base + route); await page.locator(".ebii-public").waitFor(); await page.evaluate(() => document.fonts.ready);
      check(await page.getByRole("heading", { level: 1 }).count() === 1, `${route} ${theme} has one page heading`);
      const tokens = await page.locator(".ebii-public").evaluate(element => {
        const css = getComputedStyle(element), read = name => css.getPropertyValue("--public-" + name).trim();
        return Object.fromEntries(["ink", "muted", "bg", "surface", "section", "primary", "on-primary", "teal", "control", "danger", "danger-bg"].map(name => [name, read(name)]));
      });
      check(contrast(tokens.ink, tokens.bg) >= 4.5 && contrast(tokens.muted, tokens.section) >= 4.5 && contrast(tokens.muted, tokens.surface) >= 4.5, `${route} ${theme} body and secondary text contrast`);
      check(contrast(tokens.primary, tokens["on-primary"]) >= 4.5 && contrast(tokens.teal, tokens.bg) >= 4.5 && contrast(tokens.danger, tokens["danger-bg"]) >= 4.5, `${route} ${theme} action and feedback contrast`);
      check(contrast(tokens.control, tokens.bg) >= 3 && contrast(tokens.control, tokens.surface) >= 3, `${route} ${theme} visible control boundaries`);
      check(await page.locator(".ebii-public").evaluate(element => getComputedStyle(element).fontFamily.includes("Roboto") && document.fonts.check('16px "Roboto"') && document.fonts.check('600 24px "Poppins"')), `${route} uses loaded self-hosted Roboto and Poppins fonts`);
      for (const [width, height] of [[320, 740], [375, 812], [768, 1024], [844, 390], [1024, 768], [1440, 1000]]) {
        await page.setViewportSize({ width, height });
        check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${route} ${theme} no overflow at ${width}×${height}`);
        const targets = await page.locator(".public-header button, .public-header select, .public-mobile-nav summary, .public-button, .public-password-toggle").evaluateAll(nodes => nodes.filter(node => node.getClientRects().length).map(node => { const rect = node.getBoundingClientRect(); return rect.width >= 44 && rect.height >= 44; }));
        check(targets.every(Boolean), `${route} ${theme} touch controls fit ${width}px`);
        check((await page.locator(".public-header").boundingBox()).height <= 81, `${route} ${theme} header stays compact at ${width}px`);
        if ([375, 1440].includes(width)) await page.screenshot({ path: `${output}/${route === "/" ? "landing" : "login"}-${theme}-${width}.png`, fullPage: true });
      }
      check(await page.locator("img").evaluateAll(async nodes => {
        const active = nodes.filter(node => { const box = node.getBoundingClientRect(); return box.width > 0 && box.height > 0; });
        await Promise.all(active.map(node => node.complete ? null : new Promise(res => { node.addEventListener("load", res, { once: true }); node.addEventListener("error", res, { once: true }); setTimeout(res, 4000); })));
        return active.every(node => node.complete && node.naturalWidth > 0);
      }), `${route} ${theme} all images load`);
      if (route === "/") {
        for (const [label, count] of [["Kondisi air", 4], ["Senyawa nitrogen", 3], ["Konektivitas", 1], ["Semua parameter", 8]]) {
          await page.getByRole("button", { name: label, exact: true }).click();
          check(await page.getByTestId("landing-sensors").locator("article").count() === count, `${theme} parameter filter ${label}`);
          check(await page.getByRole("button", { name: label, exact: true }).getAttribute("aria-pressed") === "true", `${theme} exposes selected filter ${label}`);
        }
        check((await page.getByTestId("landing-sensors").innerText()).includes("0,002"), `${theme} example ammonia keeps three decimal places`);
        check(await page.getByTestId("landing-sensors").getByText("Data Demo", { exact: true }).count() === 8, `${theme} all example values are labeled`);
        const anchors = await page.locator('a[href^="#"]').evaluateAll(nodes => nodes.every(link => document.getElementById(link.getAttribute("href").slice(1))));
        check(anchors, `${theme} every section link has a destination`);
        await page.setViewportSize({ width: 375, height: 812 });
        const details = page.locator(".public-mobile-nav"); await details.locator("summary").focus(); await page.keyboard.press("Enter");
        check(await details.getAttribute("open") !== null, `${theme} mobile menu opens by keyboard`);
        await details.getByRole("link", { name: "Parameter", exact: true }).click();
        check(await details.getAttribute("open") === null, `${theme} mobile menu closes after navigation`);
        const section = await page.locator("#parameter").boundingBox(), header = await page.locator(".public-header").boundingBox();
        check(section.y >= header.height - 1, `${theme} anchor heading is not covered by sticky navigation`);
      }
    }
    await page.setViewportSize({ width: 375, height: 812 });
    check(await page.locator('[data-testid="preference-controls"] select').count() === 0, `${theme} uses direct language toggle button without dropdown`);
    await page.getByRole("button", { name: "Bahasa", exact: true }).click();
    await page.getByRole("heading", { name: "Sign in to your dashboard", exact: true }).waitFor();
    await page.reload();
    check(await page.locator("html").getAttribute("lang") === "en", `${theme} language persists on reload`);
    await page.getByRole("link", { name: "Back to home", exact: true }).click(); await page.waitForURL(base + "/");
    await page.getByRole("heading", { level: 1 }).filter({ hasText: "easier to monitor." }).waitFor();
    check(await page.locator("html").getAttribute("data-theme") === theme, `${theme} theme persists between public pages`);
    await page.getByRole("button", { name: "Nitrogen compounds", exact: true }).click();
    check((await page.getByTestId("landing-sensors").innerText()).includes("0.002"), `${theme} English examples use the selected number format`);
    await page.screenshot({ path: `${output}/landing-${theme}-en-375.png`, fullPage: true });
    for (const subroute of ["/solusi", "/teknologi", "/panduan", "/tentang", "/faq", "/kontak", "/guest"]) {
      for (const vp of [{ width: 320, height: 740 }, { width: 1440, height: 1000 }]) {
        await page.setViewportSize(vp);
        const res = await page.goto(base + subroute);
        check(res.status() === 200, `${subroute} ${theme} returns 200 at ${vp.width}px`);
        await page.locator(".ebii-public").waitFor();
        check(await page.getByRole("heading", { level: 1 }).count() === 1, `${subroute} ${theme} has one H1`);
        check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${subroute} ${theme} no overflow at ${vp.width}px`);
        check(await page.locator("img").evaluateAll(async nodes => {
          const active = nodes.filter(node => { const box = node.getBoundingClientRect(); return box.width > 0 && box.height > 0; });
          await Promise.all(active.map(node => node.complete ? null : new Promise(res => { node.addEventListener("load", res, { once: true }); node.addEventListener("error", res, { once: true }); setTimeout(res, 4000); })));
          return active.every(node => node.complete && node.naturalWidth > 0);
        }), `${subroute} ${theme} all images load`);
        if (theme === "light" && vp.width === 1440 && ["/solusi", "/teknologi", "/panduan", "/guest"].includes(subroute)) {
          await page.screenshot({ path: `${output}/sub-${subroute.slice(1)}-light-1440.png`, fullPage: true });
        }
      }
    }
    await context.close();
  }
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  const page = await context.newPage(); page.on("pageerror", error => errors.push(error.message));
  await page.goto(base + "/");
  check(await page.locator("html").getAttribute("lang") === "en", "Default visitor language is English");
  check(await page.locator('[data-testid="preference-controls"] select').count() === 0, "Language toggle has no dropdown menu");
  check((await page.locator("footer").innerText()).includes("PT Sivia Teknologi Indonesia"), "Footer attributes EBII Green System to PT Sivia Teknologi Indonesia");
  check(await page.locator(".public-hero-copy").evaluate(element => getComputedStyle(element).animationName === "none" && getComputedStyle(element).opacity === "1"), "Reduced motion leaves the hero visible and static");
  await page.getByRole("button", { name: "Dark mode", exact: true }).click();
  check(await page.locator("html").getAttribute("data-theme") === "dark", "Theme button changes the public palette");
  await page.getByRole("button", { name: "Light mode", exact: true }).click();
  await page.getByRole("button", { name: "Language", exact: true }).click();
  check(await page.locator("html").getAttribute("lang") === "id", "Single click switches default English to Indonesian");
  await page.goto(base + "/login");
  check(await page.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight + 1), "Login fits single viewport without vertical scroll");
  const phone = page.getByLabel("Nomor HP", { exact: true }), password = page.getByLabel("Password", { exact: true }), submit = page.locator('form button[type="submit"]');
  await submit.click(); check(await phone.evaluate(element => !element.validity.valid), "Empty login uses required field validation");
  await phone.fill("081234560001"); await password.fill("Admin123!");
  await page.getByRole("button", { name: "Tampilkan password", exact: true }).click();
  check(await password.getAttribute("type") === "text" && await password.inputValue() === "Admin123!", "Show password keeps the entered value");
  await page.getByRole("button", { name: "Sembunyikan password", exact: true }).click();
  check(await password.getAttribute("type") === "password", "Password can be hidden again");
  let releaseRequest;
  const pending = new Promise(resolve => { releaseRequest = resolve; });
  await page.route("**/api/auth", async route => { await pending; await route.abort(); });
  try {
    const started = page.waitForRequest("**/api/auth");
    await submit.click(); await started;
    check(await submit.isDisabled() && await page.locator("form").getAttribute("aria-busy") === "true", "Pending login prevents duplicate submissions");
  } finally { releaseRequest(); }
  await page.locator("form").getByRole("alert").waitFor();
  check((await page.locator("form").getByRole("alert").innerText()).includes("Tidak dapat terhubung") && !await submit.isDisabled(), "Connection failure is explained and allows retry");
  check(await phone.inputValue() === "081234560001" && await password.inputValue() === "Admin123!", "Failed login retains entered credentials");
  await page.unroute("**/api/auth");
  await password.fill("IncorrectPassword!"); await submit.click(); await page.locator("form").getByRole("alert").waitFor();
  check(page.url().endsWith("/login") && !await submit.isDisabled(), "Invalid credentials stay on login with feedback");
  for (const [number, secret, role] of [["081234560001", "Admin123!", "admin"], ["081234560002", "Budi123!", "petambak"]]) {
    await phone.fill(number); await password.fill(secret); await submit.click(); await page.waitForURL("**/dashboard");
    const account = await (await context.request.get(base + "/api/auth")).json();
    check(account.user.role === role, `${role} signs in with the existing server authentication`);
    check(await page.evaluate(expected => JSON.parse(localStorage.getItem("ebii_user")).role === expected, role), `${role} authenticated browser session is preserved`);
    check(await page.locator(".ebii-public").count() === 0, `${role} dashboard does not inherit the public page wrapper`);
    await context.request.delete(base + "/api/auth", { headers: { Origin: base } });
    await page.goto(base + "/login");
  }
  await page.getByRole("link", { name: "Lihat sebagai tamu", exact: true }).click(); await page.waitForURL("**/guest");
  check(true, "Guest access remains available from login");
  await context.close();
  check(errors.length === 0, "No public-page browser runtime errors: " + errors.join("; "));
  await writeFile(output + "/results.json", JSON.stringify({ checks: results.length, results, errors }, null, 2));
  console.log(`PASS ${results.length} public page assertions`);
} finally { await browser.close(); }
