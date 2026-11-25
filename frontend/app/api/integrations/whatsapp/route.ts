import { body, failure } from "@/lib/server/http";
import { requireBotToken, whatsappBot } from "@/lib/server/whatsapp-bot";

export const runtime = "nodejs";
export async function POST(request: Request) {
  try {
    requireBotToken(request);
    return Response.json(await whatsappBot(await body(request)), { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return failure(error); }
}
