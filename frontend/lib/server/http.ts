import { cookies } from "next/headers";
import { sessionUser } from "./database";
import { InputError } from "./operations";

export const COOKIE = "ebii_session";
export async function requireUser() {
  const user = await sessionUser((await cookies()).get(COOKIE)?.value);
  if (!user) throw new InputError("Sesi berakhir. Silakan masuk kembali.", 401);
  return user;
}
export function checkOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return;
  const host =
    request.headers.get("x-forwarded-host") ||
    request.headers.get("host") ||
    new URL(request.url).host;
  let originHost = "";
  try {
    originHost = new URL(origin).host;
  } catch {
    throw new InputError("Asal permintaan tidak diizinkan.", 403);
  }
  if (originHost !== host)
    throw new InputError("Asal permintaan tidak diizinkan.", 403);
}
export async function body(request: Request) {
  if (Number(request.headers.get("content-length")) > 100000)
    throw new InputError("Permintaan terlalu besar.", 413);
  const raw = await request.text();
  if (raw.length > 100000)
    throw new InputError("Permintaan terlalu besar.", 413);
  try {
    return JSON.parse(raw);
  } catch {
    throw new InputError("JSON tidak valid.");
  }
}
export function failure(error: unknown) {
  if (error instanceof InputError)
    return Response.json({ error: error.message }, { status: error.status });
  console.error(
    "EBII operation failed:",
    error instanceof Error ? error.message : "Unknown error",
  );
  return Response.json(
    { error: "Operasi gagal. Silakan coba lagi." },
    { status: 500 },
  );
}
export function cookieOptions(request: Request) {
  return {
    httpOnly: true,
    secure:
      new URL(request.url).protocol === "https:" ||
      request.headers.get("x-forwarded-proto") === "https",
    sameSite: "lax" as const,
    path: "/",
    maxAge: 12 * 3600,
  };
}
