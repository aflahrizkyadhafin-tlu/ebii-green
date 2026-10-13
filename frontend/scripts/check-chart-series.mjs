import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
const compiled = ts.transpileModule(readFileSync(new URL("../lib/chart-series.ts", import.meta.url), "utf8"), {
  compilerOptions: { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022 },
}).outputText;
const { chartSeries } = await import(`data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`);
let checks = 0;
const check = (value, message) => { assert(value, message); checks++; };
const epoch = Date.parse("2026-10-12T00:00:00Z");
const rows = Array.from({ length: 50000 }, (_, i) => ({ id: String(i), pondId: "p", deviceId: "d",
  timestamp: new Date(epoch + i * 86400000 / 49999).toISOString(), values: { ph: 7 + i % 5 * 0.01, ammonia: 0, signalDbm: -65 } }));
rows[12000].values.ph = 2; rows[34000].values.ph = 13;
const input = rows.slice().reverse(), saved = JSON.stringify(input);
const history = chartSeries(input, "p", "d", "ph", "history");
check(history.rawCount === 50000, "All selected-period measurements contribute");
check(history.rows.length <= 400, "Large periods have bounded chart geometry");
check(history.rows[0] === rows[0] && history.rows.at(-1) === rows.at(-1), "The complete day remains visible at both ends");
check(history.rows.includes(rows[12000]) && history.rows.includes(rows[34000]), "True low and high sensor excursions survive sampling");
check(history.rows.every((row, i) => !i || row.timestamp >= history.rows[i - 1].timestamp), "Selected original points are chronologically ordered");
check(JSON.stringify(input) === saved, "Sampling never mutates stored measurements");
const realtime = chartSeries(input, "p", "d", "ph", "realtime");
check(realtime.rows.length === 200 && realtime.rows[0] === rows[49800] && realtime.rows.at(-1) === rows.at(-1), "Realtime independently retains the latest 200 readings");
for (const count of [0, 1, 2, 200, 400]) check(chartSeries(rows.slice(0, count), "p", "d", "ph", "history").rows.length === count, "Small histories retain all original points: " + count);
const mixed = [...rows.slice(0, 10), { ...rows[0], pondId: "other" }, { ...rows[0], deviceId: "other" },
  { ...rows[0], timestamp: "invalid" }, { ...rows[0], values: { ph: NaN } }, { ...rows[0], values: {} }, { ...rows[0], deviceId: undefined }];
check(chartSeries(mixed, "p", "d", "ph", "history").rawCount === 10, "Foreign ponds, sources, invalid times, and missing measurements are excluded");
check(chartSeries(mixed, "p", "manual", "ph", "history").rawCount === 1, "Manual data remains isolated");
for (const metric of ["ammonia", "signalDbm"]) check(chartSeries(rows, "p", "d", metric, "history").rows.every((row) => row.values[metric] === rows[0].values[metric]), "Zeros and negative dBm remain real values: " + metric);
const duplicateTimes = rows.map((row) => ({ ...row, timestamp: rows[0].timestamp }));
check(chartSeries(duplicateTimes, "p", "d", "ph", "history").rows.length <= 400, "Duplicate timestamps remain bounded without invalid buckets");
console.log(`PASS ${checks} chart assertions: full-period coverage, bounded points, original extrema, realtime, source isolation, and immutable data.`);
