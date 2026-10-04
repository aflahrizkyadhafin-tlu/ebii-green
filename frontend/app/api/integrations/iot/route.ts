import { body, failure } from "@/lib/server/http";
import { requireIntegration } from "@/lib/server/iot";
import { authenticateDevice, InputError, object } from "@/lib/server/operations";
import { markBrushPublished, pendingBrushCommands } from "@/lib/server/brush";
export const runtime = "nodejs";
export async function POST(request: Request) {
  try {
    requireIntegration(request);
    const input = object(await body(request));
    if (input.action === "authenticate" && typeof input.deviceId === "string" && typeof input.key === "string") {
      const device = authenticateDevice(input.deviceId, input.key);
      return Response.json({ deviceId: device.id, pondId: device.pondId, brushEnabled: !!device.brushEnabled });
    }
    if (input.action === "pending") return Response.json({ commands: pendingBrushCommands() });
    if (input.action === "published" && typeof input.id === "string") {
      markBrushPublished(input.id);
      return Response.json({ saved: true });
    }
    throw new InputError("Tindakan integrasi tidak valid.");
  } catch (error) { return failure(error); }
}
