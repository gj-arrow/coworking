// POST /api/venues/:id/checkin — guest opens a check-in with the printed code.
// Requires a guest (guest role) session; replies { checkinId, endsAt }.
import type { NextRequest } from "next/server";
import { jsonErr, jsonOk, readJson } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { openCheckIn } from "@/lib/services/checkinService";
import { checkinSchema } from "@/lib/validation";

export async function POST(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await ctx.params;
    const user = await requireRole(req, prisma, "guest");
    const { code } = await readJson(req, checkinSchema);
    const { checkin, closesAt } = await openCheckIn(prisma, user, id, code);
    return jsonOk({ checkinId: checkin.id, endsAt: closesAt });
  } catch (e) {
    return jsonErr(e);
  }
}
