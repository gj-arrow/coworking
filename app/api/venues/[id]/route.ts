// GET /api/venues/:id — public venue card (approved only).
// 404 venue_not_found when missing or not approved; no checkinCode exposure.
import type { NextRequest } from "next/server";
import { jsonErr, jsonOk } from "@/lib/api";
import { prisma } from "@/lib/db";
import { getVenue } from "@/lib/services/venueService";

export async function GET(
  _req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await ctx.params;
    return jsonOk(await getVenue(prisma, id));
  } catch (e) {
    return jsonErr(e);
  }
}
