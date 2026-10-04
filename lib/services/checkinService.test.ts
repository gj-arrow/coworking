import { describe, expect, it } from "vitest";
import {
  checkInGate,
  shouldAutoConfirm,
  windowExpired,
  type GateInput,
} from "./checkinService";

// --- helpers (self-contained; pure only, no DB in unit tests) ---

const gate = (over: Partial<GateInput> = {}): GateInput => ({
  venueStatus: "approved",
  venueOpenNow: true,
  codeMatch: true,
  hasActiveCheckIn: false,
  activeSubscription: true,
  subscriptionPaidUntilPassed: false,
  planLimit: 0,
  usedCount: 0,
  ...over,
});

describe("checkInGate", () => {
  // order: inactive → closed → bad_code → already_active → subscription → limit
  it.each([
    ["all ok → ok", gate(), { ok: true }],
    [
      "no subscription → no_subscription",
      gate({ activeSubscription: false }),
      { ok: false, reason: "no_subscription" },
    ],
    [
      "planLimit 10, used 10 → limit_reached",
      gate({ planLimit: 10, usedCount: 10 }),
      { ok: false, reason: "limit_reached" },
    ],
    [
      "planLimit 0 (unlimited), used 999 → ok",
      gate({ planLimit: 0, usedCount: 999 }),
      { ok: true },
    ],
    [
      "active check-in exists → already_active",
      gate({ hasActiveCheckIn: true }),
      { ok: false, reason: "already_active" },
    ],
    [
      "wrong code → bad_code",
      gate({ codeMatch: false }),
      { ok: false, reason: "bad_code" },
    ],
    [
      "outside window → venue_closed",
      gate({ venueOpenNow: false }),
      { ok: false, reason: "venue_closed" },
    ],
    [
      "venue paused → venue_inactive",
      gate({ venueStatus: "paused" }),
      { ok: false, reason: "venue_inactive" },
    ],
    [
      "paid until yesterday → subscription_expired",
      gate({ subscriptionPaidUntilPassed: true }),
      { ok: false, reason: "subscription_expired" },
    ],
    [
      "order: paidUntil passed beats no_subscription (expired, not lapsed-then-none)",
      gate({ activeSubscription: false, subscriptionPaidUntilPassed: true }),
      { ok: false, reason: "subscription_expired" },
    ],
    // verdict ORDER pinning (table above alone wouldn't catch reorderings)
    [
      "order: inactive beats closed and bad_code",
      gate({ venueStatus: "paused", venueOpenNow: false, codeMatch: false }),
      { ok: false, reason: "venue_inactive" },
    ],
    [
      "order: closed beats bad_code and already_active",
      gate({ venueOpenNow: false, codeMatch: false, hasActiveCheckIn: true }),
      { ok: false, reason: "venue_closed" },
    ],
    [
      "order: bad_code beats already_active and subscription states",
      gate({
        codeMatch: false,
        hasActiveCheckIn: true,
        activeSubscription: false,
      }),
      { ok: false, reason: "bad_code" },
    ],
    [
      "order: already_active beats no_subscription and limit_reached",
      gate({
        hasActiveCheckIn: true,
        activeSubscription: false,
        planLimit: 10,
        usedCount: 10,
      }),
      { ok: false, reason: "already_active" },
    ],
    [
      "order: no_subscription beats limit_reached",
      gate({ activeSubscription: false, planLimit: 10, usedCount: 10 }),
      { ok: false, reason: "no_subscription" },
    ],
  ])("%s", (_label, input, expected) => {
    expect(checkInGate(input)).toEqual(expected);
  });
});

describe("shouldAutoConfirm", () => {
  const closedAt = new Date(2026, 9, 5, 14, 0);
  it("under 3 min → false", () => {
    expect(shouldAutoConfirm(closedAt, new Date(2026, 9, 5, 14, 2, 59))).toBe(false);
  });
  it("exactly 3 min boundary → true (>=)", () => {
    expect(shouldAutoConfirm(closedAt, new Date(2026, 9, 5, 14, 3, 0))).toBe(true);
  });
  it("over 3 min → true", () => {
    expect(shouldAutoConfirm(closedAt, new Date(2026, 9, 5, 14, 5, 0))).toBe(true);
  });
  it("custom slaMin is honored", () => {
    expect(shouldAutoConfirm(closedAt, new Date(2026, 9, 5, 14, 9, 59), 10)).toBe(false);
    expect(shouldAutoConfirm(closedAt, new Date(2026, 9, 5, 14, 10, 0), 10)).toBe(true);
  });
  it("null-safe: null closedAt → false (never confirms)", () => {
    expect(shouldAutoConfirm(null, new Date())).toBe(false);
  });
});

describe("windowExpired", () => {
  const opened = new Date(2026, 9, 5, 12, 30);
  it("now before closesAt → false", () => {
    expect(windowExpired(opened, "17:00", new Date(2026, 9, 5, 16, 59))).toBe(false);
  });
  it("exactly closesAt → true", () => {
    expect(windowExpired(opened, "17:00", new Date(2026, 9, 5, 17, 0))).toBe(true);
  });
  it("after closesAt → true", () => {
    expect(windowExpired(opened, "17:00", new Date(2026, 9, 5, 23, 59))).toBe(true);
  });
  it("uses the closesAt string argument (per-venue effective window)", () => {
    expect(windowExpired(opened, "20:00", new Date(2026, 9, 5, 18, 0))).toBe(false);
    expect(windowExpired(opened, "20:00", new Date(2026, 9, 5, 20, 0))).toBe(true);
  });
});
