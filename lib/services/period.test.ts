import { describe, expect, it } from "vitest";
import { planPeriod } from "./subscriptionService";

// Edge cases for the paid period beyond the nominal dates in
// subscriptionService.test.ts.
describe("planPeriod edges", () => {
  it("day + time are preserved month-over-month", () => {
    const s = new Date("2026-10-04T09:00:00Z");
    expect(planPeriod("unlimited", s).toISOString()).toBe("2026-11-04T09:00:00.000Z");
  });
  it("December rolls into the next year", () => {
    const s = new Date("2026-12-15T00:00:00Z");
    const end = planPeriod("nomad", s);
    expect(end.getUTCFullYear()).toBe(2027);
    expect(end.getUTCMonth()).toBe(0); // January
  });
});
