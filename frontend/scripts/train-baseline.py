"""Train and evaluate direct forecasts from the verified EBII synthetic dataset."""

import argparse
import csv
import gzip
import hashlib
import json
import math
import shutil
from collections import Counter, defaultdict
from datetime import datetime, timedelta, timezone
from pathlib import Path

import joblib
import numpy as np
import sklearn
from sklearn.ensemble import HistGradientBoostingRegressor
from sklearn.impute import SimpleImputer
from sklearn.linear_model import Ridge
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

SOURCE_URL = "https://docs.google.com/spreadsheets/d/1DJqVPJFHdjNIT7r2wOpbNc6OIZ_WCMx1-3cli-pGwDg/edit"
SOURCE_FILES = {
    "sensor_synthetic.csv.gz": "c4e0dd589662e934ff7372568f7f119a2de369df013bc01ceadbba10aad59bea",
    "targets_1h.csv.gz": "54b1172faf92be9a8bcebf3c3cc838d0d1eccfc4685bcfff841a8537fada71b3",
    "EBII_SINTETIS_NILA_1_TAHUN_ML.zip": "8d36a0750588a34cf9399786c783a10b918b728a0de07a46979fee62a8b2c399",
}
METRICS = [
    ("temperature", "water_temp_c", "Suhu air", "°C", "Air", 0, 60),
    ("ph", "ph", "pH", "", "Air", 0, 14),
    ("do", "do_mg_l", "Oksigen terlarut", "mg O₂/L", "Air", 0, 30),
    ("ammonia", "ammonia_tan_n_mg_l", "Amonia total (TAN)", "mg N/L", "Air", 0, 100),
    ("ammoniaUnionized", "ammonia_unionized_n_mg_l", "Amonia tak terionisasi (NH₃-N)", "mg N/L", "Air", 0, 100),
    ("nitrite", "nitrite_n_mg_l", "Nitrit (NO₂-N)", "mg N/L", "Air", 0, 100),
    ("nitrate", "nitrate_n_mg_l", "Nitrat (NO₃-N)", "mg N/L", "Air", 0, 100),
    ("salinity", "salinity_ppt", "Salinitas", "ppt", "Air", 0, 100),
    ("signalDbm", "signal_dbm", "Kekuatan sinyal", "dBm", "Konektivitas", -200, 0),
    ("voltage", "voltage_v", "Tegangan", "V", "Listrik", 0, 300),
    ("current", "current_a", "Arus", "A", "Listrik", 0, None),
    ("power", "active_power_w", "Daya aktif", "W", "Listrik", 0, None),
    ("energy", "energy_kwh", "Meter kumulatif", "kWh", "Listrik", 0, None),
    ("powerFactor", "power_factor", "Faktor daya", "", "Listrik", 0, 1),
    ("frequently", "frequency_hz", "Frekuensi listrik", "Hz", "Listrik", 0, 100),
]
CONTEXT = ["age_days", "biomass_kg_est", "water_volume_m3", "feed_kg_interval", "aerator_on",
           "water_exchange_pct_interval", "rainfall_mm_interval", "air_temp_c", "grid_available"]
COLUMNS = [metric[1] for metric in METRICS] + CONTEXT
HORIZONS = [15, 30, 60]
LAGS = [0, 1, 4, 12, 96]
SPLITS = ["train", "validation", "test"]


def iso(seconds):
    return datetime.fromtimestamp(int(seconds), timezone.utc).isoformat().replace("+00:00", "Z")


def prepare(source, allow_custom_source=False):
    actual_sha256 = hashlib.sha256((source / "sensor_synthetic.csv.gz").read_bytes()).hexdigest()
    if allow_custom_source:
        for filename in SOURCE_FILES:
            if not (source / filename).is_file():
                raise FileNotFoundError(f"Berkas sumber tidak ditemukan: {filename}")
    else:
        for filename, expected in SOURCE_FILES.items():
            actual = hashlib.sha256((source / filename).read_bytes()).hexdigest()
            if actual != expected:
                raise ValueError(f"Checksum sumber berbeda: {filename}")
    ponds = defaultdict(list)
    with gzip.open(source / "sensor_synthetic.csv.gz", "rt", encoding="utf-8", newline="") as stream:
        reader = csv.DictReader(stream)
        column_count = len(reader.fieldnames)
        for row in reader:
            if row["data_source"] != "SYNTHETIC" or row["commodity"] != "nila":
                raise ValueError("Data pelatihan harus berasal dari snapshot simulasi nila.")
            ponds[row["pond_id"]].append(row)
    rows = []
    blocks = {}
    for pond, observations in sorted(ponds.items()):
        observations.sort(key=lambda row: row["timestamp_utc"])
        blocks[pond] = np.arange(len(rows), len(rows) + len(observations))
        rows.extend(observations)
    assert len(rows) == 105123 and column_count == 42 and len(blocks) == 3
    assert len({row["record_id"] for row in rows}) == len(rows)
    clock = np.array([int(datetime.fromisoformat(row["timestamp_utc"]).timestamp()) for row in rows])
    pond_ids = np.array([row["pond_id"] for row in rows])
    cycles = np.array([row["cycle_id"] for row in rows])
    split = np.array([row["ml_split"] for row in rows])
    quality = np.array([row["data_quality"] for row in rows])
    good = quality == "OK"
    assert all(np.all(np.diff(clock[block]) == 900) for block in blocks.values())
    assert clock[split == "train"].max() < clock[split == "validation"].min()
    assert clock[split == "validation"].max() < clock[split == "test"].min()

    values = np.array([[float(row[column]) if row[column] else np.nan for column in COLUMNS] for row in rows])
    values[~good, :len(METRICS)] = np.nan
    feature_columns = [i for i, column in enumerate(COLUMNS) if column != "energy_kwh"]
    features = []
    names = []
    index = np.arange(len(rows))
    for lag in LAGS:
        prior = np.maximum(index - lag, 0)
        available = (pond_ids == pond_ids[prior]) & (cycles == cycles[prior]) & (clock - clock[prior] == 900 * lag)
        block = values[prior][:, feature_columns].copy()
        block[~available] = np.nan
        features.append(block)
        names.extend(f"{COLUMNS[i]}_lag_{lag * 15}m" for i in feature_columns)
    hour_angle = ((clock + 7 * 3600) % 86400) * (2 * math.pi / 86400)
    features.extend([np.sin(hour_angle)[:, None], np.cos(hour_angle)[:, None]])
    names.extend(["hour_wib_sin", "hour_wib_cos"])
    return rows, blocks, clock, pond_ids, cycles, split, quality, values, np.column_stack(features), names, actual_sha256


def error_metrics(actual, prediction, baseline, width, minimum, maximum):
    error = actual - prediction
    mae = float(np.mean(np.abs(error)))
    baseline_mae = float(np.mean(np.abs(actual - baseline)))
    lower = np.maximum(minimum, prediction - width)
    upper = np.minimum(maximum, prediction + width)
    return {
        "samples": len(actual),
        "mae": mae,
        "rmse": float(np.sqrt(np.mean(error ** 2))),
        "bias": float(np.mean(-error)),
        "baselineMae": baseline_mae,
        "skill": 100 * (1 - mae / baseline_mae) if baseline_mae > 1e-12 else None,
        "coverage": 100 * float(np.mean((actual >= lower) & (actual <= upper))),
    }


def train(source, destination, run_id, allow_custom_source=False):
    rows, blocks, clock, ponds, cycles, split, quality, values, features, names, source_sha256 = prepare(
        source, allow_custom_source=allow_custom_source
    )
    index = np.arange(len(rows))
    good = quality == "OK"
    one_hour_targets = {}
    with gzip.open(source / "targets_1h.csv.gz", "rt", encoding="utf-8", newline="") as stream:
        for target in csv.DictReader(stream):
            if target["target_quality"] == "OK":
                one_hour_targets[target["record_id"]] = target
    output = {}
    trained = {}
    for col, (key, column, label, unit, group, minimum, maximum) in enumerate(METRICS):
        max_value = np.inf if maximum is None else maximum
        output[key] = {}
        for minutes in HORIZONS:
            future = np.minimum(index + minutes // 15, len(rows) - 1)
            eligible = (ponds == ponds[future]) & (cycles == cycles[future]) & (split == split[future])
            eligible &= (clock[future] - clock == minutes * 60) & good & good[future]
            current, actual = values[:, col], values[future, col]
            eligible &= np.isfinite(current) & np.isfinite(actual)
            is_energy = key == "energy"
            base = current + values[:, COLUMNS.index("active_power_w")] * minutes / 60000 if is_energy else current
            target = actual - current if is_energy else actual
            if minutes == 60 and f"target_{column}_1h" in next(iter(one_hour_targets.values())):
                supplied = {i for i, row in enumerate(rows) if row["record_id"] in one_hour_targets}
                assert supplied == set(np.flatnonzero(eligible))
                for i in supplied:
                    saved = one_hour_targets[rows[i]["record_id"]]
                    assert float(saved[f"target_{column}_1h"]) == actual[i]

            indices = {part: np.flatnonzero(eligible & (split == part)) for part in SPLITS}
            training, validation, test = (indices[part] for part in SPLITS)
            assert min(map(len, indices.values())) >= 1000
            candidates = {
                "Ridge": make_pipeline(SimpleImputer(strategy="median"), StandardScaler(), Ridge(alpha=5)),
                "Histogram Gradient Boosting": HistGradientBoostingRegressor(
                    max_iter=100, max_leaf_nodes=31, l2_regularization=.1, early_stopping=False, random_state=20261111,
                ),
            }

            def forecast(estimator, chosen):
                prediction = estimator.predict(features[chosen])
                if is_energy:
                    prediction = current[chosen] + np.maximum(0, prediction)
                return np.clip(prediction, minimum, max_value)

            val_mae = {}
            for algorithm, estimator in candidates.items():
                estimator.fit(features[training], target[training])
                val_mae[algorithm] = float(np.mean(np.abs(actual[validation] - forecast(estimator, validation))))
            algorithm = min(val_mae, key=val_mae.get)
            estimator = candidates[algorithm]
            val_forecast = forecast(estimator, validation)
            width = float(np.quantile(np.abs(actual[validation] - val_forecast), .9))
            test_forecast = forecast(estimator, test)
            metrics = error_metrics(actual[test], test_forecast, base[test], width, minimum, max_value)
            forecast_by_pond = {}
            for pond, block in blocks.items():
                latest = int(block[good[block] & np.isfinite(current[block])][-1])
                result = float(forecast(estimator, [latest])[0])
                positions = np.flatnonzero(ponds[test] == pond)
                # Keep one aligned window for the chart. The scores use the entire held-out period.
                plotted = positions[-24:]
                forecast_by_pond[pond] = {
                    "origin": iso(clock[latest]), "at": iso(clock[latest] + minutes * 60),
                    "observed": float(current[latest]), "value": result, "baseline": float(base[latest]),
                    "lower": float(max(current[latest] if is_energy else minimum, result - width)),
                    "upper": float(min(max_value, result + width)),
                    "history": [{"timestamp": iso(clock[i]), "value": float(current[i])}
                                for i in block[(block <= latest) & np.isfinite(current[block])][-24:]],
                    "test": error_metrics(actual[test[positions]], test_forecast[positions], base[test[positions]], width, minimum, max_value),
                    "comparison": [{"timestamp": iso(clock[future[test[p]]]), "observed": float(actual[test[p]]),
                                    "predicted": float(test_forecast[p])} for p in plotted],
                }
            output[key][str(minutes)] = {
                "algorithm": algorithm, "trainSamples": len(training), "validationSamples": len(validation),
                "validationMae": val_mae, "intervalWidth": width, "test": metrics, "ponds": forecast_by_pond,
            }
            trained[f"{key}:{minutes}"] = estimator
            print(f"{key:18} {minutes:2} min {algorithm:27} MAE {metrics['mae']:.6f} vs {metrics['baselineMae']:.6f}", flush=True)

    splits = {part: {"rows": int(np.sum(split == part)), "start": iso(clock[split == part].min()),
                     "end": iso(clock[split == part].max())} for part in SPLITS}
    report = {
        "schema": 1, "runId": run_id, "trainedAt": datetime.now(timezone.utc).isoformat(),
        "source": {"url": SOURCE_URL, "kind": "SYNTHETIC", "commodity": "Nila", "rows": len(rows), "columns": 42,
                   "start": iso(clock.min()), "end": iso(clock.max()), "cadenceMinutes": 15,
                   "sha256": source_sha256, "quality": dict(Counter(quality)), "splits": splits},
        "ponds": list(blocks), "horizons": HORIZONS,
        "metrics": [{"key": m[0], "column": m[1], "label": m[2], "unit": m[3], "group": m[4]} for m in METRICS],
        "models": output,
        "preview": [{"pond": row["pond_id"], "timestamp": row["timestamp_utc"], "quality": row["data_quality"],
                     "status": row["label_status_air"] or None, "ph": row["ph"] or None,
                     "do": row["do_mg_l"] or None, "temperature": row["water_temp_c"] or None,
                     "cycle": row["cycle_id"]} for row in sorted(rows, key=lambda row: row["timestamp_utc"])[-9:]],
    }
    assert len(trained) == len(METRICS) * len(HORIZONS)
    assert all(run["test"]["samples"] > 0 for runs in output.values() for run in runs.values())
    destination.mkdir(parents=True, exist_ok=False)
    (destination / "report.json").write_text(json.dumps(report, ensure_ascii=False, allow_nan=False, separators=(",", ":")) + "\n")
    joblib.dump({"models": trained, "features": names, "metrics": METRICS, "sklearn": sklearn.__version__},
                destination / "models.joblib", compress=3)
    shutil.copyfile(source / "EBII_SINTETIS_NILA_1_TAHUN_ML.zip", destination / "dataset.zip")
    print(json.dumps({"runId": run_id, "models": len(trained), "rows": len(rows), "splits": splits}), flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--run-id", required=True)
    parser.add_argument("--allow-custom-source", action="store_true")
    args = parser.parse_args()
    train(args.source, args.output, args.run_id, allow_custom_source=args.allow_custom_source)
