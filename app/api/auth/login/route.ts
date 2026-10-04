import type { NextRequest } from "next/server";
import { ApiError, jsonErr, jsonOk, readJson } from "@/lib/api";
import { createSession, sessionCookie, verifyPassword } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { loginSchema } from "@/lib/validation";

export async function POST(req: NextRequest) {
  try {
    const input = await readJson(req, loginSchema);
    const user = await prisma.user.findUnique({ where: { email: input.email.toLowerCase() } });
    if (!user || !(await verifyPassword(input.password, user.passwordHash))) {
      throw new ApiError(401, "bad_credentials");
    }
    const { token, expiresAt } = await createSession(prisma, user.id);
    const res = jsonOk({ id: user.id, email: user.email, name: user.name, role: user.role });
    res.cookies.set(sessionCookie(token, expiresAt));
    return res;
  } catch (e) {
    return jsonErr(e);
  }
}
