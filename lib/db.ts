// Prisma 7 client singleton. The SQLite file location is anchored in
// prisma7.config.ts (single source of truth) — import its constant, do not
// re-derive the path here.
//
// Prisma 7 runtime requires a driver adapter; same pattern as prisma/seed.ts
// with the file URL taken from prisma7.config.ts.
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "@prisma/client";
import { DATABASE_FILE } from "@/prisma7.config";

const createClient = (): PrismaClient =>
  new PrismaClient({
    adapter: new PrismaBetterSqlite3({ url: DATABASE_FILE.replaceAll("\\", "/") }),
  });

// Reuse one client across dev hot reloads via globalThis (Next.js pattern);
// in production the module instance itself is the singleton.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma: PrismaClient = globalForPrisma.prisma ?? createClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
