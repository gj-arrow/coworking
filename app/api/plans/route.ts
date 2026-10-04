// GET /api/plans — public list of subscription plans (Task 13 renders these).
import { jsonErr, jsonOk } from "@/lib/api";
import { prisma } from "@/lib/db";

export async function GET() {
  try {
    const plans = await prisma.plan.findMany({
      orderBy: { priceKop: "asc" },
      select: { code: true, titleEn: true, titleRu: true, priceKop: true, checkinLimit: true },
    });
    return jsonOk(plans);
  } catch (e) {
    return jsonErr(e);
  }
}
