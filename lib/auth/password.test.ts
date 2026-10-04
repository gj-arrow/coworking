import { expect, it } from "vitest";
import { hashPassword, verifyPassword } from "../auth";

it("hash/verify roundtrip", async () => {
  const h = await hashPassword("demo1234");
  expect(h).not.toContain("demo1234");
  await expect(verifyPassword("demo1234", h)).resolves.toBe(true);
  await expect(verifyPassword("wrong", h)).resolves.toBe(false);
});
