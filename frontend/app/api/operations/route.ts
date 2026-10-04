import { body, checkOrigin, failure, requireUser } from "@/lib/server/http";
import {
  deliverNotifications,
  execute,
  snapshot,
} from "@/lib/server/operations";
export const runtime = "nodejs";
export async function GET() {
  try {
    const user = await requireUser();
    const result = snapshot(user);
    await deliverNotifications();
    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return failure(error);
  }
}
export async function POST(request: Request) {
  try {
    checkOrigin(request);
    const user = await requireUser(),
      result = execute(user, await body(request));
    await deliverNotifications();
    return Response.json({ result, snapshot: snapshot(user) });
  } catch (error) {
    return failure(error);
  }
}
