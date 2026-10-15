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
  const analysis = load(resolve(root, "lib/whatsapp-analysis.ts"));
  const sensors = load(resolve(root, "lib/sensor-analysis.ts"));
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
    check(rows.length === 10 && rows.every((row) => row.title.length <= 24 && row.description.length <= 72) && response.reply.message.button.length <= 20, "List stays within WhatsApp row and text limits");
    check(rows[7].rowId === "ebii:notifications" && rows[8].rowId === "ebii:prediction" && rows[9].rowId === "ebii:forecast", "Original options retain their numbers; prediction and forecast are appended");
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
  for (const [text, expected] of [["",60],["Peramalan pH",60],["2 jam lagi",120],["Kolam-01 2 jam lagi",120],["1,5 jam",90],["0.25 hours",15],["360 menit",360],["15 menit",15],["7 jam",null],["besok",null],["2 hari",null],["jam 07.00 pagi",null],["10 menit",null],["-30 menit",null],["1.1 menit",null],["1 jam 30 menit",null]]) {
    check(analysis.forecastHorizon(text) === expected, "Forecast horizon is explicit and bounded: " + text);
  }
  for (const [text, expected] of [["Prediksi pH saat ini", "prediction"], ["estimasi suhu sekarang", "prediction"], ["peramalan pH 2 jam lagi", "forecast"], ["ramalan oksigen besok", "forecast"], ["Prediksi pH 2 jam lagi", "forecast"], ["Prediksi pH 2 jam", "forecast"], ["berapa DO 30 menit lagi?", "forecast"], ["riwayat pH 2 jam lalu", "history"]]) {
    check(pure.fallbackBotIntent(text, []).intent === expected, "Offline classifier distinguishes current estimates, future projections, and history");
  }
  for (const kind of ["prediction", "forecast"]) check(pure.validateBotIntent({ intent: kind, metrics: ["ph"], pondIds: ["own"] })?.intent === kind, "New model intents pass strict validation");
  const clock = Date.now(), timestamp = (minutes) => new Date(clock - minutes * 60000 - 1000).toISOString();
  mutateState((state) => {
    state.ponds[0].monitoringEnabled = true;
    state.ponds[0].qualityLimits = { ammonia: {min:0,max:0.5}, nitrate: {min:0,max:50}, nitrite: {min:0,max:0.2}, salinity: {min:0,max:5}, signalDbm: {min:-90,max:-30} };
    state.readings = Array.from({ length: 180 }, (_, i) => ({ id: "history-" + i, pondId:"own", source:"manual", timestamp:timestamp(179-i), receivedAt:timestamp(179-i), values:{ ph:7+i*0.002, do:6.8-i*0.012, temperature:28.5, ammonia:0.12, nitrate:15, nitrite:0.08, salinity:0.5, signalDbm:-65 } }));
    state.readings.push({ id:"analysis-secret", pondId:"foreign", source:"manual", timestamp:timestamp(0), receivedAt:timestamp(0), values:{ ph:13.37 } });
  });
  const analysisState = readState(), analysisBefore = JSON.stringify(analysisState);
  const number = (value) => value.toLocaleString("id-ID", { maximumFractionDigits:4 });
  const phSeries = sensors.sensorSeries(analysisState,"own","manual","ph",clock);
  const estimate = sensors.currentEstimate(phSeries,"ph"), projection = sensors.sensorForecast(phSeries,"ph",60,clock).result;
  check(Boolean(estimate && projection), "Chronological fixture supports current estimation and 60-minute forecast");
  let text = pure.formatBotReply(analysisState,user,{intent:"prediction",metrics:["ph"],pondIds:["own"]},clock);
  check(text.includes(`Terukur ${number(estimate.actual)} · estimasi ${number(estimate.predicted)}`) && text.includes(`galat sampel ${number(estimate.error)}`), "Current estimate and observed error exactly match shared website calculations");
  check(text.includes(`MAE ${number(estimate.mae)}`) && text.includes(`RMSE ${number(estimate.rmse)}`) && text.includes("12 uji"), "Historical validation includes both errors and its actual sample count");
  const tolerance = sensors.defaultAccuracyTolerance(sensors.metricRange(analysisState.ponds[0],"ph"));
  const accuracy = sensors.evaluatePairs(estimate.validationPairs,tolerance);
  check(text.includes(`Akurasi ${number(accuracy.accuracy)}% dalam ±${number(tolerance)}`) && text.includes("bukan peluang hasil masa depan"), "Accuracy uses measured validation hits inside the pond-specific tolerance, never invented confidence");
  check(text.includes("Catatan manual") && text.includes("WIB") && text.includes("Regresi lokal"), "Reply identifies measurement source, time, and selected model");
  text = pure.formatBotReply(analysisState,user,{intent:"forecast",metrics:["ph"],pondIds:[]},clock,60);
  check(text.includes(`proyeksi ${number(projection.predicted)}`) && text.includes("Peramalan 60 menit") && text.includes("Target"), "Future projection and target match the shared horizon calculation");
  text = pure.formatBotReply(analysisState,user,{intent:"forecast",metrics:["do"],pondIds:[]},clock,60);
  check(text.includes("POTENSI RISIKO") && text.includes("Periksa aerasi"), "Projected oxygen crossing triggers pond-specific advice without chemical or dosage instructions");
  for (const kind of ["prediction","forecast"]) {
    text = pure.formatBotReply(analysisState,user,{intent:kind,metrics:[],pondIds:[]},clock);
    check(text.length <= 3600 && !/Rahasia|13,37/.test(text), "Default analysis is bounded and contains only authorized ponds");
    check(text.includes("Temp") && text.includes("pH") && (text.includes("Salinitas") || text.includes("rincian lainnya")), "Default report covers water parameters with an explicit notice for any omitted details");
    text = pure.formatBotReply(analysisState,user,{intent:kind,metrics:["ph"],pondIds:["foreign"]},clock);
    check(text.includes("hanya dapat menampilkan") && !/13,37|Target|estimasi/.test(text), "Analysis cannot bypass authorization with a foreign pond ID");
    check(pure.formatBotReply(analysisState,{...user,partnerId:"unlinked"},{intent:kind,metrics:["ph"],pondIds:[]},clock).includes("belum memiliki kolam"), "Unlinked accounts cannot use analysis to retrieve pond data");
    const stale = structuredClone(analysisState); stale.readings.forEach((row) => row.timestamp = new Date(Date.parse(row.timestamp)-3600000).toISOString());
    check(pure.formatBotReply(stale,user,{intent:kind,metrics:["ph"],pondIds:[]},clock).includes("tidak segar"), "Stale history does not produce a current or future estimate");
    const disabled = structuredClone(analysisState); disabled.ponds[0].monitoringEnabled = false;
    check(pure.formatBotReply(disabled,user,{intent:kind,metrics:["ph"],pondIds:[]},clock).includes("sedang nonaktif"), "Disabled monitoring prevents new analysis");
    const sparse = structuredClone(analysisState); sparse.readings = sparse.readings.slice(-3);
    check(pure.formatBotReply(sparse,user,{intent:kind,metrics:["ph"],pondIds:[]},clock).includes("sedikitnya 6"), "Insufficient samples are explained without inventing a prediction");
    const simulated = structuredClone(analysisState); simulated.readings.forEach((row) => row.note="Data simulasi");
    check(pure.formatBotReply(simulated,user,{intent:kind,metrics:["ph"],pondIds:[]},clock).includes("Belum ada pengukuran"), "Simulation fixtures cannot become advice for real farmers");
    const noLimits = structuredClone(analysisState); delete noLimits.ponds[0].qualityLimits;
    text = pure.formatBotReply(noLimits,user,{intent:kind,metrics:["ammonia"],pondIds:[]},clock);
    check(text.includes("Status belum dapat dinilai") && text.includes("Akurasi belum tersedia") && !text.includes("Akurasi 100"), "Missing limits cannot produce an assurance or artificial accuracy");
    const twoSources = structuredClone(analysisState); twoSources.readings.push({id:"separate",pondId:"own",deviceId:"fresh-device",source:"device",timestamp:new Date(clock).toISOString(),receivedAt:new Date(clock).toISOString(),values:{ph:7.8}});
    twoSources.devices.push({id:"fresh-device",pondId:"own",enabled:true,name:"Alat baru",lastReceivedAt:new Date(clock).toISOString(),lastMeasuredAt:new Date(clock).toISOString(),staleAfterSeconds:900,offlineAfterSeconds:1800});
    check(pure.formatBotReply(twoSources,user,{intent:kind,metrics:["ph"],pondIds:[]},clock).includes("sedikitnya 6"), "Newest source is never silently stitched to another sensor or manual series");
    const offline = structuredClone(analysisState); offline.readings.forEach((row)=>row.deviceId="offline-device");
    offline.devices.push({id:"offline-device",pondId:"own",enabled:true,name:"Alat offline",lastReceivedAt:timestamp(60),lastMeasuredAt:timestamp(0),staleAfterSeconds:900,offlineAfterSeconds:1800});
    check(pure.formatBotReply(offline,user,{intent:kind,metrics:["ph"],pondIds:[]},clock).includes("tidak segar"), "Recent measurement time cannot bypass an offline gateway");
    const many = structuredClone(analysisState); many.ponds = Array.from({length:20},(_,i)=>({...analysisState.ponds[0],id:"many-"+i})); many.readings = many.ponds.flatMap((pond)=>analysisState.readings.filter((row)=>row.pondId==="own").map((row)=>({...row,pondId:pond.id})));
    text = pure.formatBotReply(many,user,{intent:kind,metrics:[],pondIds:[]},clock);
    check(text.length < 3900 && text.includes("rincian lainnya"), "Many ponds cannot overflow the WhatsApp response; report offers scoped follow-up");
  }
  check(pure.formatBotReply(analysisState,user,{intent:"forecast",metrics:["energy"],pondIds:[]},clock).includes("pemakaian energi"), "Unsupported energy forecasting is not mislabeled as water prediction");
  check(pure.formatBotReply(analysisState,user,{intent:"forecast",metrics:["ph"],pondIds:[]},clock,null).includes("15–360 menit"), "Unsupported requested horizon is explained rather than silently shortened");
  const interrupted = structuredClone(analysisState); interrupted.readings = interrupted.readings.filter((row)=>row.pondId!=="own" || Date.parse(row.timestamp)<clock-60*60000 || Date.parse(row.timestamp)>clock-2*60000);
  check(pure.formatBotReply(interrupted,user,{intent:"forecast",metrics:["ph"],pondIds:[]},clock).includes("sedikitnya 6"), "Analysis does not fit across a telemetry outage");
  const constant = structuredClone(analysisState); constant.readings.forEach((row)=>row.values.ph=7.2);
  check(pure.formatBotReply(constant,user,{intent:"prediction",metrics:["ph"],pondIds:[]},clock).includes("Model nilai terakhir"), "Flat series uses the validated persistence baseline");
  const clipped = structuredClone(analysisState); clipped.readings.forEach((row,i)=>row.values.ph=Math.min(14,0.2+i*0.07));
  check(pure.formatBotReply(clipped,user,{intent:"forecast",metrics:["ph"],pondIds:[]},clock,60).includes("dibatasi rentang sensor"), "Physically bounded estimates explicitly disclose clipping instead of hiding extrapolation");
  const unhealthy = structuredClone(analysisState); unhealthy.readings.find((row)=>row.id==="history-179").values.ph=8.8;
  text=pure.formatBotReply(unhealthy,user,{intent:"prediction",metrics:["ph"],pondIds:[]},clock);
  check(text.includes("PERLU PERIKSA") && text.includes("Periksa kenaikan pH"), "Current advice follows the observed breach even if the model estimate is inside limits");
  const futureOnly = structuredClone(analysisState); futureOnly.readings.forEach((row)=>row.timestamp=new Date(clock+60000).toISOString());
  check(pure.formatBotReply(futureOnly,user,{intent:"forecast",metrics:["ph"],pondIds:[]},clock).includes("Belum ada pengukuran"), "Future-dated telemetry cannot feed the forecast");
  check(pure.formatBotReply(analysisState,user,{intent:"forecast",metrics:["ph"],pondIds:[]},clock,360).includes("Riwayat belum cukup"), "Supported long horizon is withheld when its own backtest history is insufficient");
  check(JSON.stringify(readState()) === analysisBefore, "Prediction and forecast never change readings, alarm records, or stored AI results");
  const callsBeforeAnalysis = calls.length;
  for (const [kind, number] of [["prediction","9"],["forecast","10"]]) {
    const selected = await server.whatsappBot(selection("analysis-"+kind,"ebii:"+kind));
    check(selected.shouldReply && selected.model === "interactive-menu" && selected.reply.text.includes(kind === "prediction" ? "Prediksi saat ini" : "Peramalan 60 menit"), "New interactive analysis action returns a real computation");
    const numeric = await server.whatsappBot(message("analysis-number-"+number,undefined,number));
    check(numeric.shouldReply && numeric.reply.text.includes(kind === "prediction" ? "Prediksi saat ini" : "Peramalan 60 menit"), "Numeric fallback supports the appended analysis option");
  }
  check(calls.length === callsBeforeAnalysis, "Interactive analysis never calls Gemini or a message gateway");
  for (const [kind, query] of [["prediction","Prediksi pH saat ini"],["forecast","Peramalan pH 2 jam lagi"]]) {
    intent={intent:kind,metrics:["ph"],pondIds:["own"]};
    result=await server.whatsappBot(message("gemini-analysis-"+kind,undefined,query));
    check(result.shouldReply && result.model === "gemini-3.8-flash" && result.reply.text.includes(kind==="prediction" ? "Prediksi saat ini" : "Peramalan 120 menit"), "Gemini classification connects to stored-data analysis, including requested horizon");
    const request=JSON.parse(calls.at(-1).options.body);
    check(request.generationConfig.responseJsonSchema.properties.intent.enum.includes(kind) && !calls.at(-1).options.body.includes("13.37"), "Gemini schema allows analysis without sending sensor values or foreign pond metadata");
  }
  db().prepare("DELETE FROM whatsapp_bot_messages").run();
  providerDown=true;
  for (const query of ["Prediksi pH saat ini","Peramalan pH 1 jam lagi"]) {
    result=await server.whatsappBot(message("offline-"+query,undefined,query));
    check(result.shouldReply && result.model==="local-fallback" && /estimasi|proyeksi/.test(result.reply.text), "Prediction and forecast remain factual during provider downtime");
  }
  providerDown=false; intent={intent:"forecast",metrics:["ph"],pondIds:["own"]};
  check((await server.whatsappBot(message("unsupported-horizon",undefined,"Peramalan pH besok"))).reply.text.includes("15–360 menit"), "Provider classification cannot force an unsupported future horizon");
  duringCall=()=>db().prepare("UPDATE users SET body=? WHERE id=?").run(JSON.stringify({...user,partnerId:"unlinked-partner"}),user.id);
  check(/belum memiliki kolam|hanya dapat menampilkan/.test((await server.whatsappBot(message("analysis-revoked-partner",undefined,"Peramalan pH 1 jam lagi"))).reply.text), "Partner revocation during Gemini analysis prevents stale access");
  db().prepare("UPDATE users SET body=? WHERE id=?").run(JSON.stringify(user),user.id);
  intent={intent:"latest",metrics:["ph"],pondIds:[]};
  db().prepare("DELETE FROM whatsapp_bot_messages").run();
  const concurrent = await Promise.all(Array.from({ length: 5 }, () => server.whatsappBot(message("concurrent"))));
  check(concurrent.filter((entry) => entry.shouldReply).length === 1, "Concurrent duplicate requests claim the message once");
  db().prepare("DELETE FROM whatsapp_bot_messages").run();
  for (let index = 0; index < 12; index++) check((await server.whatsappBot(message("rate-" + index))).shouldReply, "Normal rate remains usable");
  check((await server.whatsappBot(message("rate-13"))).reason === "rate_limit", "Abusive per-account rate is bounded");
  console.log(JSON.stringify({ status: "passed", checks, database: "isolated", gemini: "mocked", whatsapp_messages_sent: 0 }));
  db().close();
} finally { globalThis.fetch = originalFetch; rmSync(directory, { recursive: true, force: true }); }
