import { body, failure } from "@/lib/server/http";
import { deliverNotifications, ingest } from "@/lib/server/operations";
export const runtime = "nodejs";
export async function POST(request: Request) {
  try {
    const token =
      request.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
    const result = ingest(await body(request), token);
    await deliverNotifications();
    return Response.json({ accepted: true, ...result });
  } catch (error) {
    return failure(error);
  }
}
