import { expect, it } from "vitest";
import { isExpired } from "../auth";

it("expired → true", () => expect(isExpired({ expiresAt: new Date(0) })).toBe(true));
it("future → false", () => expect(isExpired({ expiresAt: new Date(Date.now() + 1000) })).toBe(false));
it("null → false", () => expect(isExpired(null)).toBe(false));
