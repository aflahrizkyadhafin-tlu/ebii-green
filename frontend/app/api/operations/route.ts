import { body, checkOrigin, failure, requireUser } from "@/lib/server/http";
import {
  execute,
  snapshot,
} from "@/lib/server/operations";
export const runtime = "nodejs";
export async function GET() {
  try {
    const user = await requireUser();
    const result = await snapshot(user);
    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return failure(error);
  }
}
export async function POST(request: Request) {
  try {
    checkOrigin(request);
    const user = await requireUser(),
      result = await execute(user, await body(request));
    return Response.json({ result, snapshot: await snapshot(user) });
  } catch (error) {
    return failure(error);
  }
}
