import { db } from "@/lib/server/database";
export const runtime = "nodejs";
export async function GET() {
  try {
    await (await db()).query("SELECT 1");
    return Response.json(
      { status: "ok", service: "EBII Green System", version: "2026.10.operations", storage: "postgresql" },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return Response.json({ status: "unavailable" }, { status: 503 });
  }
}
