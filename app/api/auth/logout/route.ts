import type { NextRequest } from "next/server";
import { jsonErr, jsonOk } from "@/lib/api";
import { SESSION_COOKIE } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function POST(req: NextRequest) {
  try {
    const token = req.cookies.get(SESSION_COOKIE)?.value;
    if (token) {
      // deleteMany tolerates an already-deleted/unknown token (idempotent logout).
      await prisma.session.deleteMany({ where: { token } });
    }
    const res = jsonOk({ ok: true });
    res.cookies.set({
      name: SESSION_COOKIE,
      value: "",
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      expires: new Date(0),
    });
    return res;
  } catch (e) {
    return jsonErr(e);
  }
}
