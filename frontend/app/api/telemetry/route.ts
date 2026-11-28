import { body, failure } from "@/lib/server/http";
import { ingest } from "@/lib/server/operations";
export const runtime = "nodejs";
export async function POST(request: Request) {
  try {
    const token =
      request.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
    const result = await ingest(await body(request), token);
    return Response.json({ accepted: true, ...result });
  } catch (error) {
    return failure(error);
  }
}
