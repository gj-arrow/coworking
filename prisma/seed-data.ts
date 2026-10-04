// Demo seed data — pure data, no business logic (Task 16 e2e imports these).
// Всё фиктивно для пилота: названия придуманные, координаты — реальные окрестности Минска.

export const SEED_PASSWORD = "demo1234";

export const SEED_USERS = {
  guest: { email: "guest@demo.by", name: "Guest Demo", role: "guest" },
  partner: { email: "partner@demo.by", name: "Partner Demo", role: "partner" },
  partner2: { email: "partner2@demo.by", name: "Partner Two", role: "partner" },
  admin: { email: "admin@demo.by", name: "Admin Demo", role: "admin" },
} as const;

export type SeedVenue = {
  slug: string;
  title: string;
  district: "zybitskaya" | "oktyabrskaya" | "nemiga" | "center";
  lat: number;
  lng: number;
  wifiMbps: number;
  quietZone: boolean;
  freeCoffee: boolean;
  hasSockets: boolean;
  capacitySeats: number;
  checkinCode: string;
  status: "approved" | "moderation";
  owner: "partner" | "partner2";
  description: string;
};

export const SEED_VENUES: SeedVenue[] = [
  { slug: "lumen", title: "Lumen Eatery", district: "zybitskaya", lat: 53.9042, lng: 27.5581, wifiMbps: 120, quietZone: true, freeCoffee: true, hasSockets: true, capacitySeats: 24, checkinCode: "630101", status: "approved", owner: "partner", description: "Bright loft by the window line" },
  { slug: "bench", title: "Bench Coffee Bar", district: "zybitskaya", lat: 53.9048, lng: 27.5602, wifiMbps: 85, quietZone: true, freeCoffee: true, hasSockets: true, capacitySeats: 14, checkinCode: "630102", status: "approved", owner: "partner", description: "Espresso bar with a quiet corner" },
  { slug: "fugas", title: "Fugas Kitchen", district: "zybitskaya", lat: 53.9056, lng: 27.5569, wifiMbps: 100, quietZone: false, freeCoffee: true, hasSockets: true, capacitySeats: 18, checkinCode: "630103", status: "approved", owner: "partner", description: "Spacious hall, lunch till 16:00" },
  { slug: "terra", title: "Terra Nova", district: "oktyabrskaya", lat: 53.8948, lng: 27.5701, wifiMbps: 90, quietZone: true, freeCoffee: true, hasSockets: true, capacitySeats: 20, checkinCode: "630104", status: "approved", owner: "partner", description: "Hip cafe on the gallery street" },
  { slug: "sady", title: "Sady Café", district: "oktyabrskaya", lat: 53.8955, lng: 27.5722, wifiMbps: 70, quietZone: true, freeCoffee: false, hasSockets: true, capacitySeats: 12, checkinCode: "630105", status: "approved", owner: "partner", description: "Small and very quiet" },
  { slug: "grun", title: "Grunwald Hall", district: "oktyabrskaya", lat: 53.8939, lng: 27.5687, wifiMbps: 60, quietZone: false, freeCoffee: true, hasSockets: true, capacitySeats: 16, checkinCode: "630106", status: "approved", owner: "partner", description: "Wide tables, big windows" },
  { slug: "ostrov", title: "Ostrov Brunch", district: "nemiga", lat: 53.9058, lng: 27.5466, wifiMbps: 80, quietZone: false, freeCoffee: true, hasSockets: true, capacitySeats: 22, checkinCode: "630107", status: "approved", owner: "partner", description: "Brunch till late, huge hall" },
  { slug: "loft", title: "Nemiga Loft", district: "nemiga", lat: 53.9063, lng: 27.5478, wifiMbps: 45, quietZone: true, freeCoffee: true, hasSockets: true, capacitySeats: 10, checkinCode: "630108", status: "approved", owner: "partner2", description: "Soft-light studio cafe" },
  { slug: "trinity", title: "Trinity Sweets", district: "nemiga", lat: 53.9040, lng: 27.5489, wifiMbps: 65, quietZone: true, freeCoffee: true, hasSockets: true, capacitySeats: 12, checkinCode: "630109", status: "approved", owner: "partner", description: "Dessert bar with workspace seats" },
  { slug: "gall", title: "Galleria Café", district: "center", lat: 53.9011, lng: 27.5618, wifiMbps: 95, quietZone: false, freeCoffee: true, hasSockets: true, capacitySeats: 20, checkinCode: "630110", status: "approved", owner: "partner", description: "Inside the gallery passage" },
  { slug: "ploh", title: "Ploshcha Vitals", district: "center", lat: 53.9005, lng: 27.5589, wifiMbps: 110, quietZone: true, freeCoffee: true, hasSockets: true, capacitySeats: 14, checkinCode: "630111", status: "approved", owner: "partner", description: "Quiet zone on the second floor" },
  { slug: "vict", title: "Victory Ave Deli", district: "center", lat: 53.8983, lng: 27.5650, wifiMbps: 75, quietZone: false, freeCoffee: true, hasSockets: true, capacitySeats: 16, checkinCode: "630112", status: "approved", owner: "partner", description: "Deli with long bar desks" },
  { slug: "yard", title: "Zybitskaya Yard", district: "zybitskaya", lat: 53.9060, lng: 27.5597, wifiMbps: 100, quietZone: true, freeCoffee: true, hasSockets: true, capacitySeats: 18, checkinCode: "630199", status: "moderation", owner: "partner2", description: "New courtyard cafe, pending review" },
];

export const SEED_PLANS = [
  { code: "daypass", titleEn: "Day Pass", titleRu: "Дневной пропуск", priceKop: 2900 },
  { code: "nomad", titleEn: "Nomad", titleRu: "Номад", priceKop: 12900 },
  { code: "unlimited", titleEn: "Unlimited", titleRu: "Безлимит", priceKop: 19900 },
] as const;

export const PLAN_LIMITS: Record<string, number> = { daypass: 1, nomad: 10, unlimited: 0 };
