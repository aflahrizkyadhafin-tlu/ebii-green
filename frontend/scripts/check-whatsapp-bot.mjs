import assert from "node:assert/strict";
import { readFileSync, existsSync, mkdtempSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve, join } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const root = resolve(dirname(fileURLToPath(import.meta.url)), ".."), require = createRequire(import.meta.url), cache = new Map();
function load(filename) {
  if (cache.has(filename)) return cache.get(filename).exports;
  const compiledModule = { exports: {} }; cache.set(filename, compiledModule);
  const compiled = ts.transpileModule(readFileSync(filename, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText;
  const localRequire = (name) => {
    if (name.startsWith("@/") || name.startsWith(".")) {
      const path = name.startsWith("@/") ? resolve(root, name.slice(2)) : resolve(dirname(filename), name);
      const target = [path, path + ".ts", path + ".tsx"].find(existsSync);
      assert(target, "Module exists: " + name); return load(target);
    }
    return require(name);
  };
  new Function("require", "exports", "module", compiled)(localRequire, compiledModule.exports, compiledModule);
  return compiledModule.exports;
}
const directory = mkdtempSync(join(tmpdir(), "ebii-whatsapp-"));
process.env.EBII_DB_PATH = join(directory, "test.sqlite");
process.env.EBII_WHATSAPP_BOT_TOKEN = "isolated-bot-service-token";
process.env.EBII_GEMINI_API_KEY = "isolated-gemini-key";
process.env.EBII_WAHA_API_KEY = "isolated-waha-key";
process.env.EBII_WAHA_SESSION = "isolated-session";
for (const key of ["EBII_WHATSAPP_BOT_TOKEN_FILE", "EBII_GEMINI_API_KEY_FILE", "EBII_WAHA_API_KEY_FILE"]) delete process.env[key];
const originalFetch = globalThis.fetch;
let checks = 0, calls = [], intent = { intent: "latest", metrics: ["ph"], pondIds: [] }, providerDown = false, duringCall;
const check = (value, message) => { assert(value, message); checks++; };
try {
  const pure = load(resolve(root, "lib/whatsapp-bot.ts"));
  const menu = load(resolve(root, "lib/whatsapp-menu.ts"));
  const database = load(resolve(root, "lib/server/database.ts"));
  const server = load(resolve(root, "lib/server/whatsapp-bot.ts"));
  const { db, publicUsers, mutateState, readState } = database;
  const user = { ...publicUsers().find((entry) => entry.id === "user-002"), partnerId: "partner-a" };
  db().prepare("UPDATE users SET body=? WHERE id=?").run(JSON.stringify(user), user.id);
  const now = Date.now(), at = new Date(now - 1000).toISOString();
  mutateState((state) => {
    state.partners = [{ id: "partner-a", name: "Mitra A" }, { id: "partner-b", name: "Mitra Rahasia" }];
    state.ponds = [{ id: "own", partnerId: "partner-a", userId: "different-user", name: "Kolam Utama", phMin: 6.8, phMax: 8.2, temperatureMin: 26, temperatureMax: 32, doMin: 4, doMax: 12 },
      { id: "foreign", partnerId: "partner-b", userId: "user-003", name: "Kolam Rahasia", phMin: 6.8, phMax: 8.2 }];
    state.devices = [];
    state.readings = [{ id: "a", pondId: "own", timestamp: at, receivedAt: at, source: "manual", values: { ph: 7.25, temperature: 28.5, do: 0, salinity: 0.5, ammonia: 0.12, nitrate: 15, nitrite: 0.08, voltage: 220, current: 0.5, power: 99, powerFactor: 0.9, frequently: 50, signalDbm: -65 } },
      { id: "partial", pondId: "own", timestamp: new Date(now).toISOString(), receivedAt: at, source: "manual", values: { energy: 44.7 } },
      { id: "secret", pondId: "foreign", timestamp: at, receivedAt: at, source: "manual", values: { ph: 13.37 } }];
    state.alarms = [{ id: "alert-a", pondId: "own", active: true, title: "Oksigen rendah", severity: "critical" }, { id: "alert-b", pondId: "foreign", active: true, title: "Alarm Rahasia", severity: "critical" }];
  });
  const message = (id = "message-1", from = "6281234560002@c.us", text = "Sekarang pH air di kolam saya berapa?") => ({ event: "message", session: "isolated-session", payload: { id, from, fromMe: false, body: text, timestamp: Math.floor(Date.now() / 1000) } });
  globalThis.fetch = async (url, options) => {
    calls.push({ url: String(url), options });
    if (String(url).includes("/lids/")) return Response.json({ lid: "123456789@lid", pn: "6281234560002@c.us" });
    if (duringCall) { const fn = duringCall; duringCall = undefined; fn(); }
    if (providerDown) return Response.json({}, { status: 503 });
    return Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify(intent) }] } }] });
  };
  for (const phone of ["081234560002", "+62 812-3456-0002", "6281234560002"]) check(pure.normalizeBotPhone(phone) === "6281234560002", "Equivalent Indonesian phone formats");
  for (const phone of ["6281234560002@c.us", "abc", "620", "0812<script>"]) check(pure.normalizeBotPhone(phone) === null, "Invalid identity is rejected");
  check(pure.botUser([user], "6281234560002")?.id === user.id, "Active farmer is recognized");
  for (const modified of [{ ...user, status: "Nonaktif" }, { ...user, role: "admin" }, { ...user, deletedAt: at }]) check(!pure.botUser([modified], "6281234560002"), "Inactive, deleted, and non-farmer accounts are rejected");
  check(!pure.botUser([user, { ...user, id: "duplicate", phoneNumber: "+6281234560002" }], "6281234560002"), "Ambiguous normalized numbers fail closed");
  check(pure.botPonds(readState(), user).map((pond) => pond.id).join() === "own", "Partner membership grants the partner's ponds only");
  for (const event of [{ ...message(), session: "other" }, { ...message(), event: "message.any" }, { ...message(), payload: { ...message().payload, fromMe: true } },
    message("g", "123456789@g.us"), message("b", "status@broadcast"), message("e", "6281234560002@c.us", ""),
    message("long", "6281234560002@c.us", "x".repeat(2001)), { ...message(), payload: { ...message().payload, timestamp: 0 } }]) {
    check(!pure.parseBotMessage(event, "isolated-session"), "Unsafe, stale, group, self, or non-text event ignored");
  }
  check(!pure.validateBotIntent({ intent: "latest", metrics: ["secret"], pondIds: [] }), "Unknown model metric rejected");
  check(!pure.validateBotIntent({ intent: "write", metrics: [], pondIds: [] }), "Model cannot request mutations");
  assert.throws(() => server.requireBotToken(new Request("http://localhost")), /Autentikasi/); checks++;
  server.requireBotToken(new Request("http://localhost", { headers: { "x-sivia-bot-token": process.env.EBII_WHATSAPP_BOT_TOKEN } })); checks++;
  let result = await server.whatsappBot(message());
  check(result.shouldReply && result.model === "gemini-3.8-flash", "Live pipeline uses requested Gemini model");
  check(result.reply.text.includes("7,25") && result.reply.text.includes("WIB") && result.reply.text.includes("6,8–8,2"), "Reply uses real stored value, timestamp, and pond thresholds");
  check(!/Rahasia|13,37/.test(result.reply.text), "Foreign pond information never enters the answer");
  check(!JSON.stringify(calls).includes("Kolam Rahasia") && !calls[0].options.body.includes(user.phoneNumber), "Gemini receives only allowed pond metadata and no account phone");
  check((await server.whatsappBot(message())).reason === "duplicate_message", "Webhook retry cannot send a second answer");
  await assert.rejects(server.whatsappBot({ action: "ack", requestKey: result.requestKey, receipt: "wrong", status: "sent" }), /ditolak/); checks++;
  check((await server.whatsappBot({ action: "ack", requestKey: result.requestKey, receipt: result.receipt, status: "sent", gatewayId: "mock-gateway-id" })).status === "sent", "Delivery confirmation requires its receipt");
  const before = calls.length;
  check(!(await server.whatsappBot(message("stranger", "6281111111111@c.us"))).shouldReply, "Unregistered phone gets no data or outbound reply");
  check(calls.length === before, "Unregistered sender does not consume Gemini calls");
  result = await server.whatsappBot(message("lid", "123456789@lid"));
  check(result.shouldReply && result.reply.chatId === "123456789@lid", "Verified LID resolves to the registered phone and keeps the originating chat");
  intent = { intent: "latest", metrics: ["ph"], pondIds: ["foreign"] };
  check(!(await server.whatsappBot(message("foreign"))).reply.text.includes("13,37"), "Even a model-selected foreign ID cannot bypass authorization");
  intent = { intent: "latest", metrics: ["do"], pondIds: [] };
  check((await server.whatsappBot(message("zero"))).reply.text.includes("DO: 0 mg/L"), "Zero is a measurement, not missing data");
  intent = { intent: "alarms", metrics: [], pondIds: [] };
  const alarms = (await server.whatsappBot(message("alarms"))).reply.text;
  check(alarms.includes("Oksigen rendah") && !alarms.includes("Rahasia"), "Alarm answers respect partner scope");
  providerDown = true;
  result = await server.whatsappBot(message("fallback"));
  check(result.model === "local-fallback" && result.reply.text.includes("7,25"), "Gemini outage still permits a factual pH response");
  providerDown = false; intent = { intent: "latest", metrics: ["ph"], pondIds: [] };
  duringCall = () => db().prepare("UPDATE users SET body=? WHERE id=?").run(JSON.stringify({ ...user, status: "Nonaktif" }), user.id);
  check((await server.whatsappBot(message("revoked"))).reason === "access_revoked", "Access revocation during model call blocks the answer");
  db().prepare("UPDATE users SET body=? WHERE id=?").run(JSON.stringify(user), user.id);
  mutateState((state) => { state.readings[0].timestamp = new Date(Date.now() - 901000).toISOString(); });
  check(pure.formatBotReply(readState(), user, intent).includes("DATA LAMA"), "Stale value is not represented as current water quality");
  check(pure.formatBotReply(readState(), user, { intent: "latest", metrics: ["alkali"], pondIds: [] }).includes("belum ada pengukuran"), "Absent readings are not fabricated");
  check(pure.fallbackBotIntent("pemakaian energi hari ini", []).intent === "history", "Cumulative meter is not mislabeled as period consumption");
  db().prepare("DELETE FROM whatsapp_bot_messages").run();
  const selection = (id, rowId, body = "") => {
    const event = message(id, "6281234560002@c.us", body);
    event.payload._data = { message: { listResponseMessage: { title: body, singleSelectReply: { selectedRowId: rowId } } } };
    return event;
  };
  for (const text of ["Menu", "/Menu", " /mEnU \n"]) check(menu.botMenuAction(pure.parseBotMessage(message("command", undefined, text), "isolated-session")) === "menu", "Menu commands are case insensitive and trimmed");
  for (const text of ["menu pH", "Apa menu hari ini?", "7.25", "220", "/menu lain"]) check(menu.botMenuAction({ text, selection: null }) === null, "Ordinary questions and measurements remain free text");
  check(pure.parseBotMessage(selection("click", "ebii:water"), "isolated-session")?.selection === "ebii:water", "Native NOWEB row ID is read even with an empty body");
  const wrapped = selection("wrapped", "ebii:signal", "pH pada kolam lain?");
  wrapped.payload._data.message = { ephemeralMessage: { message: { viewOnceMessageV2: { message: wrapped.payload._data.message } } } };
  check(menu.botMenuAction(pure.parseBotMessage(wrapped, "isolated-session")) === "signal", "Wrapped list replies use the row ID rather than the display title");
  for (const id of ["ebii:foreign", "ebii:water:foreign", "ph", "", "x".repeat(201)]) check(menu.botMenuAction(pure.parseBotMessage(selection("invalid", id, "Sekarang pH?"), "isolated-session")) === "invalid", "Forged or malformed selections cannot become Gemini requests");
  const stateBeforeMenu = JSON.stringify(readState()), callsBeforeMenu = calls.length;
  for (const [index, text] of ["Menu", "/Menu", "mEnU"].entries()) {
    const response = await server.whatsappBot(message("menu-" + index, undefined, text));
    check(response.replyType === "list" && response.model === "interactive-menu", "Menu returns an interactive list without Gemini");
    const rows = response.reply.message.sections.flatMap((section) => section.rows);
    check(rows.length === 8 && rows.every((row) => row.title.length <= 24 && row.description.length <= 72) && response.reply.message.button.length <= 20, "List stays within WhatsApp row and text limits");
    check(rows.every((row) => row.rowId.startsWith("ebii:")) && response.fallbackReply.text.includes("1. Kondisi air"), "Menu contains stable selection IDs and a numbered fallback");
  }
  db().prepare("DELETE FROM whatsapp_bot_messages").run();
  for (const option of menu.BOT_MENU_OPTIONS.slice(0, 7)) {
    const response = await server.whatsappBot(selection("select-" + option.id, "ebii:" + option.id));
    check(response.replyType === "text" && response.model === "interactive-menu" && !/Rahasia|13,37/.test(response.reply.text), "Each click returns only authorized data or help");
    const expected = { water: "7,25", nitrogen: "15 mg/L", electricity: "44,7 kWh", signal: "-65 dBm", alarms: "Oksigen rendah", dashboard: "https://ebii.sivia.web.id/dashboard", help: "Menu atau /Menu" };
    check(response.reply.text.includes(expected[option.id]), "Choice " + option.id + " returns its actual supported information");
    if (option.id === "electricity") check(response.reply.text.includes("50 Hz"), "Electrical menu includes the frequently field");
  }
  check(calls.length === callsBeforeMenu, "Menu commands and clicks make no Gemini or gateway calls");
  check(JSON.stringify(readState()) === stateBeforeMenu, "Menu actions never mutate pond or telemetry data");
  check((await server.whatsappBot(selection("forged", "ebii:water:foreign", "pH?"))).reply.text.includes("Pilihan tidak dikenali"), "Unknown selection gets a clear recovery instruction");
  check(!(await server.whatsappBot(message("menu-stranger", "6281111111111@c.us", "Menu"))).shouldReply, "Unregistered numbers cannot open the menu");
  check(!(await server.whatsappBot(selection("select-water", "ebii:water"))).shouldReply, "Repeated interactive webhook is deduplicated");
  db().prepare("DELETE FROM whatsapp_bot_messages").run();
  for (const [index, option] of menu.BOT_MENU_OPTIONS.slice(0, 7).entries()) check((await server.whatsappBot(message("number-" + index, undefined, String(index + 1)))).reply.text === pure.formatBotReply(readState(), user, menu.botMenuIntent(option.id)) + menu.BOT_MENU_HINT, "Numeric fallback matches the same supported menu action");
  db().prepare("DELETE FROM whatsapp_bot_messages").run();
  const lidMenu = await server.whatsappBot(message("menu-lid", "123456789@lid", "Menu"));
  check(lidMenu.replyType === "list" && lidMenu.reply.chatId === "123456789@lid", "Menu verifies LID identity and retains originating chat");
  db().prepare("UPDATE users SET body=? WHERE id=?").run(JSON.stringify({ ...user, status: "Nonaktif" }), user.id);
  check(!(await server.whatsappBot(selection("inactive-click", "ebii:water"))).shouldReply, "A saved menu cannot bypass later account deactivation");
  db().prepare("UPDATE users SET body=? WHERE id=?").run(JSON.stringify(user), user.id);
  const linkedUser = { ...user, partnerId: "unlinked-partner" };
  db().prepare("UPDATE users SET body=? WHERE id=?").run(JSON.stringify(linkedUser), user.id);
  check((await server.whatsappBot(message("no-pond-menu", undefined, "Menu"))).reply.text.includes("belum memiliki kolam"), "Unlinked accounts get an actionable explanation rather than an empty list");
  check((await server.whatsappBot(selection("no-pond-click", "ebii:water"))).reply.text.includes("belum memiliki kolam"), "Old list selections recheck current partner membership");
  db().prepare("UPDATE users SET body=? WHERE id=?").run(JSON.stringify(user), user.id);
  db().prepare("DELETE FROM whatsapp_bot_messages").run();
  const concurrent = await Promise.all(Array.from({ length: 5 }, () => server.whatsappBot(message("concurrent"))));
  check(concurrent.filter((entry) => entry.shouldReply).length === 1, "Concurrent duplicate requests claim the message once");
  db().prepare("DELETE FROM whatsapp_bot_messages").run();
  for (let index = 0; index < 12; index++) check((await server.whatsappBot(message("rate-" + index))).shouldReply, "Normal rate remains usable");
  check((await server.whatsappBot(message("rate-13"))).reason === "rate_limit", "Abusive per-account rate is bounded");
  console.log(JSON.stringify({ status: "passed", checks, database: "isolated", gemini: "mocked", whatsapp_messages_sent: 0 }));
  db().close();
} finally { globalThis.fetch = originalFetch; rmSync(directory, { recursive: true, force: true }); }
