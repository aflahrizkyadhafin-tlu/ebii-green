import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { readFileSync } from "node:fs";
import { InputError } from "./operations";
import { digest, sessionUserByHash } from "./database";

function internalToken() {
  if (process.env.EBII_IOT_INTERNAL_TOKEN) return process.env.EBII_IOT_INTERNAL_TOKEN;
  try { return readFileSync(process.env.EBII_IOT_INTERNAL_TOKEN_FILE ?? "", "utf8").trim(); } catch { return ""; }
}
export function dashboardCredentials(session: string) {
  const secret = internalToken();
  if (secret.length < 32) throw new InputError("Service IoT belum dikonfigurasi.", 503);
  const clientId = `dashboard-${randomUUID()}`, expiresAt = Date.now() + 5 * 60000;
  const payload = Buffer.from(JSON.stringify({ clientId, session: digest(session), expiresAt })).toString("base64url");
  const signature = createHmac("sha256", secret).update(payload).digest("base64url");
  return { clientId, username: "ebii-dashboard", password: `${payload}.${signature}`,
    topic: `ebii/v1/dashboard/${clientId}/snapshot`, expiresAt };
}
export async function dashboardUser(clientId: string, ticket: string) {
  if (typeof ticket !== "string" || ticket.length > 1000 || !/^dashboard-[a-f0-9-]{36}$/.test(clientId))
    throw new InputError("Sesi MQTT tidak valid.", 401);
  const [payload, signature, extra] = ticket.split(".");
  const secret = internalToken();
  const expected = createHmac("sha256", secret).update(payload || "").digest();
  const actual = Buffer.from(signature || "", "base64url");
  if (secret.length < 32 || extra !== undefined || actual.length !== expected.length || !timingSafeEqual(actual, expected))
    throw new InputError("Sesi MQTT tidak valid.", 401);
  let data: { clientId?: string; session?: string; expiresAt?: number };
  try { data = JSON.parse(Buffer.from(payload, "base64url").toString()); }
  catch { throw new InputError("Sesi MQTT tidak valid.", 401); }
  if (!data || data.clientId !== clientId || typeof data.session !== "string" || !/^[a-f0-9]{64}$/.test(data.session) ||
      typeof data.expiresAt !== "number" || data.expiresAt <= Date.now() || data.expiresAt > Date.now() + 5 * 60000)
    throw new InputError("Sesi MQTT berakhir.", 401);
  const user = await sessionUserByHash(data.session);
  if (!user || !["admin", "petambak"].includes(user.role)) throw new InputError("Sesi MQTT berakhir.", 401);
  return user;
}
export function requireIntegration(request: Request) {
  const expected = Buffer.from(internalToken());
  const actual = Buffer.from(request.headers.get("authorization")?.replace(/^Bearer /, "") ?? "");
  if (expected.length < 32 || actual.length !== expected.length || !timingSafeEqual(actual, expected))
    throw new InputError("Integrasi tidak diizinkan.", 401);
}
export function iotURL(path: string) {
  const base = process.env.EBII_IOT_URL;
  if (!base) throw new InputError("Service IoT belum dikonfigurasi.", 503);
  return new URL(path, base);
}
export function integrationHeaders() {
  const token = internalToken();
  if (!token || token.length < 32) throw new InputError("Service IoT belum dikonfigurasi.", 503);
  return { authorization: `Bearer ${token}` };
}
