import { body, failure } from "@/lib/server/http";
import { object, InputError } from "@/lib/server/operations";
import { reportBrush } from "@/lib/server/brush";
export const runtime = "nodejs";
export async function POST(request: Request) {
  try {
    const input = object(await body(request));
    if (typeof input.deviceId !== "string" || typeof input.acknowledgement !== "boolean") throw new InputError("Identitas laporan tidak valid.");
    const token = request.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
    return Response.json(await reportBrush(input.deviceId, token, input, input.acknowledgement));
  } catch (error) { return failure(error); }
}
