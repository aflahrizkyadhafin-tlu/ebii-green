import { failure } from "@/lib/server/http";
import { iotURL } from "@/lib/server/iot";
export const runtime = "nodejs";
export async function GET(request: Request) {
  try {
    const target = iotURL("/v1/brush/commands");
    target.searchParams.set("deviceId", new URL(request.url).searchParams.get("deviceId") ?? "");
    const response = await fetch(target, { headers: { authorization: request.headers.get("authorization") ?? "" }, signal: AbortSignal.timeout(10000), cache: "no-store" });
    return new Response(response.body, { status: response.status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
  } catch (error) { return failure(error); }
}
