import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

const compile = (file) => ts.transpileModule(readFileSync(new URL(file, import.meta.url), "utf8"), {
  compilerOptions: { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022 },
}).outputText;
const moduleUrl = (code) => `data:text/javascript;base64,${Buffer.from(code).toString("base64")}`;
const typesUrl = moduleUrl(compile("../lib/operations-types.ts"));
const code = compile("../lib/sensor-analysis.ts").replace('from "./operations-types"', `from "${typesUrl}"`);
const { sensorSeries, sensorForecast, currentEstimate, matchesForecastActual, historicalValidation, evaluatePairs, defaultAccuracyTolerance, forecastOutcomePair } = await import(moduleUrl(code));
let checks = 0;
const check = (value, label) => { assert(value, label); checks++; };
const equal = (actual, expected, label) => { assert.equal(actual, expected, label); checks++; };
const close = (actual, expected, label) => check(Math.abs(actual - expected) < 1e-8, label);
const epoch = Date.parse("2026-10-13T00:00:00Z"), now = epoch + 60 * 60000;
const iso = (at) => new Date(at).toISOString();
const reading = (minute, values, deviceId = "water-a", pondId = "pond-a") => ({
  id: `${pondId}-${deviceId}-${minute}`, pondId, deviceId, source: deviceId ? "device" : "manual",
  timestamp: iso(epoch + minute * 60000), receivedAt: iso(now), values,
});
const snapshot = (readings, at = now) => ({
  ponds: [{ id: "pond-a", monitoringEnabled: true, phMin: 6.8, phMax: 8.2 }],
  devices: [{ id: "water-a", pondId: "pond-a", enabled: true, lastReceivedAt: iso(at), lastMeasuredAt: iso(at), staleAfterSeconds: 120, offlineAfterSeconds: 600 }],
  readings,
});
const dense = Array.from({ length: 1801 }, (_, i) => reading(i / 30, { ph: 7 + i / 30 * 0.005 }));
const original = JSON.stringify(dense);
let data = snapshot(dense), series = sensorSeries(data, "pond-a", "water-a", "ph", now);
equal(series.rawCount, 1801, "All valid high-frequency measurements contribute to time selection");
check(series.points.length >= 60 && series.points.length <= 62, "Two-second packets become distinct one-minute time points");
check(Date.parse(series.points.at(-1).timestamp) - Date.parse(series.points[0].timestamp) > 58 * 60000, "Full hour retained instead of last 120 packets");
equal(series.reason, undefined, "An hour of high-frequency data is available for analysis");
let result = sensorForecast(series, "ph", 15, now).result;
check(result, "15-minute forecasting works with real-world high-frequency cadence");
equal(result.modelKind, "linear", "A linear signal selects the regression model");
close(result.predicted, 7.375, "Forecast is evaluated at the actual future target timestamp");
close(result.slopePerHour, 0.3, "Slope is expressed per hour");
check(result.mae < result.baselineMae && result.validationCount >= 3, "Horizon-specific historical tests outperform persistence on a linear signal");
equal(result.points.at(-1).timestamp, iso(now + 15 * 60000), "Timeline includes the exact requested target");
equal(result.points.length, 7, "Forecast timeline is bounded");
equal(JSON.stringify(dense), original, "Analysis never mutates or sorts stored input in place");
equal(sensorForecast(series, "ph", 360, now).reason, "validation", "Six-hour forecasts are unavailable with only one hour of history");
for (const horizon of [0, 14, 15.5, 361, NaN]) equal(sensorForecast(series, "ph", horizon, now).reason, "validation", "Invalid horizon rejected: " + horizon);
const estimate = currentEstimate(series, "ph");
check(estimate, "Current estimate is available from preceding history");
close(estimate.predicted, 7.3, "Current estimate targets the latest measurement timestamp");
close(estimate.error, 0, "Current estimate reports actual measurement error");
const changed = { ...series, points: series.points.map((p, i) => i === series.points.length - 1 ? { ...p, value: 9 } : p) };
const changedEstimate = currentEstimate(changed, "ph");
close(changedEstimate.predicted, estimate.predicted, "Latest observed target is excluded from current model training and validation");
close(changedEstimate.error, 1.7, "A surprise target is exposed as error, not fitted away");

const constant = snapshot(Array.from({ length: 61 }, (_, i) => reading(i, { temperature: 28 })));
const constantSeries = sensorSeries(constant, "pond-a", "water-a", "temperature", now);
const constantForecast = sensorForecast(constantSeries, "temperature", 15, now).result;
equal(constantForecast.modelKind, "persistence", "Tied validation errors select the simpler persistence model");
equal(constantForecast.predicted, 28, "Constant measured input stays constant");
equal(constantForecast.mae, 0, "Constant validation error remains zero without a fabricated confidence percentage");
let seed = 42;
const noisy = snapshot(Array.from({ length: 121 }, (_, i) => {
  seed = (1664525 * seed + 1013904223) >>> 0;
  return reading(i / 2, { temperature: 28 + (seed / 2 ** 32 - 0.5) });
}));
const noisyForecast = sensorForecast(sensorSeries(noisy, "pond-a", "water-a", "temperature", now), "temperature", 15, now).result;
check(noisyForecast.mae <= noisyForecast.baselineMae, "Model selection does not claim better error than its measured baseline");
equal(noisyForecast.confidence, undefined, "No invented confidence percentage");

const extendedNow = epoch + 80 * 60000;
const physical = snapshot(Array.from({ length: 81 }, (_, i) => reading(i, { ph: 9 + 0.05 * i })), extendedNow);
const bounded = sensorForecast(sensorSeries(physical, "pond-a", "water-a", "ph", extendedNow), "ph", 30, extendedNow).result;
close(bounded.rawPredicted, 14.5, "Unbounded model result is retained for explanation");
equal(bounded.predicted, 14, "Forecast is bounded only by the physical parameter range");
check(bounded.points.every((p) => p.value <= 14 && p.value >= 0), "Entire forecast timeline respects physical bounds");
check(bounded.predicted > physical.ponds[0].phMax, "Operating thresholds never clamp an unsafe forecast into a normal value");
const fullDayNow = epoch + 24 * 3600000;
const fullDay = snapshot(Array.from({ length: 1441 }, (_, i) => reading(i, { temperature: 20 + i * 0.005 })), fullDayNow);
const fullDaySeries = sensorSeries(fullDay, "pond-a", "water-a", "temperature", fullDayNow);
check(fullDaySeries.points.length <= 241, "A full day has bounded analysis cost");
check(sensorForecast(fullDaySeries, "temperature", 360, fullDayNow).result, "Longer horizons become available when sufficient historical validation exists");

const mixed = snapshot([...dense, ...dense.map((r) => ({ ...r, pondId: "pond-b", values: { ph: 12 } })),
  ...dense.map((r) => ({ ...r, deviceId: "water-b", values: { ph: 13 } })),
  ...dense.map((r) => ({ ...r, deviceId: undefined, source: "manual", values: { ph: 6 } })),
  reading(61, { ph: 14 }), reading(59.5, { ph: NaN }), reading(59.6, { ph: 15 }),
  { ...reading(59.7, { ph: 7 }), timestamp: "invalid" }]);
const isolated = sensorSeries(mixed, "pond-a", "water-a", "ph", now);
equal(isolated.rawCount, dense.length, "Other ponds, sources, future times, nonfinite values, and physical violations are excluded");
close(sensorForecast(isolated, "ph", 15, now).result.predicted, result.predicted, "Foreign data cannot alter a scoped forecast");
const manual = sensorSeries(mixed, "pond-a", "manual", "ph", now);
equal(sensorForecast(manual, "ph", 15, now).result.predicted, 6, "Manual measurements are modeled independently");
const zero = snapshot(Array.from({ length: 61 }, (_, i) => reading(i, { ammonia: 0 })));
equal(sensorForecast(sensorSeries(zero, "pond-a", "water-a", "ammonia", now), "ammonia", 15, now).result.predicted, 0, "Measured zeros survive sampling, fitting, and forecasting");
const signal = snapshot(Array.from({ length: 61 }, (_, i) => reading(i, { signalDbm: -65 })));
equal(sensorForecast(sensorSeries(signal, "pond-a", "water-a", "signalDbm", now), "signalDbm", 15, now).result.predicted, -65, "Negative RSSI retains its exact unit and sign");
equal(sensorSeries(zero, "pond-a", "water-a", "ph", now).reason, "missing", "Missing parameters are not invented");
const stale = sensorSeries(data, "pond-a", "water-a", "ph", now + 121000);
equal(stale.reason, "stale", "Device stale interval is honored for analysis");
equal(sensorForecast(stale, "ph", 15, now + 121000).reason, "stale", "A stale dataset cannot produce a current forecast");
equal(currentEstimate(stale, "ph"), undefined, "Stale readings cannot produce a current estimate");
const partial = snapshot([...dense.filter((r) => Date.parse(r.timestamp) < now - 180000), reading(60, { temperature: 28 })]);
equal(sensorSeries(partial, "pond-a", "water-a", "ph", now).reason, "stale", "A fresh packet for another parameter does not refresh pH");
const disabled = { ...data, devices: [{ ...data.devices[0], enabled: false }] };
const disabledSeries = sensorSeries(disabled, "pond-a", "water-a", "ph", now);
equal(disabledSeries.reason, "disabled", "Disabled devices cannot supply an active model");
check(disabledSeries.points.length > 0, "Disabled device history remains visible as historical data");
equal(sensorSeries({ ...data, ponds: [{ ...data.ponds[0], monitoringEnabled: false }] }, "pond-a", "water-a", "ph", now).reason, "disabled", "Disabled pond monitoring is honored");
const outage = snapshot([...dense.filter((r) => Date.parse(r.timestamp) < now - 20 * 60000), reading(59, { ph: 7.4 }), reading(60, { ph: 7.5 })]);
equal(sensorSeries(outage, "pond-a", "water-a", "ph", now).reason, "samples", "A long outage resets the continuous training segment");
const outageHistory = sensorSeries(outage, "pond-a", "water-a", "ph", now, "longest");
check(outageHistory.points.length > 30 && Date.parse(outageHistory.points.at(-1).timestamp) < now - 19 * 60000, "Historical selection retains the earlier substantial continuous segment after an outage");
equal(outageHistory.reason, "stale", "Historical freshness follows the selected segment rather than a new isolated packet");
check(historicalValidation(outageHistory, "ph", 15)?.validationPairs.length >= 3, "Earlier continuous data still supplies inspectable historical forecast validation");
equal(sensorForecast(outageHistory, "ph", 15, now).reason, "stale", "Historical fallback cannot accidentally enable a fresh forecast");
check(outageHistory.points.every((point, i) => !i || Date.parse(point.timestamp) - Date.parse(outageHistory.points[i - 1].timestamp) <= 10 * 60000), "Historical evaluation never bridges a telemetry outage");
const tied = snapshot([reading(0, { ph: 7 }), reading(1, { ph: 7 }), reading(30, { ph: 8 }), reading(31, { ph: 8 })]);
equal(sensorSeries(tied, "pond-a", "water-a", "ph", now, "longest").points[0].value, 8, "Equal-sized historical segments select the more recent data without choosing by error");
const burst = snapshot(Array.from({ length: 120 }, (_, i) => reading(59 + i / 120, { ph: 7.4 })));
equal(sensorSeries(burst, "pond-a", "water-a", "ph", now).reason, "samples", "A short burst of packets cannot masquerade as a time series");

const run = { pondId: "pond-a", deviceId: "water-a", metric: "ph", createdAt: iso(now), targetAt: iso(now + 15 * 60000), sampleMinutes: 1 };
const actual = (seconds, extra = {}) => ({ ...reading(75 + seconds / 60, { ph: 7.4 }), ...extra });
equal(matchesForecastActual(run, actual(-1)), false, "An observation before target is never counted as the actual outcome");
equal(matchesForecastActual(run, actual(0)), true, "An observation exactly at target is eligible");
equal(matchesForecastActual(run, actual(2)), true, "A measured observation just after target is eligible");
equal(matchesForecastActual(run, actual(61)), false, "Matching respects the sampling tolerance");
equal(matchesForecastActual(run, actual(2, { pondId: "pond-b" })), false, "Actual outcomes never cross pond boundaries");
equal(matchesForecastActual(run, actual(2, { deviceId: "water-b" })), false, "Actual outcomes never cross device boundaries");
equal(matchesForecastActual(run, actual(2, { values: { temperature: 28 } })), false, "Actual outcome must contain the forecast parameter");
equal(matchesForecastActual({ ...run, actualAt: actual(4).timestamp }, actual(2)), true, "A closer post-target observation improves the match");
equal(matchesForecastActual({ ...run, actualAt: actual(1).timestamp }, actual(2)), false, "A worse post-target observation does not replace the match");
equal(matchesForecastActual({ ...run, actualAt: actual(-0.1).timestamp }, actual(2)), true, "A legacy pre-target match is replaced by eligible post-target evidence");

for (const projection of [result, estimate, constantForecast, noisyForecast, bounded]) {
  equal(projection.validationPairs.length, projection.validationCount, "Every validation error has an inspectable test pair");
  const evaluation = evaluatePairs(projection.validationPairs, 0.14);
  close(evaluation.mae, projection.mae, "Stored MAE agrees with inspectable pairs");
  close(evaluation.rmse, projection.rmse, "Stored RMSE agrees with inspectable pairs");
  for (const pair of projection.validationPairs) {
    check(Date.parse(pair.originAt) < Date.parse(pair.targetAt) && Date.parse(pair.originAt) < Date.parse(pair.actualAt), "Training ends strictly before each held-out target");
    check(Number.isFinite(pair.baseline), "Last-value comparison is available for every historical pair");
  }
}
const irregular = { points: Array.from({ length: 81 }, (_, i) => {
  const at = epoch + i * 60000 + (i % 2 ? 10000 : 0);
  return { timestamp: iso(at), value: 7 + (at - epoch) / 60000 * 0.001 };
}), rawCount: 81, sampleMinutes: 1 };
const irregularModel = historicalValidation(irregular, "ph", 15);
equal(irregularModel.modelKind, "linear", "Irregular linear history still chooses its measured best model");
check(irregularModel.rmse > 0, "Nearby actual timestamps do not conceal horizon mismatch error");
for (const pair of irregularModel.validationPairs) close(pair.predicted, 7 + (Date.parse(pair.targetAt) - epoch) / 60000 * 0.001, "Historical predictions target the requested horizon rather than the observed measurement time");
const errors = [{ predicted: 1, actual: 0 }, { predicted: -65, actual: -67 }, { predicted: 0, actual: 0 }];
let evaluation = evaluatePairs(errors, 1);
close(evaluation.mae, 1, "Absolute errors support zero and negative measurements");
close(evaluation.rmse, Math.sqrt(5 / 3), "RMSE squares errors before averaging");
close(evaluation.accuracy, 200 / 3, "Accuracy counts inclusive tolerance hits");
equal(evaluation.hits, 2, "Tolerance boundary is inclusive");
equal(evaluatePairs(errors.slice(0, 2), 1).accuracy, undefined, "Fewer than three pairs never produce a percentage");
for (const tolerance of [undefined, -1, NaN, Infinity]) {
  equal(evaluatePairs(errors, tolerance).accuracy, undefined, "Missing or invalid tolerance prevents a percentage");
  close(evaluatePairs(errors, tolerance).mae, 1, "Invalid tolerance does not hide absolute error");
}
close(evaluatePairs([{ predicted: 7.4, actual: 7.3 }], 0.1).hits, 1, "Floating-point boundary does not reject a matching pH error");
equal(evaluatePairs([{ predicted: NaN, actual: 1 }, { predicted: 1, actual: Infinity }], 1).count, 0, "Nonfinite values cannot inflate the evaluation sample");
equal(evaluatePairs([], 1).mae, undefined, "Empty cohorts have no invented zero error");
equal(defaultAccuracyTolerance({ min: 6.8, max: 8.2 }), 0.14, "Initial pH tolerance is an explicit 10 percent range assumption");
equal(defaultAccuracyTolerance({ min: -70, max: 0 }), 7, "Signal tolerance uses range width rather than a negative percentage error");
for (const limits of [undefined, { min: 1, max: 1 }, { min: 2, max: 1 }, { min: NaN, max: 2 }]) equal(defaultAccuracyTolerance(limits), undefined, "Invalid bounds cannot create an accuracy tolerance");
check(historicalValidation(stale, "ph", 15)?.validationPairs.length >= 3, "Stale history remains usable for clearly retrospective evaluation");
check(historicalValidation(disabledSeries, "ph")?.validationPairs.length >= 3, "Disabled sources retain historical one-step evaluation");
equal(historicalValidation(stale, "ph", 360), undefined, "Historical evaluation cannot fabricate unsupported horizons");
const outcome = { ...run, predicted: 7.5, actual: 7.4, actualAt: actual(2).timestamp };
check(forecastOutcomePair(outcome), "Valid post-target evidence is available for actual evaluation");
for (const extra of [{ actualAt: actual(-1).timestamp }, { actualAt: actual(61).timestamp }, { actual: undefined }, { predicted: NaN }, { sampleMinutes: NaN }, { actualAt: "invalid" }, { targetAt: run.createdAt }]) equal(forecastOutcomePair({ ...outcome, ...extra }), undefined, "Invalid or legacy pre-target results do not count as actual accuracy");
const provisionalRows = dense.map((reading) => ({ ...reading, values: { ammonia: 0.002 }, nitrogen: { temporary: true, ammoniaForm: "nh3" } }));
equal(sensorSeries(snapshot(provisionalRows), "pond-a", "water-a", "ammonia", now).reason, "temporary", "Temporary reference blocks a measured ammonia forecast");
equal(sensorSeries(snapshot(provisionalRows), "pond-a", "water-a", "ammonia", now, "longest").rawCount, 0, "Temporary reference is excluded from training and validation");
equal(matchesForecastActual({ ...run, metric: "ammonia" }, { ...actual(2), values: { ammonia: 0.002 }, nitrogen: { temporary: true } }), false, "Temporary ammonia cannot count as actual forecast verification");
const changedScale = snapshot(dense.map((reading) => ({ ...reading, values: { nitrite: 0.1 } })));
changedScale.devices[0].nitrogen = { updatedAt: iso(now - 5 * 60000) };
check(sensorSeries(changedScale, "pond-a", "water-a", "nitrite", now).rawCount < 160, "Forecast history does not mix the old and new nitrogen calibration scales");
changedScale.devices[0].calibration = { nitrite: { at: iso(epoch), scale: 0.1, offset: 0 } };
equal(sensorSeries(changedScale, "pond-a", "water-a", "nitrite", now).rawCount, dense.length, "Ammonia verification preserves history on the unchanged nitrite scale");
console.log(`PASS ${checks} analysis assertions: high-frequency history, no target leakage, chronological validation, model selection, clipping, gaps, scope, freshness, and actual matching.`);
