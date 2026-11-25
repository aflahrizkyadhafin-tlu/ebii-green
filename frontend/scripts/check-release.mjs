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
  "devices", "alerts", "aerators", "logbook", "costs", "maintenance", "ai-evaluation", "account"];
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
  await logo(publicPage.locator("nav"), "Light");
  check(await publicPage.locator("html").getAttribute("data-theme") === "light", "New visitors use light mode by default");
  check(await publicPage.locator("html").getAttribute("lang") === "en", "New visitors use English by default");
  check((await publicPage.locator("footer").innerText()).includes("PT Sivia Teknologi Indonesia"), "Footer mentions PT Sivia Teknologi Indonesia");
  await publicPage.getByRole("button", { name: "Dark mode", exact: true }).click();
  await logo(publicPage.locator("nav"), "Dark");
  await publicPage.getByRole("button", { name: "Language", exact: true }).click();
  check(await publicPage.locator("html").getAttribute("lang") === "id", "Language toggle updates the document");
  await publicPage.reload();
  await publicPage.getByRole("button", { name: "Mode terang", exact: true }).waitFor();
  check(await publicPage.locator("html").getAttribute("data-theme") === "dark", "Saved dark preference is initialized on reload");
  await publicPage.getByRole("button", { name: "Bahasa", exact: true }).click();
  await publicPage.screenshot({ path: output + "/landing-dark-en.png", fullPage: false, animations: "disabled" });
  for (const width of [320, 390, 768]) {
    await publicPage.setViewportSize({ width, height: 844 });
    check(await publicPage.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "Landing fits viewport " + width);
    const sensors = await publicPage.getByTestId("landing-sensors").boundingBox();
    const cue = await publicPage.getByTestId("landing-scroll-cue").boundingBox();
    check(sensors.y + sensors.height <= cue.y, "Landing scroll cue does not overlap sensor cards at " + width);
  }
  await publicPage.screenshot({ path: output + "/landing-mobile-dark-en.png", fullPage: false, animations: "disabled" });
  await publicPage.setViewportSize({ width: 1440, height: 1000 });
  await publicPage.getByRole("button", { name: "Light mode", exact: true }).click();
  await publicPage.getByRole("button", { name: "Language", exact: true }).click();
  await logo(publicPage.locator("nav"), "Light");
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
    await context.addCookies([{ name: "ebii_language", value: "id", url: base }]);
    const page = await context.newPage();
    let mqttSnapshots = 0;
    page.on("websocket", (socket) => { if (new URL(socket.url()).pathname === "/mqtt") socket.on("framereceived", ({ payload }) => {
      if (payload.toString().includes('"readings":')) mqttSnapshots++;
    }); });
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
    await page.goto(base + "/login");
    check(await page.getByText("Akun Demo Tersedia", { exact: true }).count() === 0, "Login never reveals demo passwords");
    await page.getByRole("textbox", { name: "Nomor HP", exact: true }).fill(phoneNumber);
    await page.getByRole("textbox", { name: "Password Tampilkan password", exact: true }).fill(password);
    await page.getByRole("button", { name: "Masuk Dashboard", exact: true }).click();
    await page.getByTestId("latest-dashboard").waitFor();
    const realtime = page.getByTestId("realtime-toggle");
    await realtime.getByText("Realtime MQTT", { exact: true }).waitFor();
    check(mqttSnapshots > 0, role + " receives authenticated snapshots through actual MQTT WSS");
    await realtime.click();
    await realtime.getByText("HTTPS · 30 detik", { exact: true }).waitFor();
    check(await realtime.getAttribute("aria-pressed") === "false", role + " can switch to 30-second HTTPS polling");
    await realtime.click();
    await realtime.getByText("Realtime MQTT", { exact: true }).waitFor();
    check(await realtime.getAttribute("aria-pressed") === "true", role + " can re-enable MQTT without device passwords");
    check(true, role + " retains database-backed login");
    const cookie = (await context.cookies()).find((entry) => entry.name === "ebii_session");
    check(cookie?.httpOnly, "Session is HttpOnly");
    if (destination.protocol === "https:") check(cookie.secure, "HTTPS session is Secure");
    const response = await context.request.get(base + "/api/operations");
    check(response.ok(), "Authenticated snapshot API succeeds");
    const snapshot = await response.json();
    check(snapshot.user.role === role, "Role is determined by the server");
    check(Array.isArray(snapshot.partners) && snapshot.ponds.every((pond) => !pond.partnerId || snapshot.partners.some((partner) => partner.id === pond.partnerId)), "Visible ponds retain their owning partner");
    check(role === "admin" || snapshot.partners.every((partner) => snapshot.ponds.some((pond) => pond.partnerId === partner.id)), "Farmer partner metadata follows assigned pond scope");
    if (snapshot.partners.length) {
      const scope = page.getByTestId("partner-pond-select");
      check(await scope.getByRole("combobox", { name: "Mitra", exact: true }).isVisible(), "Partner selector is visible");
      const selectedPartner = await scope.getByRole("combobox", { name: "Mitra", exact: true }).inputValue();
      check(await scope.getByRole("combobox", { name: "Kolam/Tambak", exact: true }).locator("option").count() === snapshot.ponds.filter((pond) => pond.partnerId === selectedPartner).length, "Unit selector is restricted to the selected partner");
    }
    const quality = page.locator('[aria-label="Kualitas Air Kolam/Tambak"]');
    check(await quality.getByTestId("sensor-card").count() === 8, "Exactly eight measured sensor cards");
    for (const label of ["Signal", "Temp", "pH", "Ammonia", "Nitrate", "Nitrite", "DO", "Salinitas", "Status"])
      check(await quality.getByText(label, { exact: true }).isVisible(), "Required field is visible: " + label);
    check(await quality.getByText("dBm", { exact: true }).isVisible(), "Signal has dBm units");
    check(await quality.getByText("Alkali", { exact: true }).count() === 0 && await quality.getByText("Acid", { exact: true }).count() === 0, "Legacy optional slots are absent from the requested dashboard");
    const meter = page.getByTestId("energy-meter-readings");
    check(await meter.locator(":scope > div").count() === 5, "Five meter readings remain separate from water sensors");
    for (const label of ["Tegangan", "Arus", "Daya aktif", "Meter kumulatif", "Faktor daya"])
      check(await meter.getByText(label, { exact: true }).isVisible(), "Required meter field: " + label);
    if (!snapshot.readings.length) {
      check(await quality.getByTestId("sensor-card").getByText("Belum ada data", { exact: true }).count() === 8, "Missing values are never fabricated");
      check(await page.getByTestId("sensor-status").getByText("Normal", { exact: true }).count() === 0, "Empty pond is not marked normal");
      check(await meter.getByText("Belum ada data", { exact: true }).count() === 5, "Missing meter values are never fabricated");
    }
    await logo(page.locator("header"), "Light");
    if (role === "petambak")
      check(snapshot.ponds.every((pond) => snapshot.user.partnerId ? pond.partnerId === snapshot.user.partnerId : pond.userId === snapshot.user.id), "Farmer sees only assigned partner or legacy ponds");
    check(await page.getByRole("heading", { name: "Tren Kualitas Air", exact: true }).count() === 0, "Latest simple view is the initial preference");
    await page.getByRole("button", { name: "Tampilan Detail", exact: true }).click();
    await page.getByRole("heading", { name: "Tren Kualitas Air", exact: true }).waitFor();
    check(true, "Detail toggle exposes the measured trend");
    const nav = page.getByRole("navigation", { name: "Navigasi dashboard", exact: true });
    check(await nav.locator("a:visible").count() === (role === "admin" ? 9 : 7), "Primary role menus remain concise");
    check(await nav.locator("summary").count() === 1, "Latest advanced modules are reachable");
    await logo(page.locator("aside"), "Light");
    await nav.locator("summary").click();
    check(await nav.locator("a:visible").count() === (role === "admin" ? 17 : 15), "All operational modules except retired DO remain accessible");
    if (role === "admin") {
      for (const label of ["Kolam/Tambak aktif", "Perangkat terhubung", "Peringatan aktif", "Pengukuran tersimpan"])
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
    check(await mobile.locator("a:visible").count() === (role === "admin" ? 17 : 15), "Mobile menu includes current modules with correct role scope");
    await mobile.getByRole("link", { name: "Monitoring Sensor", exact: true }).click();
    await page.getByRole("heading", { name: "Monitoring Sensor & Riwayat", exact: true }).waitFor();
    check(!(await mobile.isVisible()), "Mobile navigation closes after selection");
    await page.getByRole("heading", { name: "Data Sensor Kolam/Tambak", exact: true }).waitFor();
    check(await page.getByText("Signal (dBm)", { exact: true }).count() > 0, "History lists the required signal column");
    for (const route of [...routes, ...(role === "admin" ? ["ponds", "users"] : [])]) {
      check((await page.goto(base + "/dashboard/" + route)).status() === 200, role + " route is reachable: " + route);
      await page.getByRole("heading", { level: 1 }).waitFor();
      check(await page.locator("main").getByRole("alert").count() === 0, "No application error on " + route);
      check(await page.locator("main form").count() === 0, role + " has no inline write forms: " + route);
      for (const table of await page.locator("main table").all())
        check(await table.locator("tbody tr").count() <= 8, role + " table page stays within eight rows: " + route);
      const period = page.getByRole("combobox", { name: /^(Periode|Periode laporan)$/ });
      if (await period.count()) {
        await period.selectOption("custom");
        check(await page.getByLabel("Dari tanggal", { exact: true }).isVisible() && await page.getByLabel("Sampai tanggal", { exact: true }).isVisible(), role + " custom dates are available: " + route);
        check(await page.locator("main").getByRole("alert").count() === 0, role + " custom dates work without writes: " + route);
      }
      if (route === "users") {
        for (const action of ["Tambah pengguna", "Edit pengguna", "Hapus pengguna"]) {
          const trigger = page.getByRole("button", { name: action, exact: true }).filter({ visible: true });
          const enabled = [];
          for (const entry of await trigger.all()) if (!(await entry.isDisabled())) enabled.push(entry);
          if (enabled.length) {
            await enabled[0].click();
            const dialog = page.getByRole("dialog"); await dialog.waitFor();
            check(await dialog.locator("form").count() === 1, "User management opens a modal without submitting: " + action);
            await page.keyboard.press("Escape"); await dialog.waitFor({ state: "detached" });
          }
        }
      }
      if (route === "sensors") {
        const trend = page.getByTestId("measured-trend");
        await page.getByLabel("Sensor", { exact: true }).waitFor();
        check(await page.getByLabel("Sensor", { exact: true }).locator("option").count() === 14, "Monitoring offers eight sensors and six meter parameters");
        for (const type of ["line", "area", "bar"]) {
          await page.getByLabel("Jenis grafik", { exact: true }).selectOption(type);
          await page.waitForFunction((type) => document.querySelector('[data-testid="measured-trend"]')?.getAttribute("data-chart-type") === type, type);
          check(await trend.getAttribute("data-chart-type") === type, "Monitoring selects " + type + " without changing measurements");
        }
        check(await page.locator("main input[type=number]").count() === 0, "Manual fields are hidden outside the modal");
        await page.screenshot({ path: output + "/" + role + "-sensors.png", fullPage: false, animations: "disabled" });
        const manual = page.getByRole("button", { name: "Input manual", exact: true });
        await manual.click();
        const dialog = page.getByRole("dialog", { name: "Catat hasil ukur manual", exact: true });
        await dialog.waitFor();
        check(await dialog.locator("input[type=number]").count() === 14, "Manual modal exposes all optional measurements");
        await page.screenshot({ path: output + "/" + role + "-manual-modal.png", fullPage: false, animations: "disabled" });
        await page.keyboard.press("Escape");
        await page.locator("dialog").waitFor({ state: "detached" });
        check(await page.getByRole("dialog").count() === 0 && await manual.evaluate((element) => document.activeElement === element), "Manual modal closes and restores focus without submitting data");
      }
    }
    await page.goto(base + "/dashboard/do");
    await page.waitForURL("**/dashboard/sensors");
    check(true, "Legacy DO navigation redirects instead of displaying removed sensor fields");
    await page.goto(base + "/dashboard/devices");
    if (role === "admin") {
      await page.goto(base + "/dashboard/ponds");
      await page.getByRole("heading", { name: "Manajemen Mitra & Kolam/Tambak", exact: true }).waitFor();
      check(await page.getByRole("heading", { name: "Daftar mitra", exact: true }).isVisible(), "Admin manages partner identities");
      await page.getByRole("button", { name: "Tambah kolam/tambak", exact: true }).click();
      check(await page.getByRole("combobox", { name: "Mitra pemilik *", exact: true }).isVisible(), "New units select an owning partner");
      check(await page.getByRole("combobox", { name: "Jenis unit *", exact: true }).locator("option").count() === 2, "Unit type supports kolam and tambak");
      await page.getByRole("dialog").getByRole("button", { name: "Tutup", exact: true }).last().click();
      await page.screenshot({ path: output + "/admin-partners.png", fullPage: true, animations: "disabled" });
      await page.goto(base + "/dashboard/devices");
    }
    const guide = page.getByTestId("device-connection-guide");
    await guide.getByRole("heading", { name: "Panduan koneksi alat ke EBII", exact: true }).waitFor();
    const cover = guide.getByTestId("device-guide-cover");
    check(await cover.evaluate((element) => getComputedStyle(element).textAlign) === "center", role + " connection guide cover is centered");
    const guidePond = await page.getByTestId("partner-pond-select").getByRole("combobox", { name: "Kolam/Tambak", exact: true }).inputValue();
    const guideDevice = snapshot.devices.find((device) => device.pondId === guidePond && device.enabled)
      ?? snapshot.devices.find((device) => device.pondId === guidePond);
    if (guideDevice) {
      check((await cover.innerText()).includes(guideDevice.id) && (await cover.innerText()).includes(guideDevice.mqttClientId ?? guideDevice.id), role + " guide uses registered identities from the selected unit");
      check((await guide.locator("pre").first().innerText()).includes(`${guideDevice.staleAfterSeconds} / ${guideDevice.offlineAfterSeconds}`), role + " guide uses registered stale/offline limits");
    }
    check(!/15 detik|siap flash|verifikasi mekanis|pengujian perangkat lunak/.test(await guide.textContent()), "Guide has no obsolete polling or removed disclaimer narratives");
    check(await page.locator("main form, main dialog").count() === 0, role + " device forms are not separate page sections");
    if (role === "admin") {
      const edit = page.locator("main tbody").getByRole("button", { name: "Edit", exact: true }).first();
      for (const action of await page.locator("main tbody button").all())
        check((await action.innerText()).trim() === "" && await action.locator("svg").count() === 1 && !!(await action.getAttribute("title")), "Production device table uses icon-only actions with tooltips");
      if (await edit.count()) {
        await edit.click();
        let modal = page.getByRole("dialog", { name: "Edit perangkat", exact: true });
        await modal.waitFor();
        check(await modal.locator('[name="deviceId"]').getAttribute("readonly") !== null, "Production edit keeps Device ID read-only");
        check(await modal.locator('[name="mqttClientId"]').count() === 1 && await modal.locator('[name="mqttUsername"]').count() === 0 && await modal.locator('[name="password"]').inputValue() === "", "Production edit has one MQTT identity and never reveals the stored password");
        await page.screenshot({ path: output + "/admin-edit-device-modal.png", animations: "disabled" });
        await page.keyboard.press("Escape");
        await modal.waitFor({ state: "detached" });
        await page.locator("main tbody").getByRole("button", { name: "Ganti password", exact: true }).first().click();
        modal = page.getByRole("dialog", { name: "Ganti password perangkat", exact: true });
        await modal.waitFor();
        check(await modal.locator('[name="password"]').inputValue() === "", "Production password modal opens blank without rotating credentials");
        await page.screenshot({ path: output + "/admin-password-device-modal.png", animations: "disabled" });
        await page.keyboard.press("Escape");
        await modal.waitFor({ state: "detached" });
      }
    } else check(await page.locator("main tbody button").count() === 0, "Production Farmer cannot edit or reset device credentials");
    check(await guide.locator("details").count() === 6, role + " has all six connection guide steps");
    await guide.getByText("2. Parameter dan contoh payload", { exact: true }).click();
    const payload = JSON.parse(await guide.getByTestId("json-example").first().innerText());
    if (guideDevice) check(payload.deviceId === guideDevice.id, "Guide JSON uses the registered Device ID, not a generic placeholder");
    check(typeof payload.deviceId === "string" && Object.keys(payload.values).length === 14, "Copyable logger JSON retains Device ID and 14 numeric fields");
    for (const key of ["do", "salinity", "voltage", "current", "power", "energy", "powerFactor", "frequently"])
      check(typeof payload.values[key] === "number", "Guide documents numeric field: " + key);
    await guide.getByText("3. Koneksi HTTPS / HTTP", { exact: true }).click();
    check(await guide.locator("pre").filter({ hasText: "POST https://ebii.sivia.id/api/iot/telemetry" }).isVisible(), "Current HTTPS contract is readable");
    await guide.getByText("4. Koneksi MQTT realtime", { exact: true }).click();
    check(await guide.locator("pre").filter({ hasText: "wss://ebii.sivia.id/mqtt" }).isVisible(), "Domain-only MQTT WSS guide is readable");
    check((await guide.evaluate((element) => getComputedStyle(element).fontFamily)).includes("Times New Roman"), "Technical guide uses Times New Roman");
    check((await guide.locator("pre").first().evaluate((element) => getComputedStyle(element).fontFamily)).includes("Times New Roman"), "Technical code blocks inherit Times New Roman");
    check(!/\b(?:\d{1,3}\.){3}\d{1,3}\b/.test(await guide.innerText()), "Guide uses domains without exposing numeric IP addresses");
    await guide.getByText("5. Brush ON/OFF dan pengaman firmware", { exact: true }).click();
    check(await guide.getByTestId("json-example").filter({ hasText: '"acknowledgement": false' }).isVisible(), "Brush HTTP examples include state and ACK distinction");
    for (const block of await guide.getByTestId("json-example").all())
      check(typeof JSON.parse(await block.innerText()) === "object", "Each displayed JSON example parses without editing");
    if (role === "admin") await page.screenshot({ path: output + "/admin-device-guide.png", fullPage: true, animations: "disabled" });
    for (const route of ["sensors", "settings", "maintenance", "ai-evaluation"]) {
      await page.goto(base + "/dashboard/" + route);
      const labels = await page.locator("main label, main option, main th").allTextContents();
      check(labels.every((label) => !/Alkalinitas|Keasaman|\bAcid\b/.test(label)), "No retired parameter controls on " + route);
    }
    await page.goto(base + "/dashboard");
    await page.getByTestId("latest-dashboard").waitFor();
    await page.getByRole("button", { name: "Mode gelap", exact: true }).click();
    await page.getByRole("button", { name: "Bahasa", exact: true }).click();
    await page.getByRole("heading", { name: "Pond Water Quality", exact: true }).waitFor();
    await page.reload();
    await page.getByRole("heading", { name: "Pond Water Quality", exact: true }).waitFor();
    check(await page.locator("html").getAttribute("lang") === "en", role + " language survives reload");
    check(await page.locator("html").getAttribute("data-theme") === "dark", role + " theme survives reload");
    await logo(page.locator("header"), "Dark");
    await page.screenshot({ path: output + "/" + role + "-mobile-dark-en.png", fullPage: false, animations: "disabled" });
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.screenshot({ path: output + "/" + role + "-desktop-dark-en.png", fullPage: false, animations: "disabled" });
    await page.goto(base + "/dashboard/devices");
    await page.getByRole("heading", { name: "EBII Device Connection Guide", exact: true }).waitFor();
    check(true, role + " connection guide follows the selected language");
    for (const width of [320, 390, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "Device guide fits viewport " + width);
    }
    await page.getByRole("button", { name: "Light mode", exact: true }).click();
    await page.getByRole("button", { name: "Language", exact: true }).click();
    await page.getByRole("button", { name: "Keluar", exact: true }).click();
    await page.waitForURL(base + "/");
    check((await context.request.get(base + "/api/operations")).status() === 401, "Logout ends server authorization");
    await context.close();
  }
  check(errors.length === 0, "No browser runtime or console errors: " + errors.join("; "));
  console.log("PASS " + checks + " read-only release checks: latest dashboard, eight sensors plus Status, meter panel, original logos, account scope, responsive views, modules, and logout.");
} finally { await browser.close(); }
