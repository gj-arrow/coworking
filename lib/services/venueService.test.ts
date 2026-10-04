import { describe, expect, it } from "vitest";
import {
  filterVenues,
  windowFor,
  type VenueFilters,
  type VenueListItem,
  type WindowInput,
} from "./venueService";

// --- test helpers (self-contained by ruling: no separate testHelpers file) ---

let seq = 0;

export const baseVenue = (over: Partial<WindowInput> = {}): WindowInput => ({
  defaultOpensAt: "12:00",
  defaultClosesAt: "17:00",
  hours: [],
  ...over,
});

export const baseItem = (over: Partial<VenueListItem> = {}): VenueListItem => {
  seq += 1;
  return {
    id: `v${seq}`,
    title: "Test Venue",
    district: "center",
    lat: 53.9,
    lng: 27.56,
    wifiMbps: 100,
    hasSockets: true,
    quietZone: true,
    freeCoffee: true,
    capacitySeats: 10,
    openSeatsNow: 10,
    isOpenNow: true,
    opensAt: "12:00",
    closesAt: "17:00",
    status: "approved",
    ...over,
  };
};

// 2026-10-05 is a Monday → weekday iso = 1
const at = (h: number, m: number) => new Date(2026, 9, 5, h, m);

describe("windowFor", () => {
  it("window edges: open iff opensAt <= t < closesAt", () => {
    const v = baseVenue();
    expect(windowFor(v, at(11, 59)).open).toBe(false);
    expect(windowFor(v, at(12, 0)).open).toBe(true);
    expect(windowFor(v, at(16, 59)).open).toBe(true);
    expect(windowFor(v, at(17, 0)).open).toBe(false);
  });

  it("returns the effective opensAt/closesAt window", () => {
    const w = windowFor(baseVenue(), at(13, 0));
    expect(w.opensAt).toBe("12:00");
    expect(w.closesAt).toBe("17:00");
  });

  it("uses the weekday hours row when present (2026-10-05 → weekday 1)", () => {
    const v = baseVenue({
      hours: [{ weekday: 1, opensAt: "09:00", closesAt: "18:00" }],
    });
    const w = windowFor(v, at(10, 0));
    expect(w.open).toBe(true);
    expect(w.opensAt).toBe("09:00");
    expect(w.closesAt).toBe("18:00");
  });

  it("falls back to defaults when the weekday has no row", () => {
    const v = baseVenue({
      hours: [{ weekday: 2, opensAt: "09:00", closesAt: "18:00" }], // Tuesday
    });
    expect(windowFor(v, at(10, 0)).open).toBe(false);
  });

  it("treats Sunday as weekday 7", () => {
    const sun = new Date(2026, 9, 11, 12, 0); // 2026-10-11, Sunday
    const v = baseVenue({ hours: [{ weekday: 7, opensAt: "12:00", closesAt: "17:00" }] });
    expect(windowFor(v, sun).open).toBe(true);
  });
});

describe("filterVenues", () => {
  it("minWifiMbps is strict >=: excludes 45 and 49, keeps 50", () => {
    const list = [
      baseItem({ id: "a", wifiMbps: 45 }),
      baseItem({ id: "b", wifiMbps: 49 }),
      baseItem({ id: "c", wifiMbps: 50 }),
      baseItem({ id: "d", wifiMbps: 80 }),
    ];
    const res = filterVenues(list, { minWifiMbps: 50 });
    expect(res.map((v) => v.id).sort()).toEqual(["c", "d"]);
  });

  it('district "nemiga" leaves 3 nemiga venues (incl. spec case "Nemiga Loft")', () => {
    // seed-shaped list: 3 approved nemiga + 1 approved each zybitskaya/center
    const list = [
      baseItem({ id: "ostrov", title: "Ostrov Brunch", district: "nemiga", wifiMbps: 80 }),
      baseItem({ id: "loft", title: "Nemiga Loft", district: "nemiga", wifiMbps: 45 }),
      baseItem({ id: "trinity", title: "Trinity Sweets", district: "nemiga", wifiMbps: 65 }),
      baseItem({ id: "lumen", title: "Lumen Eatery", district: "zybitskaya", wifiMbps: 120 }),
      baseItem({ id: "gall", title: "Galleria Café", district: "center", wifiMbps: 95 }),
    ];
    const res = filterVenues(list, { district: "nemiga" });
    expect(res).toHaveLength(3);
    expect(res.every((v) => v.district === "nemiga")).toBe(true);
  });

  it("district + minWifiMbps combined: nemiga ≥ 50 excludes Nemiga Loft (45)", () => {
    const list = [
      baseItem({ id: "ostrov", title: "Ostrov Brunch", district: "nemiga", wifiMbps: 80 }),
      baseItem({ id: "loft", title: "Nemiga Loft", district: "nemiga", wifiMbps: 45 }),
      baseItem({ id: "trinity", title: "Trinity Sweets", district: "nemiga", wifiMbps: 65 }),
      baseItem({ id: "lumen", title: "Lumen Eatery", district: "zybitskaya", wifiMbps: 120 }),
      baseItem({ id: "gall", title: "Galleria Café", district: "center", wifiMbps: 95 }),
    ];
    const res = filterVenues(list, { district: "nemiga", minWifiMbps: 50 });
    expect(res.map((v) => v.id).sort()).toEqual(["ostrov", "trinity"]);
  });

  it("boolean feature filters keep venues that have the feature when requested", () => {
    const list = [
      baseItem({ id: "q", quietZone: true }),
      baseItem({ id: "sq", quietZone: false, hasSockets: true }),
      baseItem({ id: "nq", quietZone: false, hasSockets: false }),
      baseItem({ id: "c", quietZone: false, freeCoffee: false }),
    ];
    const f: VenueFilters = {};
    expect(filterVenues(list, { quiet: true }).map((v) => v.id)).toEqual(["q"]);
    expect(filterVenues(list, { sockets: true }).map((v) => v.id).sort()).toEqual(["c", "q", "sq"]);
    expect(filterVenues(list, { coffee: true }).map((v) => v.id).sort()).toEqual(["nq", "q", "sq"]);
  });

  it("unknown district → empty list", () => {
    expect(filterVenues([baseItem({ district: "center" })], { district: "fusion" })).toEqual([]);
  });

  it("no filters → unchanged list", () => {
    const list = [baseItem(), baseItem()];
    expect(filterVenues(list, {})).toEqual(list);
  });
});
