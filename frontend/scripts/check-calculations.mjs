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
const { energySummary, cycleSummary, deviceHealth, latestMetricReading, dashboardMetricStatus, dashboardSourceStatus, DASHBOARD_QUALITY_METRICS, DASHBOARD_SENSOR_METRICS, METRICS } = await import(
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
equal(DASHBOARD_QUALITY_METRICS.join(","), "temperature,ph,ammonia,nitrate,nitrite,do,salinity",
  "Dashboard contains all seven water parameters");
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
equal(DASHBOARD_SENSOR_METRICS.join(","), "signalDbm,temperature,ph,ammonia,nitrate,nitrite,do,salinity", "Eight measured fields in exact display order");
equal(METRICS.signalDbm.unit, "dBm", "RSSI is explicitly dBm");
equal(METRICS.signalStrength.unit, "%", "Legacy percentage readings retain their unit");
equal(latestMetricReading([sample(5, { signalStrength: 87 })], "pond-a", "water-a", "signalDbm"), undefined, "Percentage is never relabelled or guessed as dBm");
equal(latestMetricReading([sample(5, { signalDbm: -65 })], "pond-a", "water-a", "signalDbm")?.values.signalDbm, -65, "Negative dBm is retained exactly");
equal(dashboardSourceStatus({ ...view, readings: [] }, "pond-a", "water-a"), "Belum ada data", "Unmeasured pond is not safe");
equal(dashboardSourceStatus(view, "pond-a", "water-a"), "Data belum lengkap", "Partial quality data is not all-normal");
const complete = { ...view, ponds: [{ ...view.ponds[0], doMin: 4, doMax: 12, qualityLimits: { ammonia: { min: 0, max: 0.5 }, nitrate: { min: 0, max: 50 }, nitrite: { min: 0, max: 0.5 }, salinity: { min: 10, max: 25 } } }],
  readings: [sample(5, { temperature: 28, ph: 7.4, ammonia: 0, nitrate: 15, nitrite: 0.08, signalDbm: -65, do: 6.2, salinity: 15 })] };
equal(dashboardSourceStatus(complete, "pond-a", "water-a"), "Normal", "Complete fresh in-range quality data is normal");
equal(dashboardSourceStatus(complete, "pond-a", "water-a", epoch + 9 * 60000), "Data lama", "Stale data cannot produce a normal overall status");
equal(dashboardSourceStatus({ ...complete, readings: [sample(5, { ...complete.readings[0].values, ph: 9 })] }, "pond-a", "water-a"), "Perlu perhatian", "Out-of-range measured water is flagged");
equal(dashboardMetricStatus(complete, "pond-a", "water-a", "salinity"), "Normal", "Salinity uses configured ppt bounds");
equal(dashboardSourceStatus({ ...complete, readings: [sample(5, { ...complete.readings[0].values, do: 2 })] }, "pond-a", "water-a"), "Perlu perhatian", "Low DO is included in overall water status");
equal(dashboardSourceStatus({ ...complete, readings: [sample(5, { ...complete.readings[0].values, salinity: 30 })] }, "pond-a", "water-a"), "Perlu perhatian", "Salinity violation is included in overall status");
equal(METRICS.salinity.unit, "ppt", "Salinity is never mislabeled as percent or PSU");
const signalLimits = { ...complete, ponds: [{ ...complete.ponds[0], qualityLimits: { ...complete.ponds[0].qualityLimits, signalDbm: { min: -85, max: -30 } } }] };
for (const [value, expected] of [[-90, "Danger"], [-85, "Normal"], [-65, "Normal"], [-30, "Normal"], [-20, "Danger"]]) {
  const measured = { ...signalLimits, readings: [sample(5, { ...complete.readings[0].values, signalDbm: value })] };
  equal(dashboardMetricStatus(measured, "pond-a", "water-a", "signalDbm"), expected, "Signal dBm uses configured inclusive bounds: " + value);
  equal(dashboardSourceStatus(measured, "pond-a", "water-a"), "Normal", "Signal quality does not alter the seven-parameter water quality status");
}
equal(dashboardMetricStatus(complete, "pond-a", "water-a", "signalDbm"), "Belum ada batas", "Signal without configured limits stays unknown");
equal(dashboardMetricStatus(signalLimits, "pond-a", "water-a", "signalDbm", epoch + 9 * 60000), "Data lama", "Configured signal limits do not turn stale RSSI into a current normal condition");
const combined = { ...device, pondId: "p", kind: "water" };
const combinedRows = [reading(0, 125.5), reading(1, 125.6)].map((r) => ({ ...r, pondId: "p" }));
close(energySummary(combinedRows, [combined], epoch, epoch + 3600000).kwh, 0.1, "A water logger with a real cumulative meter contributes to the report");
equal(energySummary([combinedRows[0]], [combined], epoch, epoch + 3600000).coveredHours, 0, "A single meter reading is not consumption evidence");
equal(energySummary(combinedRows.map((r) => ({ ...r, pondId: "other" })), [combined], epoch, epoch + 3600000).kwh, 0, "Meter readings never cross pond boundaries");
const utils = ts.transpileModule(readFileSync(new URL("../lib/utils.ts", import.meta.url), "utf8"), {
  compilerOptions: { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022 },
});
const { formatMetricValue, calibrateValue, formatDashboardTimestamp } = await import(`data:text/javascript;base64,${Buffer.from(utils.outputText).toString("base64")}`);
equal(formatDashboardTimestamp("2026-11-11T18:42:30.000Z"), "12 Nov 2026, 01.42:30 WIB", "Dashboard time includes seconds and the WIB date boundary");
equal(formatDashboardTimestamp("2026-11-11T17:00:05.000Z"), "12 Nov 2026, 00.00:05 WIB", "Dashboard pads midnight and seconds");
equal(formatDashboardTimestamp(undefined), "Belum ada", "Missing dashboard timestamps retain their placeholder");
equal(calibrateValue(0.4, 0.1, 0), 0.04, "Nitrite calibration does not cross an exact threshold through binary noise");
equal(calibrateValue(0.1, 0.1, 0), 0.01, "Nitrite calibration preserves the intended decimal scale");
equal(calibrateValue(0.00456789, 1, 0), 0.00456789, "Calibration retains long sensor decimals");
equal(calibrateValue(0.000000002, 0.1, 0.000000001), 0.0000000012, "Calibration handles scientific notation and a small offset");
equal(calibrateValue(0.1, 1, -0.03), 0.07, "Calibration supports negative offsets without truncation");
for (const metric of ["ammonia", "nitrite", "nitrate", "ph", "temperature"]) {
  equal(formatMetricValue(0, metric), "0,00", `${metric} retains both zero decimals`);
  equal(formatMetricValue(30, metric), "30,00", `${metric} pads whole readings`);
  equal(formatMetricValue(6.937, metric), "6,937", `${metric} preserves extra received decimals`);
}
equal(formatMetricValue(0.1, "nitrite"), "0,10", "Nitrite pads the second decimal");
equal(formatMetricValue(6.93, "ph"), "6,93", "pH preserves its second decimal");
equal(formatMetricValue(6.93, "ph", 5, "en-GB"), "6.93", "Baseline retains its selected locale");
equal(formatMetricValue(0.00321, "ammoniaUnionized", 5), "0,00321", "Derived NH3 retains its separate precision");
equal(formatMetricValue(125.123456, "energy", 6), "125,123456", "Energy retains its requested precision");
equal(formatMetricValue(-65, "signalDbm"), "-65", "RSSI retains its existing format");
equal(formatMetricValue(undefined, "ph"), "Belum tersedia", "Missing readings stay unavailable");
equal(formatMetricValue(null, "temperature"), "Belum tersedia", "Null readings stay unavailable");
equal(formatMetricValue(0.002, "ammonia"), "0,002", "Three-decimal ammonia is visible");
equal(formatMetricValue(0.0000021, "ammonia"), "0,0000021", "Small ammonia values are not rounded to zero");
equal(formatMetricValue(0.1 * 0.1, "nitrite"), "0,01", "Calibration multiplication does not expose binary floating-point noise");
const nitrogenCode = ts.transpileModule(readFileSync(new URL("../lib/nitrogen.ts", import.meta.url), "utf8"), {
  compilerOptions: { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022 },
}).outputText;
const { nitrogenValues } = await import(`data:text/javascript;base64,${Buffer.from(nitrogenCode).toString("base64")}`);
const chemistry = { values: { nitrate: 4, nitrite: 0.01, ammonia: 0.002, temperature: 30, ph: 7.4, salinity: 0 }, nitrogen: { ammoniaForm: "nh3" } };
const converted = nitrogenValues(chemistry);
close(converted.nitrateN, 4 * 14 / 62, "NO3 becomes nitrate nitrogen");
close(converted.nitriteN, 0.01 * 14 / 46, "NO2 becomes nitrite nitrogen");
close(converted.nh3N, 0.002 * 14 / 17, "NH3 mass becomes unionized ammonia nitrogen");
close(converted.tan * converted.fraction, converted.nh3N, "TAN and unionized ammonia use the same nitrogen basis");
const totalInput = nitrogenValues({ ...chemistry, values: { ...chemistry.values, ammonia: converted.tan }, nitrogen: { ammoniaForm: "tan" } });
close(totalInput.nh3, 0.002, "TAN conversion round-trips to free NH3");
equal(nitrogenValues({ values: chemistry.values }).tan, undefined, "Unknown chemical form cannot invent TAN");
equal(nitrogenValues({ ...chemistry, values: { ammonia: 0.002 } }).tan, undefined, "Missing same-packet pH or temperature cannot produce TAN");
const salineChemistry = { ...chemistry, values: { ...chemistry.values, salinity: 20, ph: 8.3, temperature: 18.5 } };
const saline = nitrogenValues(salineChemistry);
close(saline.fraction, 1 / (1 + 10 ** (0.0901821 + 2729.92 / (273.2 + 18.5) + (0.1552 - 0.0003142 * 18.5) * (19.9273 * 20 / (1000 - 1.005109 * 20)) - 8.3)), "Salinity correction matches Florida DEP Appendix III");
equal(nitrogenValues({ ...salineChemistry, values: { ...salineChemistry.values, ph: 7 } }).tan, undefined, "Saline calculations stay within method validity");
equal(nitrogenValues({ ...chemistry, values: { ...chemistry.values, salinity: undefined } }).assumedFreshwater, true, "Missing salinity is an explicit freshwater assumption");
const provisional = { ...complete, readings: complete.readings.map((reading) => ({ ...reading, nitrogen: { temporary: true, ammoniaForm: "nh3" } })) };
equal(dashboardMetricStatus(provisional, "pond-a", "water-a", "ammonia"), "Nilai sementara", "A temporary reference cannot produce a measured normal status");
const verified = { ...provisional, readings: provisional.readings.map((reading) => ({ ...reading, values: { ...reading.values, ammonia: 0.002 }, nitrogen: { ...reading.nitrogen, verified: true } })) };
equal(dashboardMetricStatus(verified, "pond-a", "water-a", "ammonia"), "Normal", "A water-tested ammonia reference is evaluated against the pond threshold");
const dangerous = { ...verified, readings: verified.readings.map((reading) => ({ ...reading, values: { ...reading.values, ammonia: 100 } })) };
equal(dashboardMetricStatus(dangerous, "pond-a", "water-a", "ammonia"), "Danger", "A verified ammonia reference can show danger above the threshold");
console.log(`PASS ${checks} calculation and display assertions: energy, biomass, costs, dBm compatibility, source-isolated dashboard status, and sensor decimal precision.`);
