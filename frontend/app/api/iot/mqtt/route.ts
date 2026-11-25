import { cookies } from "next/headers";
import { checkOrigin, COOKIE, failure, requireUser } from "@/lib/server/http";
import { dashboardCredentials } from "@/lib/server/iot";
export const runtime = "nodejs";
export async function POST(request: Request) {
  try {
    checkOrigin(request);
    await requireUser();
    return Response.json(dashboardCredentials((await cookies()).get(COOKIE)!.value),
      { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return failure(error); }
}
