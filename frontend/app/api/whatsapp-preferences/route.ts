import { body, checkOrigin, failure, requireUser } from "@/lib/server/http";
import { updateWebNotificationSettings, webNotificationSettings } from "@/lib/server/whatsapp-notifications";

export const runtime = "nodejs";
export async function GET() {
  try {
    return Response.json(await webNotificationSettings(await requireUser()), { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return failure(error); }
}
export async function PATCH(request: Request) {
  try {
    checkOrigin(request);
    const user = await requireUser();
    return Response.json(await updateWebNotificationSettings(user, await body(request)), { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return failure(error); }
}
