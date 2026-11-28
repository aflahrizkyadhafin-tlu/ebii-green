import { failure, requireUser } from "@/lib/server/http";
import { readState } from "@/lib/server/database";
import { integrationHeaders, iotURL } from "@/lib/server/iot";
import { InputError } from "@/lib/server/operations";
import { canAccessPond } from "@/lib/pond-access";
export const runtime = "nodejs";
export async function GET(request: Request) {
  try {
    const user = await requireUser(), target = iotURL("/v1/events");
    const ids = (await readState()).ponds.filter((pond) => canAccessPond(user, pond)).map((pond) => pond.id);
    target.searchParams.set("ponds", ids.join(","));
    const response = await fetch(target, { headers: integrationHeaders(), cache: "no-store",
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(50000)]) });
    if (!response.ok) throw new InputError("Realtime belum tersedia; pemantauan berkala tetap berjalan.", 503);
    return new Response(response.body, { headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-store, no-transform", "X-Accel-Buffering": "no" } });
  } catch (error) { return failure(error); }
}
