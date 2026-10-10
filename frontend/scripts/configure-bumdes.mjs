import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { chmodSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

// Explicit, guarded data correction; application startup never deletes example ponds.
export function configureBumdes(state) {
  const id = "partner-bumdes-amanah";
  if (state.partners?.some((p) => p.id === id) &&
      state.ponds.some((p) => p.id === "pond-001" && p.partnerId === id && p.kind === "kolam")) return false;
  assert(!state.partners?.length, "Existing partners found; review manually instead of replacing partner data.");
  const expected = new Map([["pond-001", "Tambak Sekuro A"], ["pond-002", "Tambak Sekuro B"], ["pond-003", "Tambak Sekuro C"]]);
  assert(state.ponds.length === 3 && state.ponds.every((p) => expected.get(p.id) === p.name && !p.partnerId),
    "Only the three unchanged legacy example pond identities may be corrected automatically.");
  // Refuse even a single operational record: names/ownership need individual review then.
  for (const key of ["devices", "readings", "alarms", "cycles", "journals", "maintenance", "aiRuns", "notifications"])
    assert(Array.isArray(state[key]) && state[key].length === 0, `Existing ${key} found; no data was changed.`);
  assert(Object.keys(state.violations ?? {}).length === 0, "Existing violation state requires review.");
  const address = "Desa Pecangaan Kulon, Kabupaten Jepara, Jawa Tengah";
  state.partners = [{ id, name: "BUMDes Amanah", kind: "bumdes", address, createdAt: new Date().toISOString() }];
  const pond = state.ponds.find((p) => p.id === "pond-001");
  // Keep the original pond ID, responsible account, threshold settings and creation time.
  Object.assign(pond, { partnerId: id, kind: "kolam", name: "Kolam 1", location: address, area: "" });
  state.ponds = [pond];
  return true;
}

async function main() {
  assert(process.env.EBII_DB_PATH, "Set EBII_DB_PATH explicitly; no implicit production database.");
  assert(existsSync(process.env.EBII_DB_PATH), "Database must already exist; no new database is created by this correction.");
  const database = new DatabaseSync(resolve(process.env.EBII_DB_PATH));
  try {
    database.exec("PRAGMA busy_timeout=5000");
    const original = JSON.parse(database.prepare("SELECT body FROM state WHERE id=1").get().body);
    const preview = structuredClone(original);
    if (!configureBumdes(preview)) { console.log("Already configured; no database changes."); return; }
    assert(database.prepare("SELECT count(*) AS n FROM device_keys").get().n === 0, "Existing device keys require review.");
    const tables = new Set(database.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map((r) => r.name));
    for (const table of ["brush_status", "brush_commands"])
      if (tables.has(table)) assert(database.prepare(`SELECT count(*) AS n FROM ${table}`).get().n === 0, "Existing brush records require review.");
    if (!process.argv.includes("--apply")) {
      console.log("DRY RUN: 1 partner BUMDes Amanah; keep pond-001 as Kolam 1; remove only empty examples pond-002 and pond-003. Accounts and all operational tables are unchanged.");
      return;
    }
    const backupIndex = process.argv.indexOf("--backup");
    assert(backupIndex > 0 && process.argv[backupIndex + 1], "--apply requires --backup PATH (a new file).");
    const backupPath = resolve(process.argv[backupIndex + 1]);
    assert(backupPath !== resolve(process.env.EBII_DB_PATH), "Backup must not overwrite the source database.");
    database.prepare("VACUUM INTO ?").run(backupPath);
    chmodSync(backupPath, 0o600);
    database.exec("BEGIN IMMEDIATE");
    try {
      const current = JSON.parse(database.prepare("SELECT body FROM state WHERE id=1").get().body);
      assert(JSON.stringify(current) === JSON.stringify(original), "State changed during backup; retry after reviewing the new state.");
      assert(configureBumdes(current));
      database.prepare("UPDATE state SET body=? WHERE id=1").run(JSON.stringify(current));
      database.exec("COMMIT");
    } catch (error) { database.exec("ROLLBACK"); throw error; }
    console.log("APPLIED: BUMDes Amanah owns Kolam 1 (pond-001). Removed two empty example ponds; recoverable from " + backupPath + ". No accounts, device credentials, telemetry, or brush records were changed.");
  } finally { database.close(); }
}
if (process.argv[1] === "-" || (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)))
  await main();
