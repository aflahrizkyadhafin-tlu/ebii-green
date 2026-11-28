import { body, failure } from "@/lib/server/http";
import { dashboardUser, requireIntegration } from "@/lib/server/iot";
import { authenticateDevice, authenticateMQTTDevice, InputError, object, snapshot } from "@/lib/server/operations";
import { markBrushPublished, pendingBrushCommands } from "@/lib/server/brush";
export const runtime = "nodejs";
export async function POST(request: Request) {
  try {
    requireIntegration(request);
    const input = object(await body(request));
    if ((input.action === "dashboard.authenticate" || input.action === "dashboard.snapshot") &&
        typeof input.clientId === "string" && typeof input.key === "string") {
      const user = await dashboardUser(input.clientId, input.key);
      return Response.json(input.action === "dashboard.snapshot" ? await snapshot(user) : { authorized: true },
        { headers: { "Cache-Control": "no-store" } });
    }
    if (input.action === "authenticate" && typeof input.deviceId === "string" && typeof input.key === "string") {
      const device = await authenticateDevice(input.deviceId, input.key);
      return Response.json({ deviceId: device.id, pondId: device.pondId, brushEnabled: !!device.brushEnabled });
    }
    if (input.action === "mqtt.authenticate" && typeof input.clientId === "string" &&
        typeof input.username === "string" && typeof input.key === "string") {
      const device = await authenticateMQTTDevice(input.clientId, input.username, input.key);
      return Response.json({ deviceId: device.id, pondId: device.pondId, brushEnabled: !!device.brushEnabled });
    }
    if (input.action === "pending") return Response.json({ commands: await pendingBrushCommands() });
    if (input.action === "published" && typeof input.id === "string") {
      await markBrushPublished(input.id);
      return Response.json({ saved: true });
    }
    throw new InputError("Tindakan integrasi tidak valid.");
  } catch (error) { return failure(error); }
}
