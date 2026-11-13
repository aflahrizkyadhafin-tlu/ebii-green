import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
const base = process.env.EBII_TEST_URL || "http://127.0.0.1:3115";
assert(["127.0.0.1", "localhost", "[::1]"].includes(new URL(base).hostname), "UI writes require isolated loopback QA.");
const { chromium } = await import(process.env.EBII_PLAYWRIGHT_MODULE || "playwright");
const browser = await chromium.launch({ channel: process.env.EBII_BROWSER_CHANNEL || "chrome", headless: true });
const directory = process.env.EBII_QA_DIR || "/tmp/ebii-partners-ui";
await mkdir(directory, { recursive: true });
let checks = 0;
const check = (value, label) => { assert(value, label); checks++; };
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
await context.addCookies([{ name: "ebii_language", value: "id", url: base }]);
const errors = [];
try {
  await context.request.post(base + "/api/auth", { data: { phoneNumber: "081234560001", password: "Admin123!" } });
  const page = await context.newPage();
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(base + "/dashboard/ponds");
  await page.getByRole("heading", { name: "Manajemen Mitra & Kolam/Tambak", exact: true }).waitFor();
  await page.getByRole("button", { name: "Tambah mitra", exact: true }).click();
  const partnerForm = page.getByRole("dialog", { name: "Tambah mitra", exact: true });
  const name = "UI Company " + Date.now();
  await partnerForm.locator('[name="name"]').fill(name);
  await partnerForm.locator('[name="kind"]').selectOption("company");
  await partnerForm.locator('[name="address"]').fill("Isolated browser QA");
  await partnerForm.getByRole("button", { name: "Simpan", exact: true }).click();
  await partnerForm.waitFor({ state: "hidden" });
  const snapshot = await (await context.request.get(base + "/api/operations")).json();
  const partner = snapshot.partners.find((entry) => entry.name === name);
  check(partner?.kind === "company", "Admin creates a company partner through the actual form");
  const pondForm = page.getByRole("dialog", { name: "Tambah kolam/tambak", exact: true });
  for (const [name, kind] of [["Kolam UI 1", "kolam"], ["Tambak UI 2", "tambak"]]) {
    await page.getByRole("button", { name: "Tambah kolam/tambak", exact: true }).click();
    await pondForm.locator('[name="partnerId"]').selectOption(partner.id);
    await pondForm.locator('[name="name"]').fill(name);
    await pondForm.locator('[name="kind"]').selectOption(kind);
    await pondForm.locator('[name="location"]').fill("Isolated browser QA");
    await pondForm.locator('[name="userId"]').selectOption("user-002");
    await pondForm.getByRole("button", { name: "Simpan", exact: true }).click();
    await page.waitForFunction(async ({ base, id, name }) => {
      const data = await (await fetch(base + "/api/operations")).json();
      return data.ponds.some((p) => p.partnerId === id && p.name === name);
    }, { base, id: partner.id, name });
    check(true, "Admin creates " + kind + " while leaving unconfirmed area blank");
  }
  await page.screenshot({ path: directory + "/partners-desktop.png", fullPage: true, animations: "disabled" });
  await page.goto(base + "/dashboard");
  const scope = page.getByTestId("partner-pond-select");
  await scope.getByRole("combobox", { name: "Mitra", exact: true }).selectOption(partner.id);
  const units = scope.getByRole("combobox", { name: "Kolam/Tambak", exact: true });
  check((await units.locator("option").allTextContents()).join("|") === "Kolam UI 1|Tambak UI 2", "Partner picker only lists its own units");
  await units.selectOption({ label: "Tambak UI 2" });
  check(await units.inputValue() !== "pond-001", "A second unit is independently selectable");
  for (const width of [320, 390, 768]) {
    await page.setViewportSize({ width, height: 844 });
    await page.screenshot({ path: `${directory}/scope-${width}.png`, animations: "disabled" });
    check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "Hierarchy selector fits viewport " + width);
  }
  await page.goto(base + "/dashboard/ponds");
  await page.getByRole("heading", { name: "Daftar mitra", exact: true }).waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: directory + "/partners-mobile.png", fullPage: true, animations: "disabled" });
  check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "Partner and pond forms fit mobile viewport");
  await page.getByRole("button", { name: "Bahasa", exact: true }).click();
  await page.getByRole("heading", { name: "Partner & Pond Management", exact: true }).waitFor();
  check(await page.getByRole("button", { name: "Add partner", exact: true }).isVisible(), "Partner controls support English");
  await page.getByRole("button", { name: "Dark mode", exact: true }).click();
  await page.screenshot({ path: directory + "/partners-mobile-dark-en.png", fullPage: true, animations: "disabled" });
  check(errors.length === 0, "No browser runtime errors: " + errors.join("; "));
  console.log(`PASS ${checks} partner hierarchy UI checks: real forms, multiple unit types, scoped selectors, responsive layouts and translation/theme.`);
} finally { await context.request.delete(base + "/api/auth"); await browser.close(); }
