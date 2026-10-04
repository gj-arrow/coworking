// Pilot subscription service: plans, paid periods, and one-shot subscribe.
// Signing up again while an active subscription exists → 409 already_active
// (the route just propagates it).
import { ApiError } from "@/lib/api";
import { getGateway, newReceiptNo } from "@/lib/payments/gateway";
import type { PrismaClient, Plan, Payment, Subscription } from "@prisma/client";

const DAY_MS = 24 * 60 * 60 * 1000;

// daypass → +24ч, otherwise → +1 calendar month.
export function planPeriod(code: string, startedAt: Date): Date {
  if (code === "daypass") {
    return new Date(startedAt.getTime() + DAY_MS);
  }
  const end = new Date(startedAt);
  end.setUTCMonth(end.getUTCMonth() + 1);
  return end;
}

export async function getActiveSubscription(
  prisma: PrismaClient,
  userId: string,
): Promise<(Subscription & { plan: Plan }) | null> {
  const now = new Date();
  // widened to include plan (Type Task 5 deferred this widening here)
  return prisma.subscription.findFirst({
    where: { userId, status: "active", paidUntil: { gt: now } },
    orderBy: { startedAt: "desc" },
    include: { plan: true },
  }) as Promise<(Subscription & { plan: Plan }) | null>;
}

// How many check-ins the subscription still has left. limit 0 = unlimited →
// Infinity. Only non-rejected check-ins consume the quota.
export async function remainingCheckins(
  prisma: PrismaClient,
  sub: Subscription | null,
): Promise<number> {
  if (!sub) return 0;
  const plan = await prisma.plan.findUniqueOrThrow({ where: { id: sub.planId } });
  if (plan.checkinLimit === 0) return Infinity;
  const used = await prisma.checkIn.count({
    where: { subscriptionId: sub.id, status: { not: "rejected" } },
  });
  return plan.checkinLimit - used;
}

// One-shot subscribe: charge first (mock is synchronous/self-contained), then
// the Payment, and — if paid — the Subscription + linking inside one
// transaction. Amount/provider/status on the Payment come from the gateway.
export async function subscribe(
  prisma: PrismaClient,
  user: { id: string },
  planCode: string,
): Promise<{ subscription: Subscription | null; payment: Payment }> {
  const plan = await prisma.plan.findUnique({ where: { code: planCode } });
  if (!plan) throw new ApiError(404, "plan_not_found");

  const active = await getActiveSubscription(prisma, user.id);
  if (active) throw new ApiError(409, "already_active");

  const startedAt = new Date();
  const paidUntil = planPeriod(plan.code, startedAt);
  const gw = getGateway(process.env);
  const receiptNo = newReceiptNo();
  const charge = await gw.charge(plan.priceKop, {
    userId: user.id,
    planId: plan.id,
    receiptNo,
  });

  return prisma.$transaction(async (tx) => {
    const payment = await tx.payment.create({
      data: {
        userId: user.id,
        subscriptionId: null,
        planId: plan.id,
        amountKop: plan.priceKop,
        provider: gw.name,
        receiptNo,
        status: charge.status,
      },
    });
    if (charge.status !== "paid") return { subscription: null, payment };
    const subscription = await tx.subscription.create({
      data: {
        userId: user.id,
        planId: plan.id,
        status: "active",
        startedAt,
        paidUntil,
      },
    });
    await tx.payment.update({ where: { id: payment.id }, data: { subscriptionId: subscription.id } });
    payment.subscriptionId = subscription.id;
    return { subscription, payment };
  });
}
