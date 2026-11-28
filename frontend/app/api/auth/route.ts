import { cookies } from "next/headers";
import {
  authenticate,
  changePassword,
  createSession,
  destroySession,
} from "@/lib/server/database";
import {
  body,
  checkOrigin,
  COOKIE,
  cookieOptions,
  failure,
  requireUser,
} from "@/lib/server/http";
import { InputError, object } from "@/lib/server/operations";
export const runtime = "nodejs";
export async function GET() {
  try {
    return Response.json(
      { user: await requireUser() },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return failure(error);
  }
}
export async function POST(request: Request) {
  try {
    checkOrigin(request);
    const input = object(await body(request));
    if (
      typeof input.phoneNumber !== "string" ||
      typeof input.password !== "string" ||
      input.phoneNumber.length > 30 ||
      input.password.length > 200
    )
      throw new InputError("Nomor HP dan password tidak valid.");
    const result = await authenticate(
      input.phoneNumber,
      input.password,
      `phone:${input.phoneNumber.replace(/\D/g, "")}`,
    );
    if (!result.user)
      return Response.json({ error: result.error }, { status: result.status });
    const jar = await cookies();
    await destroySession(jar.get(COOKIE)?.value);
    jar.set(COOKIE, await createSession(result.user), cookieOptions(request));
    return Response.json({ user: result.user });
  } catch (error) {
    return failure(error);
  }
}
export async function PATCH(request: Request) {
  try {
    checkOrigin(request);
    const user = await requireUser(),
      input = object(await body(request));
    if (
      typeof input.oldPassword !== "string" ||
      input.oldPassword.length > 200 ||
      typeof input.password !== "string" ||
      input.password.length < 10 ||
      input.password.length > 128
    )
      throw new InputError("Password baru harus 10–128 karakter.");
    if (!(await changePassword(user, input.oldPassword, input.password)))
      throw new InputError("Password lama tidak sesuai.");
    (await cookies()).set(COOKIE, await createSession(user), cookieOptions(request));
    return Response.json({ saved: true });
  } catch (error) {
    return failure(error);
  }
}
export async function DELETE(request: Request) {
  try {
    checkOrigin(request);
    const jar = await cookies();
    await destroySession(jar.get(COOKIE)?.value);
    jar.delete(COOKIE);
    return Response.json({ saved: true });
  } catch (error) {
    return failure(error);
  }
}
