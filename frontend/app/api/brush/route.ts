import { body, checkOrigin, failure, requireUser } from "@/lib/server/http";
import { brushSnapshot, createBrushCommand } from "@/lib/server/brush";
import { integrationHeaders, iotURL } from "@/lib/server/iot";
import { InputError } from "@/lib/server/operations";
export const runtime = "nodejs";
export async function GET() {
  try { return Response.json(await brushSnapshot(await requireUser()), { headers: { "Cache-Control": "no-store" } }); }
  catch (error) { return failure(error); }
}
export async function POST(request: Request) {
  try {
    checkOrigin(request);
    const user = await requireUser();
    const health = await fetch(iotURL("/v1/health"), { headers: integrationHeaders(), signal: AbortSignal.timeout(4000), cache: "no-store" });
    if (!health.ok) throw new InputError("Service brush tidak tersedia.", 503);
    return Response.json({ command: await createBrushCommand(user, await body(request)) }, { status: 202 });
  } catch (error) { return failure(error); }
}
