import { readFile } from "node:fs/promises";
import { baselinePath } from "@/lib/server/ai-baseline";
import { failure, requireUser } from "@/lib/server/http";
import { InputError } from "@/lib/server/operations";

export const runtime = "nodejs";

export async function GET() {
  try {
    const user = await requireUser();
    if (user.role !== "admin") throw new InputError("Dataset baseline tersedia untuk admin.", 403);
    const data = await readFile(baselinePath("dataset.zip"));
    return new Response(new Uint8Array(data), {
      headers: {
        "Cache-Control": "private, no-store",
        "Content-Type": "application/zip",
        "Content-Disposition": 'attachment; filename="EBII_SINTETIS_NILA_1_TAHUN_ML.zip"',
        "Content-Length": String(data.length),
      },
    });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return failure(new InputError("Dataset baseline belum tersedia.", 404));
    }
    return failure(error);
  }
}
