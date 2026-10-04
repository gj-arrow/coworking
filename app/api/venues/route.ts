// GET /api/venues — public approved-venue list with optional filters:
// district (string), minWifiMbps (int), sockets/quiet/coffee (truthy "1").
// Sorting: open first, then more free seats, then title (in listVenues).
import type { NextRequest } from "next/server";
import { jsonErr, jsonOk } from "@/lib/api";
import { prisma } from "@/lib/db";
import { listVenues, type VenueFilters } from "@/lib/services/venueService";

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const f: VenueFilters = {};
    const district = sp.get("district");
    if (district) f.district = district;
    const wifi = sp.get("minWifiMbps");
    if (wifi) {
      const n = Number.parseInt(wifi, 10);
      if (!Number.isNaN(n)) f.minWifiMbps = n;
    }
    if (sp.get("sockets") === "1") f.sockets = true;
    if (sp.get("quiet") === "1") f.quiet = true;
    if (sp.get("coffee") === "1") f.coffee = true;
    return jsonOk({ venues: await listVenues(prisma, f) });
  } catch (e) {
    return jsonErr(e);
  }
}
