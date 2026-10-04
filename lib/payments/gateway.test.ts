import { describe, expect, it } from "vitest";
import { getGateway, newReceiptNo } from "./gateway";

describe("getGateway", () => {
  it("no key → mock", () => {
    expect(getGateway({}).name).toBe("mock");
  });
  it("STRIPE_SECRET_KEY → stripe", () => {
    expect(getGateway({ STRIPE_SECRET_KEY: "sk_test_x" }).name).toBe("stripe");
  });
});

describe("newReceiptNo", () => {
  it("matches WB-YYYYMM-XXXX", () => {
    expect(newReceiptNo()).toMatch(/^WB-\d{6}-\d{4}$/);
  });
});
