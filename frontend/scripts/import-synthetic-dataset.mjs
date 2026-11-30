import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, resolve } from "node:path";
import { gzipSync } from "node:zlib";
import pg from "pg";
import XLSX from "xlsx";

const { Pool } = pg;
const DAY_MS = 86_400_000;

function parseArgs(argv) {
  let file = "../Dataset SINTETIS EBII Nila - 1 Tahun (2025-2026).xlsx";
  let noShift = false;
  let exportBaselineSrc = "";
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--file" && argv[i + 1]) file = argv[++i];
    else if (argv[i] === "--no-shift") noShift = true;
    else if (argv[i] === "--export-baseline-src" && argv[i + 1]) exportBaselineSrc = argv[++i];
  }
  return { file: resolve(file), noShift, exportBaselineSrc: exportBaselineSrc ? resolve(exportBaselineSrc) : "" };
}

function loadEnvLocal() {
  if (process.env.DATABASE_URL || process.env.PGHOST) return;
  const envPath = resolve(".env.local");
  if (!existsSync(envPath)) return;
  for (const line of readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const match = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/.exec(line);
    if (!match || process.env[match[1]] !== undefined) continue;
    process.env[match[1]] = match[2].replace(/^['"]|['"]$/g, "");
  }
}

function num(value) {
  if (value === null || value === undefined || value === "") return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function exportBaselineFiles(workbook, excelPath, outDir) {
  mkdirSync(outDir, { recursive: true });
  const sensorCsv = XLSX.utils.sheet_to_csv(workbook.Sheets.Data_Sensor, { RS: "\n" });
  const targetsCsv = XLSX.utils.sheet_to_csv(workbook.Sheets.Target_1h, { RS: "\n" });
  writeFileSync(resolve(outDir, "sensor_synthetic.csv.gz"), gzipSync(Buffer.from(sensorCsv, "utf8")));
  writeFileSync(resolve(outDir, "targets_1h.csv.gz"), gzipSync(Buffer.from(targetsCsv, "utf8")));
  execFileSync(
    "python",
    [
      "-c",
      "import sys, zipfile; z = zipfile.ZipFile(sys.argv[1], 'w', zipfile.ZIP_DEFLATED); z.write(sys.argv[2], arcname=sys.argv[3]); z.close()",
      resolve(outDir, "EBII_SINTETIS_NILA_1_TAHUN_ML.zip"),
      excelPath,
      basename(excelPath),
    ],
    { stdio: "inherit" },
  );
  console.log(`Exported AI baseline source files to ${outDir}`);
}

const METRIC_COLUMNS = [
  ["temperature", "water_temp_c"],
  ["ph", "ph"],
  ["do", "do_mg_l"],
  ["ammonia", "ammonia_tan_n_mg_l"],
  ["nitrite", "nitrite_n_mg_l"],
  ["nitrate", "nitrate_n_mg_l"],
  ["salinity", "salinity_ppt"],
  ["signalDbm", "signal_dbm"],
  ["voltage", "voltage_v"],
  ["current", "current_a"],
  ["power", "active_power_w"],
  ["energy", "energy_kwh"],
  ["powerFactor", "power_factor"],
  ["frequently", "frequency_hz"],
];

async function main() {
  const { file, noShift, exportBaselineSrc } = parseArgs(process.argv.slice(2));
  if (!existsSync(file)) throw new Error(`Excel file not found: ${file}`);

  loadEnvLocal();
  console.log(`Reading workbook: ${file}`);
  const workbook = XLSX.read(readFileSync(file));

  if (exportBaselineSrc) {
    exportBaselineFiles(workbook, file, exportBaselineSrc);
  }

  const sensorRows = XLSX.utils.sheet_to_json(workbook.Sheets.Data_Sensor, { defval: null });
  const cycleRows = XLSX.utils.sheet_to_json(workbook.Sheets.Kolam_Siklus, { defval: null });

  let maxTs = -Infinity;
  for (const row of sensorRows) {
    const ts = Date.parse(String(row.timestamp_utc ?? ""));
    if (Number.isFinite(ts) && ts > maxTs) maxTs = ts;
  }
  if (!Number.isFinite(maxTs)) throw new Error("No valid timestamp_utc found in Data_Sensor.");

  const shiftMs = noShift ? 0 : Date.now() - 5 * 60_000 - maxTs;
  const shiftIso = (ms) => new Date(ms + shiftMs).toISOString();
  const nowIso = new Date().toISOString();

  const pondMeta = new Map();
  const deviceNewest = new Map();
  const readings = [];

  for (const row of sensorRows) {
    if (row.data_quality !== "OK") continue;
    const ts = Date.parse(String(row.timestamp_utc ?? ""));
    if (!Number.isFinite(ts)) continue;

    const pondId = String(row.pond_id);
    const deviceId = String(row.device_id);
    if (!pondMeta.has(pondId)) {
      pondMeta.set(pondId, {
        deviceId,
        volumeM3: num(row.water_volume_m3) ?? 100,
        firstTs: ts,
      });
    } else {
      const meta = pondMeta.get(pondId);
      if (ts < meta.firstTs) meta.firstTs = ts;
    }

    const ageMs = maxTs - ts;
    const d = new Date(ts);
    const keep =
      ageMs <= 7 * DAY_MS ||
      (ageMs <= 30 * DAY_MS && d.getUTCMinutes() === 0) ||
      (d.getUTCHours() % 6 === 0 && d.getUTCMinutes() === 0);
    if (!keep) continue;

    const values = {};
    for (const [metricKey, colName] of METRIC_COLUMNS) {
      const v = num(row[colName]);
      if (v !== undefined) values[metricKey] = v;
    }
    if (!Object.keys(values).length) continue;

    const shiftedIso = shiftIso(ts);
    const prevNewest = deviceNewest.get(deviceId);
    if (!prevNewest || shiftedIso > prevNewest) deviceNewest.set(deviceId, shiftedIso);

    readings.push({
      id: String(row.record_id),
      pondId,
      deviceId,
      timestamp: shiftedIso,
      receivedAt: shiftedIso,
      source: "device",
      values,
      rawValues: values,
      running: row.aerator_on === 1 || row.aerator_on === true || row.aerator_on === "1",
      nitrogen: {
        ammoniaForm: "tan",
        temporary: false,
        verified: true,
        ruleAt: shiftedIso,
      },
    });
  }

  readings.sort((a, b) => a.timestamp.localeCompare(b.timestamp));

  const sortedPonds = [...pondMeta.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  const ponds = sortedPonds.map(([pondId, meta], idx) => ({
    id: pondId,
    partnerId: "partner-bumdes-amanah",
    kind: "kolam",
    name: `Kolam Nila ${idx + 1}`,
    location: "Desa Pecangaan Kulon, Kabupaten Jepara, Jawa Tengah",
    area: `${meta.volumeM3} m³`,
    owner: "Budi Santoso",
    userId: "user-002",
    monitoringEnabled: true,
    createdAt: shiftIso(meta.firstTs),
    doMin: 4,
    doMax: 12,
    phMin: 6.5,
    phMax: 8.5,
    temperatureMin: 25,
    temperatureMax: 32,
    qualityLimits: {
      ammonia: { min: 0, max: 1 },
      nitrite: { min: 0, max: 0.5 },
      nitrate: { min: 0, max: 50 },
      salinity: { min: 0, max: 5 },
      signalDbm: { min: -95, max: 0 },
    },
  }));

  const devices = sortedPonds.map(([pondId, meta], idx) => {
    const lastIso = deviceNewest.get(meta.deviceId) ?? nowIso;
    return {
      id: meta.deviceId,
      mqttClientId: meta.deviceId,
      mqttUsername: meta.deviceId,
      pondId,
      name: `Sensor & Meter Kolam ${idx + 1}`,
      kind: "water",
      enabled: true,
      brushEnabled: false,
      createdAt: shiftIso(meta.firstTs),
      lastMeasuredAt: lastIso,
      lastReceivedAt: lastIso,
      staleAfterSeconds: 1800,
      offlineAfterSeconds: 7200,
      baselineW: 400,
      minPowerW: 50,
      maxPowerW: 2500,
      expectedOn: true,
      anomalySeconds: 300,
      calibration: {},
      nitrogen: {
        ammoniaForm: "tan",
        updatedAt: nowIso,
        updatedBy: "System Import",
      },
    };
  });

  const cyclesByPond = new Map();
  for (const row of cycleRows) {
    const pid = String(row.pond_id);
    if (!cyclesByPond.has(pid)) cyclesByPond.set(pid, []);
    cyclesByPond.get(pid).push(row);
  }
  const cycles = [];
  for (const [pondId, list] of cyclesByPond.entries()) {
    list.sort((a, b) => String(a.stocking_date).localeCompare(String(b.stocking_date)));
    list.forEach((row, index) => {
      const startMs = Date.parse(`${String(row.stocking_date)}T00:00:00Z`);
      const isLast = index === list.length - 1;
      const cycleDays = num(row.cycle_days) ?? 180;
      const nextStartMs = !isLast ? Date.parse(`${String(list[index + 1].stocking_date)}T00:00:00Z`) : Infinity;
      const endMs = Math.min(startMs + cycleDays * DAY_MS, nextStartMs - DAY_MS);
      const stockedCount = Math.round(num(row.stocked_fish_est) ?? 1500);
      cycles.push({
        id: String(row.cycle_id),
        pondId,
        name: `Siklus ${index + 1} (${String(row.cycle_id)})`,
        species: `${String(row.commodity)} (${String(row.species)})`,
        startAt: shiftIso(startMs),
        ...(isLast ? {} : { endAt: shiftIso(endMs) }),
        status: isLast ? "active" : "closed",
        stockedCount,
        initialBiomassKg: Number((stockedCount * 0.01).toFixed(2)),
        createdAt: shiftIso(startMs),
      });
    });
  }

  const pool = process.env.DATABASE_URL
    ? new Pool({ connectionString: process.env.DATABASE_URL, max: 4 })
    : new Pool({ max: 4 });

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const existingRes = await client.query("SELECT body FROM state WHERE id = 1 FOR UPDATE");
    const existingBody = existingRes.rows[0]?.body;
    const prevState = typeof existingBody === "string" ? JSON.parse(existingBody) : existingBody ?? {};
    const partners = Array.isArray(prevState.partners) && prevState.partners.length
      ? prevState.partners
      : [{
          id: "partner-bumdes-amanah",
          name: "BUMDes Amanah",
          kind: "bumdes",
          address: "Desa Pecangaan Kulon, Kabupaten Jepara, Jawa Tengah",
          createdAt: nowIso,
        }];

    const nextState = {
      partners,
      ponds,
      devices,
      readings,
      alarms: [],
      cycles,
      journals: [],
      maintenance: [],
      aiRuns: [],
      notifications: [],
      violations: {},
      settings: {
        tariffPerKwh: 1444.7,
        carbonFactor: 0.8,
        carbonSource: "PLN / KLHK",
        carbonYear: "2025",
        carbonRegion: "Jawa-Madura-Bali",
        notificationCooldownMinutes: 30,
      },
    };

    const jsonText = JSON.stringify(nextState);
    if (existingRes.rows[0]) {
      await client.query("UPDATE state SET body = $1::jsonb WHERE id = 1", [jsonText]);
    } else {
      await client.query("INSERT INTO state(id, body) VALUES(1, $1::jsonb)", [jsonText]);
    }
    await client.query("COMMIT");

    console.log(JSON.stringify({
      imported: true,
      ponds: ponds.length,
      devices: devices.length,
      cycles: cycles.length,
      readings: readings.length,
      stateBytes: Buffer.byteLength(jsonText, "utf8"),
      minTimestamp: readings[0]?.timestamp,
      maxTimestamp: readings[readings.length - 1]?.timestamp,
      shiftedDays: Math.round(shiftMs / DAY_MS),
    }, null, 2));
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
