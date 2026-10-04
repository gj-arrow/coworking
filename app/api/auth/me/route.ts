import type { NextRequest } from "next/server";
import { jsonErr, jsonOk } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function GET(req: NextRequest) {
  try {
    const user = await requireUser(req, prisma);
    return jsonOk({ id: user.id, email: user.email, name: user.name, role: user.role });
  } catch (e) {
    return jsonErr(e);
  }
}
