import "server-only";
import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import type { BaselineReport } from "@/lib/ai-baseline";

export function baselinePath(file: "report.json" | "dataset.zip") {
  return resolve(
    process.env.EBII_DATA_DIR || dirname(process.env.EBII_DB_PATH || "data/ebii.sqlite"),
    "ai-baseline",
    file,
  );
}

export async function loadBaseline(): Promise<BaselineReport | null> {
  try {
    const report: BaselineReport = JSON.parse(await readFile(baselinePath("report.json"), "utf8"));
    if (report.schema !== 1 || report.source?.kind !== "SYNTHETIC" || !report.metrics?.length || !report.ponds?.length) {
      throw new Error("Format laporan baseline tidak valid.");
    }
    return report;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}
