import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
// Compile the same pure helpers used by the dashboard, without writing generated files.
const source = readFileSync(
  new URL("../lib/operations-types.ts", import.meta.url),
  "utf8",
);
const { outputText } = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.ES2022,
    target: ts.ScriptTarget.ES2022,
  },
});
const { energySummary, cycleSummary, deviceHealth, latestMetricReading, dashboardMetricStatus, DASHBOARD_QUALITY_METRICS } = await import(
  `data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`
);
let checks = 0;
const equal = (actual, expected, message) => {
  assert.equal(actual, expected, message);
  checks++;
};
const close = (actual, expected, message) => {
  assert(Math.abs(actual - expected) < 1e-10, message);
  checks++;
};
const epoch = Date.parse("2026-10-04T00:00:00Z");
const device = {
  id: "a",
  name: "A",
  kind: "aerator",
  enabled: true,
  baselineW: 100,
  offlineAfterSeconds: 4000,
  staleAfterSeconds: 120,
};
const reading = (hour, energy, id = "a", running = true) => ({
  deviceId: id,
  source: "device",
  timestamp: new Date(epoch + hour * 3600000).toISOString(),
  values: { energy },
  running,
});
let result = energySummary(
  [reading(2, 10.2), reading(0, 10), reading(1, 10.1)],
  [device],
  epoch,
  epoch + 2 * 3600000,
);
close(result.kwh, 0.2, "Cumulative readings are subtracted, not summed");
close(result.baselineKwh, 0.2, "Baseline uses matching covered intervals");
equal(result.runHours, 2, "Continuous running intervals counted");
equal(result.coveredHours, 2, "Meter coverage counted");
result = energySummary(
  [reading(0, 10), reading(1, 10.1), reading(2, 0), reading(3, 0.1)],
  [device],
  epoch,
  epoch + 3 * 3600000,
);
close(result.kwh, 0.2, "Counter resets do not invent consumption");
equal(result.resets, 1, "Reset is surfaced");
equal(result.coveredHours, 2, "Reset interval excluded from comparison");
result = energySummary(
  [reading(0, 10), reading(1, 10.1), reading(2, 10.2)],
  [device],
  epoch + 1800000,
  epoch + 7200000,
);
close(result.kwh, 0.1, "Unknown period boundary not prorated");
result = energySummary(
  [reading(0, 10), reading(2, 10.2)],
  [device],
  epoch,
  epoch + 7200000,
);
equal(result.runHours, 0, "Offline gap not counted as proven runtime");
close(result.kwh, 0.2, "Meter still records energy across telemetry gap");
equal(
  energySummary(
    [reading(0, 10), reading(1, 10.1, "other")],
    [device],
    epoch,
    epoch + 7200000,
  ).kwh,
  0,
  "Never join separate devices",
);
equal(
  energySummary(
    [{ ...reading(0, 10), source: "manual" }, reading(1, 10.1)],
    [device],
    epoch,
    epoch + 7200000,
  ).kwh,
  0,
  "Manual values not treated as a connected meter",
);
equal(
  deviceHealth(device, epoch),
  "waiting",
  "No telemetry means waiting, not online",
);
equal(
  deviceHealth({ ...device, enabled: false }, epoch),
  "disabled",
  "Disabled device is not an outage",
);
const cycle = {
  id: "c",
  stockedCount: 1000,
  initialBiomassKg: 10,
  status: "active",
};
const journal = (kind, quantity, cost = 0) => ({
  cycleId: "c",
  kind,
  quantity,
  cost,
  timestamp: "2026-10-04T00:00:00Z",
});
let summary = cycleSummary(cycle, [
  journal("feed", 10, 10000),
  journal("mortality", 50),
  journal("sampling", 20),
]);
equal(summary.currentBiomassKg, 19, "Sampling grams converted to kilograms");
equal(
  summary.estimatedSurvivalPct,
  95,
  "Survival is a mortality-based estimate",
);
close(
  summary.fcr,
  10 / 9,
  "Active FCR uses biomass gain, not standing biomass",
);
equal(summary.recordedCost, 10000, "Recorded costs counted");
equal(
  cycleSummary(cycle, [journal("feed", 10)]).fcr,
  null,
  "Missing biomass does not generate FCR",
);
equal(
  cycleSummary(cycle, [
    journal("feed", 10),
    journal("sampling", 20),
    journal("harvest", 2),
  ]).fcr,
  null,
  "Partial harvest without remaining count does not fabricate biomass",
);
close(
  cycleSummary({ ...cycle, status: "closed" }, [
    journal("feed", 100),
    journal("harvest", 100),
  ]).fcr,
  100 / 90,
  "Closed FCR uses total harvest gain",
);
equal(
  cycleSummary({ ...cycle, status: "closed" }, [
    journal("feed", 100),
    journal("harvest", 5),
  ]).fcr,
  null,
  "Nonpositive gain cannot generate meaningful FCR",
);
const sample = (minute, values, deviceId = "water-a", pondId = "pond-a") => ({
  pondId, deviceId, timestamp: new Date(epoch + minute * 60000).toISOString(), values,
});
const samples = [sample(3, { ph: 7.8 }), sample(1, { ph: 7.2 }),
  sample(5, { temperature: 29 }), sample(9, { ph: 9 }, "water-b"),
  sample(10, { ph: 10 }, "water-a", "pond-b"), sample(8, { ph: 6 }, null)];
equal(latestMetricReading(samples, "pond-a", "water-a", "ph")?.values.ph, 7.8,
  "Dashboard selects latest measured parameter, not packet order or partial packet");
equal(latestMetricReading(samples, "pond-a", "water-a", "temperature")?.values.temperature, 29,
  "Each parameter keeps its own measurement timestamp");
equal(latestMetricReading(samples, "pond-a", "manual", "ph")?.values.ph, 6,
  "Manual readings remain separate from device data");
equal(latestMetricReading(samples, "pond-a", "water-a", "ammonia"), undefined,
  "Absent measurements remain unavailable rather than zero");
equal(latestMetricReading([sample(3, { ammonia: 0 })], "pond-a", "water-a", "ammonia")?.values.ammonia, 0,
  "A real zero remains a valid measurement");
equal(latestMetricReading([sample(3, { ph: NaN }), { ...sample(4, { ph: 7 }), timestamp: "invalid" }],
  "pond-a", "water-a", "ph"), undefined, "Nonfinite values and invalid timestamps are ignored");
equal(samples[0].values.ph, 7.8, "Dashboard selection does not mutate history");
equal(DASHBOARD_QUALITY_METRICS.join(","), "temperature,ph,ammonia,nitrate,nitrite",
  "Dashboard contains the five agreed water parameters");
const view = {
  now: new Date(epoch + 5 * 60000).toISOString(),
  ponds: [{ id: "pond-a", phMin: 6.8, phMax: 8.2, temperatureMin: 26, temperatureMax: 32 }],
  devices: [{ ...device, id: "water-a", pondId: "pond-a", kind: "water",
    lastMeasuredAt: new Date(epoch + 5 * 60000).toISOString(),
    lastReceivedAt: new Date(epoch + 5 * 60000).toISOString() }],
  readings: samples,
};
equal(dashboardMetricStatus(view, "pond-a", "water-a", "ph"), "Normal", "Legacy cards use configured bounds and latest measured parameter");
equal(dashboardMetricStatus(view, "pond-a", "water-a", "ammonia"), "Belum ada data", "Missing measurements never appear healthy");
equal(dashboardMetricStatus(view, "pond-a", "water-a", "ph", epoch + 8 * 60000), "Data lama", "Stale parameter remains stale even when another parameter has a newer packet");
equal(dashboardMetricStatus(view, "pond-a", "manual", "ph", epoch + 9 * 60000), "Danger", "Manual measurement is evaluated separately");
equal(dashboardMetricStatus({ ...view, readings: [sample(5, { ammonia: 0 })] }, "pond-a", "water-a", "ammonia"), "Belum ada batas", "A measured zero without configured chemical bounds is not a fabricated normal status");
equal(dashboardMetricStatus({ ...view, devices: [{ ...view.devices[0], enabled: false }] }, "pond-a", "water-a", "temperature"), "Data lama", "Disabled source cannot supply current healthy readings");
equal(dashboardMetricStatus(view, "missing-pond", "water-a", "ph"), "Belum ada data", "Missing assigned pond stays unavailable");
console.log(`PASS ${checks} calculation assertions: energy, biomass, costs, and source-isolated dashboard readings.`);
