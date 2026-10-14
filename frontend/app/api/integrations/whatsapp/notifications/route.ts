import { failure } from "@/lib/server/http";
import { requireBotToken } from "@/lib/server/whatsapp-bot";
import { dispatchWhatsappNotifications } from "@/lib/server/whatsapp-notifications";

export const runtime = "nodejs";
export async function POST(request: Request) {
  try {
    requireBotToken(request);
    return Response.json(await dispatchWhatsappNotifications(), { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return failure(error); }
}
