import { body, failure } from "@/lib/server/http";
import { iotURL } from "@/lib/server/iot";
import { InputError, object } from "@/lib/server/operations";
export const runtime = "nodejs";
export async function POST(request: Request) {
  try {
    const input = object(await body(request));
    if (typeof input.acknowledgement !== "boolean") throw new InputError("acknowledgement true/false diperlukan.");
    const response = await fetch(iotURL(input.acknowledgement ? "/v1/brush/ack" : "/v1/brush/state"), { method: "POST",
      headers: { "content-type": "application/json", authorization: request.headers.get("authorization") ?? "" },
      body: JSON.stringify(input), signal: AbortSignal.timeout(10000) });
    return new Response(response.body, { status: response.status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
  } catch (error) { return failure(error); }
}
