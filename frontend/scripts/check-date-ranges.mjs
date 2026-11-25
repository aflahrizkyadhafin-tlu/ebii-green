import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
async function load(path) {
  const { outputText } = ts.transpileModule(readFileSync(new URL(path, import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022 },
  });
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`);
}
const { resolveDateRange } = await load("../lib/date-range.ts");
const { canAccessPond } = await load("../lib/pond-access.ts");
let checks = 0;
function equal(actual, expected, label) { assert.equal(actual, expected, label); checks++; }
const now = "2026-10-10T09:00:00Z";
const range = resolveDateRange(now, { period: "custom", start: "2026-10-01", end: "2026-10-02" });
equal(range.valid, true, "Custom date range is valid");
equal(new Date(range.from).toISOString(), "2026-09-30T17:00:00.000Z", "Start is midnight WIB");
equal(new Date(range.to).toISOString(), "2026-10-02T16:59:59.999Z", "End includes the entire final WIB day");
for (const [timestamp, expected] of [["2026-09-30T16:59:59.999Z", false], ["2026-09-30T17:00:00Z", true],
  ["2026-10-02T16:59:59.999Z", true], ["2026-10-02T17:00:00Z", false], ["invalid", false]])
  equal(range.contains(timestamp), expected, "Inclusive date boundary " + timestamp);
for (const [start, end] of [["", "2026-10-01"], ["2026-10-01", ""], ["2026-10-02", "2026-10-01"],
  ["2026-02-30", "2026-03-02"], ["2025-02-29", "2026-03-02"], ["2026-13-01", "2026-10-01"]]) {
  const invalid = resolveDateRange(now, { period: "custom", start, end });
  equal(invalid.valid, false, "Invalid dates rejected");
  equal(invalid.contains(now), false, "Invalid range cannot expose unfiltered records");
}
equal(resolveDateRange(now, { period: "custom", start: "2024-02-29", end: "2024-02-29" }).valid, true, "Leap day valid");
for (const hours of [24, 168, 720, 2160, 8760]) {
  const preset = resolveDateRange(now, { period: String(hours), start: "", end: "" });
  equal(preset.to - preset.from, hours * 3600000, "Preset duration");
}
equal(resolveDateRange(now, { period: "all", start: "", end: "" }).contains("2027-01-01T00:00:00Z"), true, "All time includes planned maintenance");
const timed = resolveDateRange(now, { period: "custom", start: "2026-10-01", end: "2026-10-01", startTime: "10:30", endTime: "11:45" });
equal(timed.valid, true, "Custom time range is valid");
equal(new Date(timed.from).toISOString(), "2026-10-01T03:30:00.000Z", "Start time is interpreted in WIB, not browser time");
equal(new Date(timed.to).toISOString(), "2026-10-01T04:45:59.999Z", "End includes the entire selected minute");
for (const [timestamp, expected] of [["2026-10-01T03:29:59.999Z", false], ["2026-10-01T03:30:00.000Z", true],
  ["2026-10-01T04:45:00.000Z", true], ["2026-10-01T04:45:59.999Z", true], ["2026-10-01T04:46:00.000Z", false]])
  equal(timed.contains(timestamp), expected, "Inclusive minute boundary " + timestamp);
for (const [startTime, endTime] of [["", "12:00"], ["12:00", ""], ["24:00", "23:59"], ["12:60", "13:00"],
  ["9:00", "10:00"], ["12:00:30", "13:00"], ["12:01", "12:00"], [undefined, "12:00"], ["12:00", undefined]]) {
  const invalid = resolveDateRange(now, { period: "custom", start: "2026-10-01", end: "2026-10-01", startTime, endTime });
  equal(invalid.valid, false, "Incomplete, reversed or malformed times are rejected");
  equal(invalid.contains(now), false, "Invalid time range never exposes all data");
}
const minute = resolveDateRange(now, { period: "custom", start: "2026-10-01", end: "2026-10-01", startTime: "12:00", endTime: "12:00" });
equal(minute.to - minute.from, 59999, "Equal start and end times select one inclusive minute");
const overnight = resolveDateRange(now, { period: "custom", start: "2026-10-01", end: "2026-10-02", startTime: "23:45", endTime: "00:15" });
equal(overnight.valid, true, "Two dates permit a time range across midnight");
equal(overnight.to - overnight.from, 31 * 60000 - 1, "Cross-midnight duration includes the final minute");
const fullTimed = resolveDateRange(now, { period: "custom", start: "2026-10-01", end: "2026-10-02", startTime: "00:00", endTime: "23:59" });
equal(fullTimed.from, range.from, "Default timed start preserves original full-day behavior");
equal(fullTimed.to, range.to, "Default timed end preserves original full-day behavior");
equal(resolveDateRange(now, { period: "24", start: "", end: "", startTime: "", endTime: "" }).valid, true, "Presets do not depend on custom time fields");
const farmer = { id: "a", role: "petambak", status: "Aktif", partnerId: "partner-a" };
equal(canAccessPond(farmer, { userId: "b", partnerId: "partner-a" }), true, "Partner account shares its partner's ponds");
equal(canAccessPond(farmer, { userId: "a", partnerId: "partner-b" }), false, "Explicit partner overrides legacy ownership");
equal(canAccessPond({ ...farmer, partnerId: undefined }, { userId: "a", partnerId: "partner-b" }), true, "Legacy assignment preserved");
equal(canAccessPond({ ...farmer, status: "Nonaktif" }, { userId: "a", partnerId: "partner-a" }), false, "Inactive account denied");
equal(canAccessPond({ ...farmer, deletedAt: now }, { userId: "a", partnerId: "partner-a" }), false, "Deleted account denied");
equal(canAccessPond({ ...farmer, role: "tamu" }, { userId: "a", partnerId: "partner-a" }), false, "Guest denied");
equal(canAccessPond({ ...farmer, role: "admin" }, { userId: "b", partnerId: "partner-b" }), true, "Admin sees all partners");
console.log(`PASS ${checks} date-range and partner-access assertions.`);
