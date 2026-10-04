import { describe, expect, it } from "vitest";
import { planPeriod } from "./subscriptionService";

describe("planPeriod", () => {
  it("daypass → +24h", () => {
    const s = new Date("2026-10-04T09:00:00Z");
    expect(planPeriod("daypass", s).toISOString()).toBe("2026-10-05T09:00:00.000Z");
  });
  it("nomad → +1 month", () => {
    const s = new Date("2026-10-04T09:00:00Z");
    expect(planPeriod("nomad", s).getUTCMonth()).toBe(10); // November
  });
});
