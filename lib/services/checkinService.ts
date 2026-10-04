// Check-in service (pilot): gate decisions, opening/closing, auto-confirm of
// stale closed check-ins (mock partner confirmation) and auto-close of
// check-ins past the venue window (spec §2, simplification №5).
// pilot-simplification: один активный чек-ин на пользователя; TZ = server local.
import { ApiError } from "@/lib/api";
import { getActiveSubscription } from "@/lib/services/subscriptionService";
import { windowFor, type WindowInput } from "@/lib/services/venueService";
import type { PrismaClient, Plan, Subscription } from "@prisma/client";

export type GateReason =
  | "venue_inactive"
  | "venue_closed"
  | "bad_code"
  | "already_active"
  | "no_subscription"
  | "subscription_expired"
  | "limit_reached";

// Pure decision input, assembled by openCheckIn from prisma lookups.
export type GateInput = {
  venueStatus: string;
  venueOpenNow: boolean;
  codeMatch: boolean;
  hasActiveCheckIn: boolean;
  activeSubscription: boolean;
  subscriptionPaidUntilPassed: boolean;
  planLimit: number;
  usedCount: number;
};

export type GateVerdict = { ok: true } | { ok: false; reason: GateReason };

// Verdict order matters: inactive → closed → bad_code → already_active →
// subscription stage → limit_reached. In the subscription stage,
// subscriptionPaidUntilPassed is checked BEFORE !activeSubscription, so a
// subscriber whose paidUntil has passed gets "subscription_expired";
// "no_subscription" applies only when there is no active subscription
// object AND paidUntil has not passed.
export function checkInGate(i: GateInput): GateVerdict {
  if (i.venueStatus !== "approved") return { ok: false, reason: "venue_inactive" };
  if (!i.venueOpenNow) return { ok: false, reason: "venue_closed" };
  if (!i.codeMatch) return { ok: false, reason: "bad_code" };
  if (i.hasActiveCheckIn) return { ok: false, reason: "already_active" };
  if (i.subscriptionPaidUntilPassed) return { ok: false, reason: "subscription_expired" };
  if (!i.activeSubscription) return { ok: false, reason: "no_subscription" };
  // limit 0 = unlimited
  if (i.planLimit !== 0 && i.usedCount >= i.planLimit) return { ok: false, reason: "limit_reached" };
  return { ok: true };
}

// Pure: has today's window for that closesAt already passed at `now`?
// Same time base as windowFor — server local.
const minutesOfDay = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

export function windowExpired(opened: Date, closesAt: string, now: Date): boolean {
  void opened; // expiry is anchored to today's closing time, not to openedAt
  const cur = now.getHours() * 60 + now.getMinutes();
  return cur >= minutesOfDay(closesAt);
}

// Pure: mock-SLA confirmation — a closed check-in older than slaMin confirms.
export function shouldAutoConfirm(
  closedAt: Date | null,
  now: Date,
  slaMin = 3,
): boolean {
  if (!closedAt) return false;
  return now.getTime() - closedAt.getTime() >= slaMin * 60_000;
}

// Closed >3 min ago → confirmed (partner silence = no objection).
// pilot-simplification: путь rejected остаётся партнёрскому флоу (Task 9).
export async function autoConfirmStale(prisma: PrismaClient, now: Date) {
  const cutoff = new Date(now.getTime() - 3 * 60_000);
  await prisma.checkIn.updateMany({
    where: { status: "closed", closedAt: { lte: cutoff } },
    data: { status: "confirmed" },
  });
}

// Open check-ins whose venue's closesAt (today) has passed → closed with
// closedAt = that closing timestamp. Pragmatic JS join, pilot scale.
export async function autoCloseExpired(prisma: PrismaClient, now: Date) {
  const stale = await prisma.checkIn.findMany({
    where: { status: "open" },
    include: { venue: { include: { hours: true } } },
  });
  if (stale.length === 0) return;
  // group by effective closesAt string → one updateMany per closing time
  const byClosesAt = new Map<string, string[]>();
  for (const c of stale) {
    const w = windowFor(c.venue as unknown as WindowInput, now);
    if (!windowExpired(c.openedAt, w.closesAt, now)) continue;
    const ids = byClosesAt.get(w.closesAt) ?? [];
    ids.push(c.id);
    byClosesAt.set(w.closesAt, ids);
  }
  for (const [closesAt, ids] of byClosesAt) {
    const [h, m] = closesAt.split(":").map(Number);
    const closedAt = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, m);
    await prisma.checkIn.updateMany({
      where: { id: { in: ids } },
      data: { status: "closed", closedAt },
    });
  }
}

// Chain-safety call sites (pilot): partnerToday (Task 9), listVenues-time
// autoClose, and the acknowledge part of closeCheckIn keep these helpers.

export async function openCheckIn(
  prisma: PrismaClient,
  user: { id: string },
  venueId: string,
  code: string,
): Promise<{ checkin: { id: string }; closesAt: string }> {
  const now = new Date();
  await autoCloseExpired(prisma, now); // close stale opens before gating

  const venue = await prisma.venue.findFirst({
    where: { id: venueId },
    include: { hours: true },
  });
  if (!venue) throw new ApiError(404, "venue_not_found");

  const w = windowFor(venue as unknown as WindowInput, now);
  const activeCheckIn = await prisma.checkIn.findFirst({
    where: { userId: user.id, status: "open" },
  });
  const sub: (Subscription & { plan: Plan }) | null = await getActiveSubscription(prisma, user.id);
  let subscriptionPaidUntilPassed = false;
  if (!sub) {
    const lastRunOut = await prisma.subscription.findFirst({
      where: { userId: user.id, paidUntil: { lte: now } },
    });
    subscriptionPaidUntilPassed = lastRunOut !== null;
  }
  const usedCount = sub
    ? await prisma.checkIn.count({
        where: { subscriptionId: sub.id, status: { not: "rejected" } },
      })
    : 0;

  const verdict = checkInGate({
    venueStatus: venue.status,
    venueOpenNow: w.open,
    codeMatch: code === venue.checkinCode,
    hasActiveCheckIn: activeCheckIn !== null,
    activeSubscription: sub !== null,
    subscriptionPaidUntilPassed,
    planLimit: sub?.plan.checkinLimit ?? 0,
    usedCount,
  });
  if (!verdict.ok) throw new ApiError(403, verdict.reason);

  const checkin = await prisma.checkIn.create({
    data: {
      userId: user.id,
      venueId,
      subscriptionId: sub?.id ?? null,
      status: "open",
    },
  });
  return { checkin, closesAt: w.closesAt };
}

export async function closeCheckIn(
  prisma: PrismaClient,
  user: { id: string },
  checkinId: string,
) {
  const c = await prisma.checkIn.findUnique({ where: { id: checkinId } });
  if (!c) throw new ApiError(404, "checkin_not_found");
  if (c.userId !== user.id) throw new ApiError(403, "forbidden");
  if (c.status !== "open") throw new ApiError(409, "checkin_not_open");

  const updated = await prisma.checkIn.update({
    where: { id: checkinId },
    data: { status: "closed", closedAt: new Date() },
  });
  await autoConfirmStale(prisma, new Date());
  return updated;
}
