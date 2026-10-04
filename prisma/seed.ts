// Prisma 7 client needs a driver adapter; the app wiring lands in lib/db.ts in
// a later task (do not duplicate that there yet) — seed keeps its own instance.
import path from "node:path";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "@prisma/client";
import { hash } from "bcryptjs";
import { PLAN_LIMITS, SEED_PASSWORD, SEED_PLANS, SEED_USERS, SEED_VENUES } from "./seed-data.js";

const RULES_TEXT =
  "Guest code: quiet zone, one desk per guest, work window 12:00-17:00, free coffee or tea per check-in";

// Deterministic PRNG (mulberry32) — seed data must be reproducible.
function mulberry32(seed: number): () => number {
  let a = seed;
  return (): number => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Last calendar month relative to "now": [start, end) plus its YYYY-MM label.
function lastMonth(now: Date = new Date()): { start: Date; end: Date; label: string } {
  const start = new Date(now.getFullYear(), now.getMonth() - 1, 1, 0, 0, 0, 0);
  const end = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
  const label = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, "0")}`;
  return { start, end, label };
}

const pad4 = (n: number): string => String(n).padStart(4, "0");

async function main(): Promise<void> {
  const dbFile = path.resolve(import.meta.dirname, "..", "data", "app.db");
  const adapter = new PrismaBetterSqlite3({ url: dbFile.replaceAll("\\", "/") });
  const prisma = new PrismaClient({ adapter });

  try {
    // 1. Wipe tables in dependency order (children first).
    await prisma.payment.deleteMany();
    await prisma.checkIn.deleteMany();
    await prisma.subscription.deleteMany();
    await prisma.session.deleteMany();
    await prisma.venueHours.deleteMany();
    await prisma.poolEntry.deleteMany(); // Task 8 PoolService computes these on the fly
    await prisma.venue.deleteMany();
    await prisma.plan.deleteMany();
    await prisma.user.deleteMany();

    // 2. Users with hashed demo password.
    const passwordHash = await hash(SEED_PASSWORD, 10);
    const userByEmail = new Map<string, string>();
    for (const { email, name, role } of Object.values(SEED_USERS)) {
      const user = await prisma.user.create({ data: { email, name, role, passwordHash } });
      userByEmail.set(email, user.id);
    }

    // 3. Plans (unlimited → checkinLimit 0).
    const planByCode = new Map<string, { id: string; priceKop: number }>();
    for (const { code, titleEn, titleRu, priceKop } of SEED_PLANS) {
      const plan = await prisma.plan.create({
        data: { code, titleEn, titleRu, priceKop, checkinLimit: PLAN_LIMITS[code] ?? 0 },
      });
      planByCode.set(code, { id: plan.id, priceKop });
    }

    // 4. Venues (+ hours for weekdays 1..7 from the 12:00/17:00 defaults).
    for (const {
      title,
      district,
      lat,
      lng,
      wifiMbps,
      quietZone,
      freeCoffee,
      hasSockets,
      capacitySeats,
      checkinCode,
      status,
      owner,
      description,
    } of SEED_VENUES) {
      const partnerId = userByEmail.get(SEED_USERS[owner].email);
      if (!partnerId) throw new Error(`seed: partner "${owner}" missing`);
      await prisma.venue.create({
        data: {
          partnerId,
          title,
          description,
          city: "Minsk",
          district,
          lat,
          lng,
          wifiMbps,
          hasSockets,
          quietZone,
          freeCoffee,
          capacitySeats,
          defaultOpensAt: "12:00",
          defaultClosesAt: "17:00",
          rulesText: RULES_TEXT,
          checkinCode,
          status,
          hours: {
            create: [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({
              weekday,
              opensAt: "12:00",
              closesAt: "17:00",
            })),
          },
        },
      });
    }

    // 5. Demo activity for the last month — deterministic via mulberry32(42).
    //    12 payments (8×nomad, 3×daypass, 1×unlimited) by the demo guest, each
    //    with an expired subscription; 12 checkins linked to those subscriptions.
    //    PoolEntry rows are NOT created here (PoolService computes on the fly).
    const { start, end, label } = lastMonth();
    const daysInLastMonth = Math.round((end.getTime() - start.getTime()) / 86400000);
    const rnd = mulberry32(42);
    const randInt = (maxExclusive: number): number => Math.floor(rnd() * maxExclusive);

    const guest = await prisma.user.findUniqueOrThrow({ where: { email: SEED_USERS.guest.email } });
    const approvedVenues = await prisma.venue.findMany({ where: { status: "approved" } });
    const planMix: string[] = [...Array(8).fill("nomad"), ...Array(3).fill("daypass"), "unlimited"];

    for (let i = 0; i < 12; i += 1) {
      const plan = planByCode.get(planMix[i]!);
      if (!plan) throw new Error(`seed: plan "${planMix[i]}" missing`);
      const venue = approvedVenues[randInt(approvedVenues.length)]!;

      // openedAt: random day of the last month, time between 12:30 and 14:30.
      const minuteOfDay = 750 + randInt(121); // 12:30..14:30
      const openedAt = new Date(
        start.getFullYear(),
        start.getMonth(),
        1 + randInt(daysInLastMonth),
        Math.floor(minuteOfDay / 60),
        minuteOfDay % 60,
        0,
        0,
      );
      const durationMin = 60 + randInt(151); // 60..210 inclusive
      const closedAt = new Date(openedAt.getTime() + durationMin * 60000);
      const status = rnd() < 0.9 ? "confirmed" : "rejected";

      const subscription = await prisma.subscription.create({
        data: {
          userId: guest.id,
          planId: plan.id,
          status: "expired",
          startedAt: openedAt,
          paidUntil: new Date(end.getTime() - 1),
        },
      });
      await prisma.payment.create({
        data: {
          userId: guest.id,
          subscriptionId: subscription.id,
          planId: plan.id,
          amountKop: plan.priceKop,
          provider: "mock",
          receiptNo: `WB-${label}-${pad4(i + 1)}`,
          status: "paid",
          createdAt: openedAt,
        },
      });
      await prisma.checkIn.create({
        data: {
          userId: guest.id,
          venueId: venue.id,
          subscriptionId: subscription.id,
          openedAt,
          closedAt,
          status,
        },
      });
    }

    // 6. Summary (read back from the DB — real counts, not input lengths).
    const [users, venues, approved, plans, checkins, payments] = await Promise.all([
      prisma.user.count(),
      prisma.venue.count(),
      prisma.venue.count({ where: { status: "approved" } }),
      prisma.plan.count(),
      prisma.checkIn.count(),
      prisma.payment.count(),
    ]);
    console.log(`Seed summary: users=${users} venues=${venues} (${approved} approved) plans=${plans} checkins=${checkins} payments=${payments}`);
    console.log(`Seed done. Demo login: ${SEED_USERS.guest.email} / ${SEED_PASSWORD}`);
  } finally {
    await prisma.$disconnect();
  }
}

void main();
