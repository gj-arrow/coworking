// POST /api/subscriptions — auth: subscribe the current user to a plan.
// Charges via the configured gateway and stores Subscription + Payment.
// 409 already_active / 404 plan_not_found / 401 unauthorized propagate.
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { jsonErr, readJson } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { subscribe } from "@/lib/services/subscriptionService";
import { subscribeSchema } from "@/lib/validation";

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser(req, prisma);
    const { planCode } = await readJson(req, subscribeSchema);
    const { subscription, payment } = await subscribe(prisma, user, planCode);
    return NextResponse.json({ subscription, payment }, { status: subscription ? 201 : 200 });
  } catch (e) {
    return jsonErr(e);
  }
}
