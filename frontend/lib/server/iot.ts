import { timingSafeEqual } from "node:crypto";
import { readFileSync } from "node:fs";
import { InputError } from "./operations";

function internalToken() {
  if (process.env.EBII_IOT_INTERNAL_TOKEN) return process.env.EBII_IOT_INTERNAL_TOKEN;
  try { return readFileSync(process.env.EBII_IOT_INTERNAL_TOKEN_FILE ?? "", "utf8").trim(); } catch { return ""; }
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
