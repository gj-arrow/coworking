// Prisma 7 config: the datasource url lives here, not in schema.prisma.
// .env is not auto-loaded by the Prisma 7 CLI (no dotenv dependency in this
// repo), so we load it with Node's built-in loader.
//
// The legacy DATABASE_URL in .env is "file:../data/app.db" (Pre-v7 semantics:
// relative to prisma/). With Prisma 7 the url is resolved relative to the CLI
// working directory, so "../data" would escape the repo. We anchor the file to
// the repo layout (data/app.db) regardless of the .env value.
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "prisma/config";

try {
  process.loadEnvFile();
} catch {
  // no .env — DATABASE_URL can still come from the process environment
}

// Normally import.meta.dirname (repo root, since this file sits there). Under
// Next's bundler import.meta is rewritten and dirname is undefined, so fall
// back to import.meta.url, then to cwd (all our CLI/dev runs start here).
const here =
  import.meta.dirname ??
  (import.meta.url ? path.dirname(fileURLToPath(import.meta.url)) : undefined) ??
  process.cwd();

export const DATABASE_FILE = path.resolve(here, "data", "app.db");
export const DATABASE_URL = `file:${DATABASE_FILE.replaceAll("\\", "/")}`;

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: DATABASE_URL,
  },
});
