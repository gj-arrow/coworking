// POST /api/checkins/:id/close — the owner closes their open check-in.
import type { NextRequest } from "next/server";
import { jsonErr, jsonOk } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { closeCheckIn } from "@/lib/services/checkinService";

export async function POST(
  _req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await ctx.params;
    const user = await requireUser(_req, prisma);
    await closeCheckIn(prisma, user, id);
    return jsonOk({ status: "closed" });
  } catch (e) {
    return jsonErr(e);
  }
}
