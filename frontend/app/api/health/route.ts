import { db } from "@/lib/server/database";
export const runtime="nodejs";
export async function GET(){try{db().prepare("SELECT 1").get();return Response.json({status:"ok",service:"EBII Green System",version:"2026.10.operations",storage:"sqlite"},{headers:{"Cache-Control":"no-store"}});}catch{return Response.json({status:"unavailable"},{status:503});}}
