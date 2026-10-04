import type { NextRequest } from "next/server";
import { ApiError, jsonErr, jsonOk, readJson } from "@/lib/api";
import { createSession, hashPassword, sessionCookie } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { registerSchema } from "@/lib/validation";

export async function POST(req: NextRequest) {
  try {
    const input = await readJson(req, registerSchema);
    const email = input.email.toLowerCase();
    // Pre-check for the clean 409; the DB unique constraint stays as backstop.
    if (await prisma.user.findUnique({ where: { email } })) {
      throw new ApiError(409, "email_taken");
    }
    const passwordHash = await hashPassword(input.password);
    const user = await prisma.user.create({
      data: { email, passwordHash, name: input.name, role: input.role },
    });
    const { token, expiresAt } = await createSession(prisma, user.id);
    const res = jsonOk({ id: user.id, email: user.email, name: user.name, role: user.role });
    res.cookies.set(sessionCookie(token, expiresAt));
    return res;
  } catch (e) {
    return jsonErr(e);
  }
}
