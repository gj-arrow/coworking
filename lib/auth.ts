// Session/auth helpers, shared by all API routes that need a user.
//
// pilot-simplification: bcryptjs вместо нативного bcrypt (Windows-независимость)
import bcrypt from "bcryptjs";
import type { NextRequest } from "next/server.js";
import type { ResponseCookie } from "next/dist/compiled/@edge-runtime/cookies";
import { PrismaClient, type User } from "@prisma/client";
import { ApiError } from "./api";

export const SESSION_COOKIE = "wb_session";
export type Role = "guest" | "partner" | "admin";

export const hashPassword = (pw: string) => bcrypt.hash(pw, 10);
export const verifyPassword = (pw: string, hash: string) => bcrypt.compare(pw, hash);

export function isExpired(s: { expiresAt: Date } | null, now = new Date()) {
  return !!s && s.expiresAt.getTime() <= now.getTime();
}

export async function createSession(prisma: PrismaClient, userId: string) {
  const token = crypto.randomUUID() + "." + crypto.randomUUID();
  const expiresAt = new Date(Date.now() + 30 * 86400000);
  await prisma.session.create({ data: { token, userId, expiresAt } });
  return { token, expiresAt };
}

export async function userFromToken(
  prisma: PrismaClient,
  token?: string | null,
): Promise<User | null> {
  if (!token) return null;
  const s = await prisma.session.findUnique({ where: { token }, include: { user: true } });
  if (!s || isExpired(s)) return null;
  return s.user;
}

export async function requireUser(req: NextRequest, prisma: PrismaClient): Promise<User> {
  const u = await userFromToken(prisma, req.cookies.get(SESSION_COOKIE)?.value);
  if (!u) throw new ApiError(401, "unauthorized");
  return u;
}

export async function requireRole(
  req: NextRequest,
  prisma: PrismaClient,
  ...roles: Role[]
): Promise<User> {
  const u = await requireUser(req, prisma);
  if (!roles.includes(u.role as Role)) throw new ApiError(403, "forbidden");
  return u;
}

// Response-cookie factory: routes attach it via res.cookies.set(sessionCookie(...)).
export function sessionCookie(token: string, expiresAt: Date): ResponseCookie {
  return {
    name: SESSION_COOKIE,
    value: token,
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  };
}
