// Venue service (pilot): opening-window logic, client-side filtering, and the
// public list/card queries behind GET /api/venues. Occupancy = open check-ins.
import { ApiError } from "@/lib/api";
import type { PrismaClient } from "@prisma/client";

// pilot-simplification: TZ = server local, Minsk
export type Window = { open: boolean; opensAt: string; closesAt: string };

export type WindowInput = {
  defaultOpensAt: string;
  defaultClosesAt: string;
  hours: { weekday: number; opensAt: string; closesAt: string }[];
};

export type VenueFilters = {
  district?: string;
  minWifiMbps?: number;
  sockets?: boolean;
  quiet?: boolean;
  coffee?: boolean;
};

export type VenueListItem = {
  id: string;
  title: string;
  district: string;
  lat: number;
  lng: number;
  wifiMbps: number;
  hasSockets: boolean;
  quietZone: boolean;
  freeCoffee: boolean;
  capacitySeats: number;
  openSeatsNow: number;
  isOpenNow: boolean;
  opensAt: string;
  closesAt: string;
  status: string;
};

const minutesOfDay = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

// Is the venue open at the given moment? Weekday iso 1=Mon..7=Sun; a per-weekday
// hours row wins, otherwise the venue's defaults. Time base = server local.
export function windowFor(v: WindowInput, d: Date): Window {
  const iso = ((d.getDay() + 6) % 7) + 1; // 1=Mon … 7=Sun
  const row = v.hours.find((h) => h.weekday === iso);
  const opensAt = row?.opensAt ?? v.defaultOpensAt;
  const closesAt = row?.closesAt ?? v.defaultClosesAt;
  const cur = d.getHours() * 60 + d.getMinutes();
  const open = cur >= minutesOfDay(opensAt) && cur < minutesOfDay(closesAt);
  return { open, opensAt, closesAt };
}

// Pure, black-box filter: district equality, wifi threshold (strict >=),
// feature availability only when the filter flag is set.
export function filterVenues(list: VenueListItem[], f: VenueFilters): VenueListItem[] {
  return list.filter((v) => {
    if (f.district !== undefined && v.district !== f.district) return false;
    if (f.minWifiMbps !== undefined && v.wifiMbps < f.minWifiMbps) return false;
    if (f.sockets && !v.hasSockets) return false;
    if (f.quiet && !v.quietZone) return false;
    if (f.coffee && !v.freeCoffee) return false;
    return true;
  });
}

type VenueWithHours = {
  id: string;
  title: string;
  district: string;
  lat: number;
  lng: number;
  wifiMbps: number;
  hasSockets: boolean;
  quietZone: boolean;
  freeCoffee: boolean;
  capacitySeats: number;
  status: string;
  defaultOpensAt: string;
  defaultClosesAt: string;
  hours: { weekday: number; opensAt: string; closesAt: string }[];
};

const toListItem = (
  v: VenueWithHours,
  occupancy: number,
  now: Date,
): VenueListItem => {
  const w = windowFor(v, now);
  return {
    id: v.id,
    title: v.title,
    district: v.district,
    lat: v.lat,
    lng: v.lng,
    wifiMbps: v.wifiMbps,
    hasSockets: v.hasSockets,
    quietZone: v.quietZone,
    freeCoffee: v.freeCoffee,
    capacitySeats: v.capacitySeats,
    openSeatsNow: Math.max(0, v.capacitySeats - occupancy),
    isOpenNow: w.open,
    opensAt: w.opensAt,
    closesAt: w.closesAt,
    status: v.status,
  };
};

// Pilot amounts are small (13 venues) → fetch approved venues and open
// check-in counts, then filter/sort in JS, not SQL.
export async function listVenues(
  prisma: PrismaClient,
  filters: VenueFilters = {},
): Promise<VenueListItem[]> {
  const approved = await prisma.venue.findMany({
    where: { status: "approved" },
    include: {
      hours: true,
      _count: { select: { checkins: { where: { status: "open" } } } },
    },
  });
  const now = new Date();
  const items = approved.map((v) => toListItem(v, v._count.checkins, now));
  return sortByOpen(filterVenues(items, filters));
}

const sortByOpen = (list: VenueListItem[]): VenueListItem[] =>
  [...list].sort((a, b) => {
    if (a.isOpenNow !== b.isOpenNow) return a.isOpenNow ? -1 : 1;
    if (a.openSeatsNow !== b.openSeatsNow) return b.openSeatsNow - a.openSeatsNow;
    return a.title.localeCompare(b.title);
  });

// Public full card: approved-only, never exposes checkinCode (partners see it
// in their board, Task 14). Throws 404 venue_not_found when missing/not approved.
export async function getVenue(prisma: PrismaClient, id: string) {
  const v = await prisma.venue.findFirst({
    where: { id, status: "approved" },
    include: { hours: { orderBy: { weekday: "asc" } } },
  });
  if (!v) throw new ApiError(404, "venue_not_found");

  const occupancy = await prisma.checkIn.count({
    where: { venueId: id, status: "open" },
  });
  const w = windowFor(v, new Date());
  return {
    id: v.id,
    title: v.title,
    description: v.description,
    city: v.city,
    district: v.district,
    lat: v.lat,
    lng: v.lng,
    wifiMbps: v.wifiMbps,
    hasSockets: v.hasSockets,
    quietZone: v.quietZone,
    freeCoffee: v.freeCoffee,
    capacitySeats: v.capacitySeats,
    photos: v.photos,
    rulesText: v.rulesText,
    status: v.status,
    occupancyNow: occupancy,
    openSeatsNow: Math.max(0, v.capacitySeats - occupancy),
    isOpenNow: w.open,
    opensAt: w.opensAt,
    closesAt: w.closesAt,
    hours: v.hours.map((h) => ({ weekday: h.weekday, opensAt: h.opensAt, closesAt: h.closesAt })),
  };
}
