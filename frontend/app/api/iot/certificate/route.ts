import { failure } from "@/lib/server/http";
import { iotURL } from "@/lib/server/iot";
export const runtime = "nodejs";
export async function GET() {
  try {
    const response = await fetch(iotURL("/v1/certificate"), { signal: AbortSignal.timeout(4000), cache: "no-store" });
    return new Response(response.body, { status: response.status, headers: { "Content-Type": "application/x-pem-file", "Content-Disposition": 'attachment; filename="ebii-mqtt-ca.pem"', "Cache-Control": "no-store" } });
  } catch (error) { return failure(error); }
}
