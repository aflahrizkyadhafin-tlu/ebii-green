import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";

// Render the real components without opening a port, launching a browser, or accessing a database.
// Network/router hooks and chart dimensions are stubbed; this is not a visual or browser-interaction test.
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(new URL("../package.json", import.meta.url));
let snapshot;
let cookieValues = {};
let view = "simple";
const mocks = {
  "next/link": { __esModule: true, default: ({ children, href, ...props }) => React.createElement("a", { ...props, href }, children) },
  "next/image": { __esModule: true, default: (props) => React.createElement("img", Object.fromEntries(Object.entries(props).filter(([key]) => !["priority", "unoptimized"].includes(key)))) },
  "next/navigation": { useRouter: () => ({ push() {}, refresh() {} }), usePathname: () => "/dashboard", redirect: (url) => { throw new Error("redirect:" + url); } },
  "next/headers": { cookies: async () => ({ get: (name) => cookieValues[name] === undefined ? undefined : { value: cookieValues[name] } }) },
  "next/font/google": { Geist: () => ({ variable: "geist" }), Geist_Mono: () => ({ variable: "geist-mono" }) },
  "@/lib/operations-context": { useOperations: () => ({ data: snapshot, error: "", loading: false, realtime: false, realtimeEnabled: false, realtimeError: "", setRealtimeEnabled() {}, updatesActive: true, refresh: async () => {}, execute: async () => ({}), setUpdatesActive() {} }) },
  "@/lib/petambakModeContext": { usePetambakMode: () => ({ mode: view }) },
  "recharts": { ResponsiveContainer: ({ children }) => children, ComposedChart: () => null, Line: () => null, Area: () => null, Bar: () => null, XAxis: () => null, YAxis: () => null, CartesianGrid: () => null, Tooltip: () => null },
};
function loader(overrides = {}) {
  const cache = new Map();
  function load(filename) {
    if (cache.has(filename)) return cache.get(filename).exports;
    const compiledModule = { exports: {} };
    cache.set(filename, compiledModule);
    const source = readFileSync(filename, "utf8");
    const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } }).outputText;
    function scopedRequire(name) {
      if (name in overrides) return overrides[name];
      if (name in mocks) return mocks[name];
      if (name.endsWith(".css")) return {};
      if (name.startsWith("@/") || name.startsWith(".")) {
        const target = name.startsWith("@/") ? resolve(root, name.slice(2)) : resolve(dirname(filename), name);
        const candidate = [target, target + ".ts", target + ".tsx"].find(existsSync);
        assert(candidate, "Module exists: " + name);
        return load(candidate);
      }
      return require(name);
    }
    new Function("require", "exports", "module", compiled)(scopedRequire, compiledModule.exports, compiledModule);
    return compiledModule.exports;
  }
  return load;
}
const load = loader();
const { default: PreferencesProvider } = load(resolve(root, "components/PreferencesProvider.tsx"));
const { translate, ENGLISH } = load(resolve(root, "lib/translations.ts"));
const { visibleSnapshot } = load(resolve(root, "lib/operations-context.tsx"));
let checks = 0;
function check(value, message) { assert(value, message); checks++; }
function render(Component, props = {}, language = "id", theme = "light") {
  return renderToStaticMarkup(React.createElement(PreferencesProvider, { initialTheme: theme, initialLanguage: language }, React.createElement(Component, props)));
}
function text(html) { return html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " "); }
const deprecated = { test: (value) => /Alkalinitas|Alkali|Keasaman|\bAcid\b/i.test(value) };
check(translate("  Monitoring Sensor\n", "en") === "  Sensor Monitoring\n", "Translations preserve surrounding whitespace");
check(translate("Nomor HP", "id") === "Nomor HP", "Default Indonesian labels stay unchanged");
check(translate("Nama kolam/tambak pengguna XYZ", "en") === "Nama kolam/tambak pengguna XYZ", "Unknown and user-provided text is not guessed");
for (const [key, value] of Object.entries(ENGLISH)) check(key.trim() === key && value.trim().length > 0, "Valid translation entry: " + key);
const ast = ts.createSourceFile("translations.ts", readFileSync(resolve(root, "lib/translations.ts"), "utf8"), ts.ScriptTarget.Latest, true);
const keys = [];
function collect(node) { if (ts.isVariableDeclaration(node) && node.name.getText(ast) === "ENGLISH") for (const property of node.initializer.properties) keys.push(property.name.text); ts.forEachChild(node, collect); }
collect(ast);
check(new Set(keys).size === keys.length, "Translation catalog has no duplicate keys");

const now = new Date().toISOString();
const original = {
  user: { id: "u", name: "Rekomendasi", phoneNumber: "081200000000", role: "admin", status: "Aktif" }, users: [], now,
  ponds: [{ id: "p", name: "Peramalan", userId: "u", location: "Jepara", area: "1", owner: "Rekomendasi", monitoringEnabled: true, createdAt: now, doMin: 5, doMax: 9, phMin: 7, phMax: 8, temperatureMin: 27, temperatureMax: 31, qualityLimits: { ammonia: { min: 0, max: 0.5 }, nitrate: { min: 0, max: 20 }, nitrite: { min: 0, max: 0.5 }, alkali: { min: 50, max: 100 } } }],
  devices: [{ id: "d", pondId: "p", name: "Meter lapangan", kind: "water", enabled: true, brushEnabled: false, lastMeasuredAt: now, lastReceivedAt: now, staleAfterSeconds: 120, offlineAfterSeconds: 600, nominalMinW: 0, nominalMaxW: 100, baselineW: 0, anomalySustainSeconds: 60, schedule: [], calibration: { do: { scale: 1, offset: 0, at: now }, ph: { scale: 1, offset: 0, at: now } } }],
  readings: [{ id: "r", pondId: "p", deviceId: "d", source: "device", timestamp: now, receivedAt: now, values: { signalDbm: -65, temperature: 28.4, ph: 7.4, ammonia: 0.12, nitrate: 15, nitrite: 0.08, do: 6, alkali: 60, acid: 0 }, note: "Catatan asli" }],
  alarms: ["do", "alkali", "acid", "ph"].map((code) => ({ id: code, code, pondId: "p", active: true, severity: "warning", title: "Alarm " + code, createdAt: now, updatedAt: now, startedAt: now, actions: [] })),
  cycles: [], journals: [], maintenance: [], aiRuns: ["do", "alkali", "acid"].map((metric) => ({ metric })),
  notifications: ["do", "ph"].map((alarmId) => ({ id: alarmId, alarmIds: [alarmId], pondIds: ["p"], userId: "u", recipientName: "Petambak", phoneNumber: "6281200000000", kind: "alert", status: "sent", gatewayId: "receipt-" + alarmId, createdAt: now })),
  settings: { tariffPerKwh: 1600, carbonFactor: null, carbonSource: "", carbonYear: "", carbonRegion: "", notificationCooldownMinutes: 30 },
  channels: { whatsapp: true, iot: false }, whatsapp: { enabled: true, recipients: [] }, totalReadings: 1,
};
const saved = JSON.stringify(original);
snapshot = visibleSnapshot(original);
check(snapshot.alarms.length === 2 && snapshot.alarms.some((a) => a.code === "do"), "DO alarms are restored; only alkali/acid remain hidden");
check(snapshot.aiRuns.length === 1 && snapshot.aiRuns[0].metric === "do", "Stored DO predictions are visible again without rewriting data");
check(snapshot.notifications.length === 2, "DO notifications are restored; removed parameters remain filtered");
check(snapshot.readings === original.readings && snapshot.ponds === original.ponds, "Measurement history and pond limits retain original data");
original.users = [original.user];
for (const page of ["app/page.tsx", "app/guest/page.tsx", "app/login/page.tsx"]) {
  const Component = load(resolve(root, page)).default;
  for (const theme of ["light", "dark"]) for (const language of ["id", "en"]) {
    const html = render(Component, {}, language, theme);
    check(html.includes("Logo - " + (theme === "light" ? "Light" : "Dark") + ".png"), page + " uses the original theme-specific logo");
    check(html.includes('data-testid="preference-controls"'), page + " includes shared preference controls");
    check(html.includes('aria-label="' + (language === "id" ? "Bahasa" : "Language") + '"'), page + " language selector is localized");
    check(!html.includes("<select") && html.includes('data-language="' + language + '"'), page + " language control toggles directly without dropdown");
    check(!deprecated.test(text(html)), page + " exposes no removed water parameters");
    if (page === "app/login/page.tsx") check(html.includes(language === "id" ? "Selamat datang kembali" : "Welcome back"), "Login heading follows language");
  }
}
const Workspace = load(resolve(root, "components/OperationalWorkspace.tsx")).default;
const Sidebar = load(resolve(root, "components/Sidebar.tsx")).default;
const Topbar = load(resolve(root, "components/Topbar.tsx")).default;
const ConnectionGuide = load(resolve(root, "components/DeviceConnectionGuide.tsx")).default;
for (const language of ["id", "en"]) {
  const html = render(ConnectionGuide, { deviceId: "device-example-123", clientId: "mqtt-example-123", username: "mqtt-example-123",
    deviceName: "Logger Mitra Kolam 1", pondId: "pond-guide-123", staleAfterSeconds: 90, offlineAfterSeconds: 300 }, language);
  check(html.includes(language === "id" ? "Panduan koneksi alat ke EBII" : "EBII Device Connection Guide"), "Connection guide is localized");
  check((html.match(/<details/g) ?? []).length === 6, "Six connection guide steps");
  for (const path of ["telemetry", "telemetry/ack", "brush/command", "brush/state", "brush/ack", "brush/report-ack"])
    check(html.includes("ebii/v1/devices/device-example-123/" + path), "Guide topics use one consistent device identity: " + path);
  for (const key of ["signalDbm", "temperature", "ph", "ammonia", "nitrate", "nitrite", "do", "salinity", "voltage", "current", "power", "energy", "powerFactor", "frequently"])
    check(html.includes(key), "Guide documents supported sensor: " + key);
  check(html.includes("https://ebii.sivia.id/api/iot/telemetry"), "Guide uses realtime Go HTTP endpoint");
  check(html.replace(/<[^>]*>/g, "").includes("acknowledgement&quot;: false") && html.replace(/<[^>]*>/g, "").includes("acknowledgement&quot;: true"), "HTTP brush examples explicitly distinguish state and command ACK");
  check(html.includes("API_KEY_PERANGKAT") && !html.includes("Admin123"), "Guide has placeholders, not account secrets");
  check(html.includes("wss://ebii.sivia.id/mqtt") && html.includes("443 (WSS)"), "Guide uses domain-only secure MQTT WebSocket endpoint");
  check(!/\b(?:\d{1,3}\.){3}\d{1,3}\b/.test(html), "Guide never exposes a numeric IP");
  check(!html.includes("Times New Roman") && html.includes("dashboard-card") && html.includes("dashboard-code"), "Connection guide follows the dashboard font with readable code blocks");
  check(html.includes("&quot;deviceId&quot;:") && html.includes("device-example-123"), "Sensor payload keeps explicit deviceId");
  check(html.includes('data-testid="json-example"') && html.includes("JSON · UTF-8"), "Pretty JSON has its own readable block");
  check(html.includes("30000") && html.includes("30"), "Guide states a thirty-second sending interval");
  check(/data-testid="device-guide-cover"[^>]*text-center/.test(html), "Guide cover is center aligned");
  check(html.includes("Logger Mitra Kolam 1") && html.includes("mqtt-example-123") && html.includes("pond-guide-123"), "Guide uses registered device, MQTT identity and pond in examples");
  check(html.includes("90 / 300") && !html.includes("120 / 600"), "Guide freshness values follow device configuration");
  check(!html.includes("15 detik") && !html.includes("mechanical motor verification") && !html.includes("verifikasi mekanis"), "Guide removes obsolete polling and disclaimer narratives");
}
const modes = ["overview", "sensors", "graphs", "devices", "alerts", "aerators", "logbook", "costs", "maintenance", "ai", "ai-recommendation", "ai-prediction", "ai-forecast", "settings", "account"];
for (const role of ["admin", "petambak"]) {
  snapshot = visibleSnapshot({ ...original, user: { ...original.user, role }, users: [original.user] });
  for (const language of ["id", "en"]) {
    for (const mode of [...modes, ...(role === "admin" ? ["ponds", "users"] : [])]) {
      const html = render(Workspace, { mode }, language);
      check(!deprecated.test(text(html)), `${role}/${mode}/${language} does not expose removed parameter controls`);
      check(html.includes("Peramalan") || mode === "account" || mode === "users", `User pond names are not translated: ${role}/${mode}/${language}`);
      if (mode === "overview") {
        check((html.match(/data-testid="sensor-card"/g) ?? []).length === 8, "Eight measured sensor cards");
        for (const label of ["Signal", "Temp", "pH", "Ammonia", "Nitrate", "Nitrite", "DO", language === "en" ? "Salinity" : "Salinitas", "Status"]) check(text(html).includes(label), "Requested dashboard field: " + label);
        check(html.includes('data-testid="energy-meter-readings"'), "Separate meter readings keep the water dashboard simple");
        check(text(html).includes("28,4") && text(html).includes("-65"), "Real values and dBm are preserved");
      }
      check(!html.includes("<form"), "Workspace write forms stay hidden until a modal is opened");
      if (mode === "settings") {
        check(html.includes(language === "id" ? "Edit batas kualitas air" : "Edit water-quality limits") && html.includes("Temp"), "Threshold summary and modal action follow language");
        for (const label of ["Signal", "Ammonia", "Nitrate", "Nitrite", language === "en" ? "Salinity" : "Salinitas", "dBm", "ppt"])
          check(text(html).includes(label), "Threshold summary contains parameter/unit: " + label);
      }
      if (mode.startsWith("ai")) {
        check(html.includes('data-module="' + mode + '"'), "Analysis module keeps its distinct identity: " + mode);
        check(html.includes(language === "id" ? "Sumber analisis" : "Analysis source"), "Analysis source selector is localized");
        if (mode === "ai-recommendation") check(!html.includes('data-testid="forecast-chart"') && html.includes(language === "id" ? "Verifikasi data sebelum penanganan" : "Verify data before intervention"), "Recommendations identify incomplete measured data without fabricating a forecast");
        if (mode === "ai-prediction") check(html.includes(language === "id" ? "Estimasi pada sampel terbaru" : "Estimate at the Latest Sample") && !html.includes(language === "id" ? "Pratinjau peramalan" : "Forecast Preview"), "Current estimates have their own measured-versus-estimated view");
        if (mode === "ai-forecast") check(html.includes(language === "id" ? "Pratinjau peramalan" : "Forecast Preview") && !html.includes(language === "id" ? "Rekomendasi berbasis kondisi terukur" : "Measured-condition recommendations"), "Forecast page has a distinct preview and history");
      }
      if (mode === "graphs") {
        check(html.includes('data-testid="graph-analytics"'), "Combined graphs are available to both roles");
        for (const panel of ["nitrogen", "water", "load", "electrical", "energy", "signal"]) check(html.includes('data-testid="graph-panel-' + panel + '"'), "Combined graph panel exists: " + panel);
      }
      if (["ai-recommendation", "ai-prediction", "ai-forecast"].includes(mode)) check(!html.includes('type="number"') && !html.includes("<textarea"), "Main AI pages have no validation input fields");
      if (mode === "devices") {
        check(html.includes('data-testid="device-connection-guide"'), "Both roles can read the current device guide");
        check(!html.includes("<form"), "Device forms stay hidden until a modal is opened");
        check(html.includes("Meter lapangan") && html.includes("ebii/v1/devices/d/telemetry"), "Workspace guide selects the registered device for the chosen pond");
        if (role === "admin") check(html.includes('aria-label="Edit"') && html.includes('aria-haspopup="dialog"'), "Admin device icon opens a dialog");
      }
      if (mode === "sensors") {
        check(html.includes(language === "id" ? "Jenis grafik" : "Chart type"), "Sensor chart type is localized");
        for (const type of ["line", "area", "bar"]) check(html.includes('value="' + type + '"'), "Measured sensor chart supports " + type);
        check(html.includes('aria-haspopup="dialog"') && !html.includes('<form'), "Manual inputs stay hidden until the modal is opened");
      }
    }
    const html = render(Sidebar, { role }, language);
    check(!html.includes('/dashboard/do"'), "DO navigation is removed for " + role);
    check(html.includes(language === "id" ? "Monitoring Sensor" : "Sensor Monitoring"), "Sidebar language follows preferences");
    const header = render(Topbar, { role, pageTitle: "Monitoring Sensor", userName: "Rekomendasi", petambakMode: "simple" }, language, "dark");
    check(header.includes("Logo - Dark.png") && header.includes("Rekomendasi"), "Header theme changes without translating the user's name");
    check(header.includes('data-testid="preference-controls"'), "Dashboard preference controls are present");
  }
}
check(JSON.stringify({ ...original, users: [] }) === saved, "Rendering and filtering never mutate stored source data");
snapshot = { ...snapshot, readings: [], alarms: [] };
const empty = render(Workspace, { mode: "overview" }, "en");
check((empty.match(/No data yet/g) ?? []).length >= 8, "Missing sensor readings stay unavailable and are translated");
const emptyStatus = empty.match(/data-testid="sensor-status"[\s\S]*?<\/div>/)?.[0];
check(emptyStatus && !emptyStatus.includes(">Normal<"), "An empty pond is not falsely marked normal");
check(empty.includes('value="0"') && empty.includes('max="7"'), "The new coverage meter reports zero measured parameters for an empty pond");
view = "detail";
check(render(Workspace, { mode: "overview" }, "en", "dark").includes("Water Quality Trend"), "Detailed dashboard renders in English and dark mode");
const Layout = load(resolve(root, "app/layout.tsx")).default;
for (const [cookies, language, theme] of [[{}, "en", "light"], [{ ebii_theme: "dark", ebii_language: "id" }, "id", "dark"], [{ ebii_theme: "dark", ebii_language: "en" }, "en", "dark"], [{ ebii_theme: "unexpected", ebii_language: "unexpected" }, "en", "light"]]) {
  cookieValues = cookies;
  const html = renderToStaticMarkup(await Layout({ children: React.createElement("div") }));
  check(html.includes(`lang="${language}"`) && html.includes(`data-theme="${theme}"`), "Server initialization validates saved preferences and defaults to light/English");
}

// Exercise the provider's event callbacks with only useState stubbed: no browser or persistence outside this object.
const values = [];
const states = [];
const callbackLoad = loader({ react: { ...React, useState: (initial) => [initial, (next) => states.push(next)] } });
const Callbacks = callbackLoad(resolve(root, "components/PreferencesProvider.tsx")).default;
globalThis.document = { documentElement: { dataset: {}, lang: "en" }, set cookie(value) { values.push(value); } };
globalThis.location = { protocol: "https:" };
try {
  const element = Callbacks({ children: null, initialTheme: "light", initialLanguage: "en" });
  element.props.value.setTheme("dark");
  element.props.value.setLanguage("id");
  check(document.documentElement.dataset.theme === "dark" && document.documentElement.lang === "id", "Callbacks immediately update theme and language");
  check(values.some((value) => value.startsWith("ebii_theme=dark;") && value.includes("SameSite=Lax; Secure")), "HTTPS theme preference is persisted securely");
  check(values.some((value) => value.startsWith("ebii_language=id;")), "Language preference is persisted independently");
  check(states.join(",") === "dark,id", "Both preferences update React state");
  location.protocol = "http:";
  element.props.value.setTheme("light");
  check(!values.at(-1).includes("Secure"), "Loopback HTTP can save preferences without a Secure-cookie mismatch");
} finally { delete globalThis.document; delete globalThis.location; }
const { default: DataTable } = load(resolve(root, "components/DataTable.tsx"));
let formattedRows = 0;
const lazyRows = Array.from({ length: 50000 }, (_, index) => ({ index }));
const lazyTable = render(DataTable, { head: ["Index"], rows: lazyRows, renderRow: (row) => { formattedRows++; return [row.index]; } });
check(formattedRows === 8, "Large tables format only the visible eight rows rather than all 50,000");
check((lazyTable.match(/<tr/g) ?? []).length === 9, "Lazy table renders the header and one page");
check(render(DataTable, { head: ["Index"], rows: [["legacy"]] }).includes("legacy"), "Existing preformatted table callers still render");
console.log(`PASS ${checks} non-visual preference/component checks: default light, cookie initialization, ID/EN, theme logos, both roles, eight sensors plus Status, energy meter, legacy filtering, and preserved source data.`);
