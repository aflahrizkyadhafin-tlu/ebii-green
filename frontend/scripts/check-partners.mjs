import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";
import { configureBumdes } from "./configure-bumdes.mjs";

const base = process.env.EBII_TEST_URL || "http://127.0.0.1:3115";
assert(["127.0.0.1", "localhost", "[::1]"].includes(new URL(base).hostname), "Writes require isolated loopback QA.");
let checks = 0;
const check = (value, label) => { assert(value, label); checks++; };
const legacy = () => ({ ponds: ["A", "B", "C"].map((letter, index) => ({ id: `pond-00${index + 1}`,
  name: "Tambak Sekuro " + letter, userId: "user-00" + (index + 2), owner: "Responsible account " + index,
  area: "2.5 ha", createdAt: "2026-01-01", phMin: 6.8, monitoringEnabled: true })),
  devices: [], readings: [], alarms: [], cycles: [], journals: [], maintenance: [], aiRuns: [], notifications: [], violations: {},
  settings: { tariffPerKwh: 1234, carbonSource: "Keep original" } });
const initial = legacy(), configured = structuredClone(initial);
check(configureBumdes(configured), "Legacy examples are explicitly corrected");
check(configured.partners.length === 1 && configured.partners[0].name === "BUMDes Amanah" && configured.ponds.length === 1, "One actual partner and one actual pond");
check(configured.ponds[0].id === "pond-001" && configured.ponds[0].userId === initial.ponds[0].userId && configured.ponds[0].phMin === initial.ponds[0].phMin, "Pond ID, account assignment and thresholds preserved");
check(configured.ponds[0].area === "" && configured.ponds[0].kind === "kolam", "Unknown area is not fabricated");
check(JSON.stringify(configured.settings) === JSON.stringify(initial.settings), "Unrelated settings preserved");
check(configureBumdes(configured) === false, "Bootstrap is idempotent, never resets future edits");
const grown = structuredClone(configured); grown.ponds.push({ ...grown.ponds[0], id: "pond-future", name: "Kolam 2" });
const grownBefore = JSON.stringify(grown);
check(configureBumdes(grown) === false && JSON.stringify(grown) === grownBefore, "Later additional ponds are never removed by a re-run");
for (const field of ["devices", "readings", "alarms", "cycles", "journals", "maintenance", "aiRuns", "notifications"]) {
  const state = legacy(); state[field].push({ pondId: "pond-002" }); const before = JSON.stringify(state);
  assert.throws(() => configureBumdes(state));
  check(JSON.stringify(state) === before, "Existing " + field + " prevents any mutation");
}
const altered = legacy(); altered.ponds[1].name = "Real field pond";
assert.throws(() => configureBumdes(altered)); checks++;
const directory = mkdtempSync(join(tmpdir(), "ebii-partner-bootstrap-")), path = join(directory, "source.sqlite"), backup = join(directory, "backup.sqlite");
const source = new DatabaseSync(path);
source.exec("CREATE TABLE state(id INTEGER PRIMARY KEY,body TEXT);CREATE TABLE users(id TEXT,password TEXT);CREATE TABLE device_keys(device_id TEXT,hash TEXT);CREATE TABLE sessions(token TEXT);");
source.prepare("INSERT INTO state VALUES(1,?)").run(JSON.stringify(legacy()));
source.exec("INSERT INTO users VALUES('keep-account','keep-salted-hash');INSERT INTO sessions VALUES('keep-session')"); source.close();
const script = fileURLToPath(new URL("./configure-bumdes.mjs", import.meta.url));
let run = spawnSync(process.execPath, [script, "--apply", "--backup", backup], { env: { ...process.env, EBII_DB_PATH: path }, encoding: "utf8" });
check(run.status === 0, "Real SQLite bootstrap CLI succeeds: " + run.stderr);
const after = new DatabaseSync(path), saved = new DatabaseSync(backup);
check(JSON.parse(after.prepare("SELECT body FROM state").get().body).ponds.length === 1, "Corrected state committed atomically");
check(JSON.parse(saved.prepare("SELECT body FROM state").get().body).ponds.length === 3 && readFileSync(backup).length > 0, "Recoverable backup retains all original examples");
check(after.prepare("SELECT password FROM users").get().password === "keep-salted-hash" && after.prepare("SELECT token FROM sessions").get().token === "keep-session", "Accounts/password hashes and sessions unchanged");
after.close(); saved.close();
run = spawnSync(process.execPath, [script, "--apply"], { env: { ...process.env, EBII_DB_PATH: path }, encoding: "utf8" });
check(run.status === 0 && run.stdout.includes("Already configured"), "CLI re-run is non-destructive");

async function call(path, cookie, data, status = 200, method = data ? "POST" : "GET") {
  const response = await fetch(base + path, { method, headers: { ...(cookie ? { cookie } : {}), ...(data ? { "Content-Type": "application/json" } : {}) },
    body: data ? JSON.stringify(data) : undefined, signal: AbortSignal.timeout(15000) });
  const result = await response.json(); assert.equal(response.status, status, JSON.stringify(result)); checks++;
  return { result, cookie: response.headers.get("set-cookie")?.split(";")[0] };
}
const admin = (await call("/api/auth", "", { phoneNumber: "081234560001", password: "Admin123!" })).cookie;
const farmer = (await call("/api/auth", "", { phoneNumber: "081234560002", password: "Budi123!" })).cookie;
const act = async (data, status = 200, cookie = admin) => (await call("/api/operations", cookie, data, status)).result.result;
const tag = Date.now(), state = (await call("/api/operations", admin)).result;
check(state.partners.some((p) => p.name === "BUMDes Amanah") && state.ponds.some((p) => p.id === "pond-001" && p.kind === "kolam"), "New database starts with the actual BUMDes pond");
const company = await act({ action: "partner.save", name: "Company QA " + tag, kind: "company", address: "Isolated QA" });
await act({ action: "partner.save", name: "company qa " + tag, kind: "company" }, 409);
await act({ action: "partner.save", name: "Forbidden", kind: "company" }, 403, farmer);
await act({ action: "partner.save", id: "missing", name: "Missing", kind: "company" }, 404);
await act({ action: "partner.save", name: "Invalid kind", kind: "invalid" }, 400);
const pondInput = { action: "pond.save", partnerId: company.id, name: "Unit 1", kind: "kolam", location: "Isolated QA", userId: "user-002", area: null };
const first = await act(pondInput), second = await act({ ...pondInput, name: "Unit 2", kind: "tambak", area: 0.1 });
await act(pondInput, 409);
await act({ ...pondInput, name: "Unknown partner", partnerId: "missing" }, 400);
await act({ ...pondInput, name: "Invalid unit", kind: "invalid" }, 400);
await act({ ...pondInput, name: "Denied" }, 403, farmer);
const foreign = await act({ action: "partner.save", name: "Private QA " + tag, kind: "other", address: "Private partner" });
const third = await act({ ...pondInput, partnerId: foreign.id, userId: "user-003" });
await act({ ...pondInput, id: first.id, partnerId: foreign.id }, 400);
let own = (await call("/api/operations", farmer)).result;
check(own.partners.some((p) => p.id === company.id) && !own.partners.some((p) => p.id === foreign.id), "Partner metadata is filtered by accessible ponds");
check(own.ponds.some((p) => p.id === first.id) && own.ponds.some((p) => p.id === second.id) && !own.ponds.some((p) => p.id === third.id), "Several ponds in one partner, no cross-partner access");
await act({ action: "reading.manual", pondId: third.id, timestamp: new Date().toISOString(), values: { ph: 7.4 } }, 403, farmer);
await act({ ...pondInput, id: second.id, name: "Unit 2", kind: "tambak", userId: "user-003", area: null });
own = (await call("/api/operations", farmer)).result;
check(!own.ponds.some((p) => p.id === second.id), "Same partner does not grant automatic access to other assigned ponds");
const all = (await call("/api/operations", admin)).result;
check(all.ponds.filter((p) => p.partnerId === company.id).length === 2 && all.partners.some((p) => p.id === foreign.id), "Admin retains full hierarchy");
check(all.ponds.find((p) => p.id === second.id).area === "" && all.ponds.find((p) => p.id === second.id).kind === "tambak", "Optional area clears explicitly and unit type is retained");
await call("/api/auth", farmer, undefined, 200, "DELETE"); await call("/api/auth", admin, undefined, 200, "DELETE");
console.log(`PASS ${checks} partner/pond/bootstrap checks: one-to-many hierarchy, per-pond RBAC, optional area, guarded migration and preserved accounts/history.`);
