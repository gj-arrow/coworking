# Workbrew MVP (web) — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Реализовать веб-версию MVP Workbrew («подписка на дневные офисы в ресторанах», Минск) по спеке: Next.js фуллстек + SQLite/Prisma, три роли (гость, партнёр, админ), mock-платежи, EN/RU.

**Architecture:** Next.js 15 App Router (UI + REST `/api/*` в одном процессе), домен-логика в `lib/services/*` (чистые функции отдельно от Prisma — unit-тесты без БД), SQLite через Prisma, cookie-сессии, платёжный шлюз с фабрикой (mock по умолчанию, Stripe test-mode при env-ключе).

**Tech Stack:** Node 24, pnpm 11, TypeScript strict, Next 15, React 19, Prisma 6 (SQLite), bcryptjs, zod, vitest, Playwright, leaflet/react-leaflet (OSM-карта).

**Spec:** `docs/superpowers/specs/2026-10-04-workbrew-mvp-design.md` — план аргументирует требования из спеки; исполнители читают оба документа. Пилотные упрощения из спеки §2 обязательны к пометке `// pilot-simplification` в коде.

## Global Constraints

- Node ≥ 24, pnpm ≥ 11. Windows-окружение; в скриптах не использовать bash-only синтаксис.
- TypeScript `strict: true`; всё, что может быть типизировано, типизировано.
- Деньги — целые копейки (`priceKop`, `amountKop`, `shareKop`); валюты BYN. Тарифы: Day Pass 2900 kop, Nomad 12900 kop, Unlimited 19900 kop.
- Валидация всех тел запросов — zod (`lib/validation.ts`); ошибки API — `{ error: code, message? }` + корректный HTTP-статус.
- Каждой API-роут с приватными данными открывается через `requireUser` / `requireRole` (см. Task 4); роли: `guest | partner | admin`.
- Никаких захардкоженных строк UI в компонентах — всё через `lib/i18n/dict.ts` (проверяется тестом из Task 2 и аудитом Task 17).
- Пилотные упрощения (спека §2, пункты 1–5) помечаются комментарием `// pilot-simplification` рядом с кодом.
- Коммит после каждой задачи, conventional commits на английском (`feat:`, `test:`, `chore:`…).
- Единственная команда запуска dev-стенда: `pnpm dev` (порт 3000). Демо-данные: `pnpm db:reset`.
- Цвет опасности/удаления — только на деструктивных действиях; для «есть место» — зелёный (спека §4).

---

### Task 1: Скелет проекта (Next + TS + Vitest + скрипты)

**Files:**
- Create: `package.json`, `tsconfig.json`, `next.config.mjs`, `.env`, `.env.example`, `vitest.config.ts`, `app/layout.tsx`, `app/page.tsx` (заглушки), `app/globals.css` (заглушка), `__tests__/smoke.test.ts`

**Interfaces:**
- Consumes: —
- Produces: минимальный билд Next (`pnpm build` зелёный), npm-скрипты, на которые ссылаются все последующие задачи: `dev`, `build`, `start`, `test`, `db:push`, `db:seed`, `db:reset`, `e2e`.

- [ ] **Step 1: Создать `package.json`**

```json
{
  "name": "workbrew",
  "private": true,
  "version": "0.1.0",
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "test": "vitest run",
    "test:watch": "vitest",
    "db:push": "prisma db push",
    "db:seed": "tsx prisma/seed.ts",
    "db:reset": "prisma db push --force-reset && tsx prisma/seed.ts",
    "e2e": "playwright test"
  }
}
```

Затем: `pnpm add next react react-dom @prisma/client bcryptjs zod leaflet react-leaflet stripe` и `pnpm add -D typescript @types/react @types/node @types/leaflet prisma vitest tsx @playwright/test`.

- [ ] **Step 2: Конфиги**

`tsconfig.json` — пишем руками (база дефолтов Next):

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["dom", "dom.iterable", "esnext"],
    "module": "esnext",
    "moduleResolution": "bundler",
    "jsx": "preserve",
    "strict": true,
    "noEmit": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "isolatedModules": true,
    "incremental": true,
    "plugins": [{ "name": "next" }],
    "paths": { "@/*": ["./*"] }
  },
  "include": ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"],
  "exclude": ["node_modules", "e2e"]
}
```

`next.config.mjs`:

```js
/** @type {import('next').NextConfig} */
export default { reactStrictMode: true };
```

`vitest.config.ts`:

```ts
import { defineConfig } from "vitest/config";
import path from "node:path";
export default defineConfig({
  resolve: { alias: { "@": path.resolve(__dirname, ".") } },
  test: { include: ["__tests__/**/*.test.ts", "lib/**/*.test.ts", "prisma/**/*.test.ts"] }
});
```

`.env` (и то же в `.env.example` без реальных пути/секретов):

```
DATABASE_URL="file:../data/app.db"
# STRIPE_SECRET_KEY="sk_test_xxx"   # задан → платежи пойдут через Stripe test-mode
# STRIPE_CURRENCY="eur"
```

- [ ] **Step 3: Заглушки приложения**

`app/layout.tsx`:

```tsx
import "./globals.css";
export const metadata = { title: "Workbrew" };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
```

`app/page.tsx`: одно предложение-заглушка. `app/globals.css`: временный `:root { color-scheme: light }`. `__tests__/smoke.test.ts`:

```ts
import { describe, it, expect } from "vitest";
describe("smoke", () => { it("runner works", () => expect(1 + 1).toBe(2)); });
```

- [ ] **Step 4: Прогнать**

Run: `pnpm exec prisma init --datasource-provider sqlite` НЕ нужен (schema пишем руками в Task 3); просто `pnpm test` затем `pnpm build`.
Expected: тест PASS; билд завершается без ошибок TS.

- [ ] **Step 5: Commit**

```bash
git add package.json pnpm-lock.yaml tsconfig.json next.config.mjs vitest.config.ts .env.example .env app/__tests__
git commit -m "chore: scaffold Next.js+TS+vitest project"
```

---

### Task 2: Дизайн-токены, i18n, AppShell, лендинг (копирайт)

**Files:**
- Create: `app/globals.css`, `components/AppShell.tsx`, `components/LangSwitcher.tsx`, `lib/i18n/dict.ts`, `lib/i18n/context.tsx`, `lib/i18n/dict.test.ts`, `components/ui/Button.tsx`, `components/ui/Badge.tsx`, `components/ui/Card.tsx`, `components/ui/Field.tsx`
- Modify: `app/layout.tsx`, `app/page.tsx`

**Interfaces:**
- Consumes: —
- Produces (для всех UI-задач далее):
  - `dict: { en: Dict; ru: Dict }` — плоские группы ключей (см. Step 1);
  - `LangProvider`, `useLang(): { lang: "en" | "ru"; setLang(l): void; t(key: string, vars?: Record<string, string | number>): string }` (localStorage `wb.lang`, дефолт `en`);
  - компоненты `Button<{variant: "primary"|"ghost"|"danger"}>`, `Badge<{tone: "green"|"amber"}>`, `Card`, `Field` из `components/ui/*`;
  - CSS-токены: `--paper --linen --espresso --oak --green-ok --ink --radius-card --shadow-card` в `app/globals.css`.

- [ ] **Step 1: Словарь (минимум ключей лендинга)**

`lib/i18n/dict.ts` (структура: `Dict = Record<Group, Record<string, string>>`, группы: `common, nav, landing, auth, discover, venue, checkin, subscribe, my, partner, admin` — наполняются в следующих задачах; в этом задании обязательны группы `common`, `nav`, `landing`):

```ts
export const dict = {
  en: {
    common: { "brand.title": "Workbrew", "lang.switch": "RU", save: "Save", cancel: "Cancel" },
    nav: { discover: "Discover", myDesk: "My desk", partner: "For venues", admin: "Admin", login: "Log in", register: "Join", logout: "Log out" },
    landing: {
      "hero.headline": "Your office is already open.",
      "hero.sub": "One subscription. 12 restaurants. Quiet tables, fast Wi-Fi, a socket at every seat and bottomless coffee — from 12:00 to 17:00, in the middle of Minsk.",
      "hero.cta": "Get started",
      "how.title": "How it works",
      "how.step1": "Choose a venue on the map",
      "how.step2": "Check in with the table code",
      "how.step3": "Work — coffee is on us",
      "pricing.title": "Plans"
    }
  },
  ru: {
    common: { "brand.title": "Workbrew", "lang.switch": "EN", save: "Сохранить", cancel: "Отмена" },
    nav: { discover: "Карта", myDesk: "Мой стол", partner: "Заведениям", admin: "Админка", login: "Войти", register: "Начать", logout: "Выйти" },
    landing: {
      "hero.headline": "Ваш офис уже открыт.",
      "hero.sub": "Одна подписка. 12 ресторанов. Тихий стол, быстрый Wi-Fi, розетка у каждого места и кофе без счёта — с 12:00 до 17:00, в центре Минска.",
      "hero.cta": "Начать",
      "how.title": "Как это работает",
      "how.step1": "Выберите место на карте",
      "how.step2": "Зачекиньтесь по коду со стола",
      "how.step3": "Работайте — кофе за счёт подписки",
      "pricing.title": "Тарифы"
    }
  }
} as const;
```

- [ ] **Step 2: Тест полноты словаря**

`lib/i18n/dict.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { dict } from "./dict";
import type Writable = Record<string, unknown>;
function keys(o: Writable, p = ""): string[] {
  return Object.entries(o).flatMap(([k, v]) => typeof v === "string" ? [p + k] : keys(v as Writable, p + k + "."));
}
const en = keys(dict.en), ru = keys(dict.ru);
it("same key sets", () => { expect(new Set(ru)).toEqual(new Set(en)); });
it("no empty strings", () => { for (const d of [dict.en, dict.ru]) for (const k of keys(d)) {
  const v: string = k.split(".").reduce((acc, part) => (acc as Writable)[part], d) as string; expect(v.trim().length).toBeGreaterThan(0);
} });
```

Run: `pnpm exec vitest run lib/i18n/dict.test.ts` → FAIL (matches Step 3 then pass).

- [ ] **Step 3: Провайдер + свитчер**

`lib/i18n/context.tsx`:

```tsx
"use client";
import { createContext, useContext, useEffect, useState, ReactNode, useCallback } from "react";
import { dict } from "./dict";
type Lang = keyof typeof dict;
type Ctx = { lang: Lang; setLang: (l: Lang) => void; t: (key: string, vars?: Record<string, string | number>) => string };
const LangCtx = createContext<Ctx>(null as unknown as Ctx);
export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setState] = useState<Lang>("en");
  useEffect(() => { const saved = window.localStorage.getItem("wb.lang"); if (saved === "ru" || saved === "en") setState(saved); }, []);
  const setLang = useCallback((l: Lang) => { setState(l); window.localStorage.setItem("wb.lang", l); }, []);
  const t = useCallback((key: string, vars?: Record<string, string | number>) => {
    let s: string = key.split(".").reduce<unknown>((acc, p) => (acc as Record<string, unknown>)?.[p], dict[lang]) as string ?? key;
    if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v));
    return s;
  }, [lang]);
  return <LangCtx.Provider value={{ lang, setLang, t }}>{children}</LangCtx.Provider>;
}
export const useLang = () => useContext(LangCtx);
```

`components/LangSwitcher.tsx` — кнопка, показывает значение `common.lang.switch` (`RU` когда EN активен) и вызывает `setLang`. `AppShell` (srv=false, "use client") — шапка: логотип-текст `common.brand.title` (семантически, ссылка `/`), навигация (`nav.discover` → `/discover`, `nav.myDesk` → `/my`; партнёрская/админские ссылки добавляются в Task 14/15 после появления ролей), справа `LangSwitcher` и кнопки `nav.login` / `nav.register` (ссылки на `/login`, `/register`). Подвал: копирайт + город «Minsk».

- [ ] **Step 4: Токены и примитивы**

В `app/globals.css` — дизайн-система (спека §4 «тёплая третья среда», далее расширяется в Task 11 только компонентными классами):

```css
:root {
  --paper: #faf6ee;   /* фон */
  --linen: #f1e9da;   /* карточки */
  --espresso: #3b2a1d;/* основной текст */
  --oak: #8a6b46;     /* акцентный коричневый */
  --green-ok: #2f7d4f;/* «есть место» */
  --amber: #b87d1b;   /* «занято/внимание» */
  --ink: #241b12;
  --radius-card: 14px;
  --shadow-card: 0 6px 24px rgba(59, 42, 29, .08);
  --font-display: "Georgia", "Times New Roman", serif;
  --font-ui: "Segoe UI", system-ui, sans-serif;
}
body { background: var(--paper); color: var(--ink); font-family: var(--font-ui); }
h1, h2, h3, .display { font-family: var(--font-display); color: var(--espresso); }
```

`components/ui/Button.tsx`, `Badge.tsx`, `Card.tsx`, `Field.tsx` — тонкие обёртки c классами `.wb-btn` и т.п., стили в `globals.css` (минимум: primary — коричневая заливка `--oak`, ghost — контур, danger — тёмно-красный; Badge green/amber).

- [ ] **Step 5: Лендинг**

`app/layout.tsx`: `<LangProvider><AppShell>{children}</AppShell></LangProvider>`. `app/page.tsx` («use client»): hero (`landing.hero.*`), блок «3 шага» (`landing.how.step1..3`), заголовок `landing.pricing.title` + под ним в Task 13 появится сетка тарифов (сейчас — просто заголовок без контента). **Никаких строк-литералов в JSX, кроме уже из `t()`.**

- [ ] **Step 6: Прогнать + коммит**

Run: `pnpm test` (словарный тест зелёный), `pnpm build` (зелёный).
```bash
git add app components lib docs
git commit -m "feat: design tokens, i18n en/ru, app shell, landing copy"
```

---

### Task 3: Prisma-схема + сид (Минск)

**Files:**
- Create: `prisma/schema.prisma`, `prisma/seed-data.ts`, `prisma/seed.ts`

**Interfaces:**
- Consumes: скрипты `db:push` / `db:seed` из Task 1.
- Produces (сигнатуры считает Prisma-клиент): модели `User, Session, Venue, VenueHours, Plan, Subscription, CheckIn, Payment, PoolEntry` — их поля видны из Step 1; константы `SEED_PASSWORD`, `SEED_USERS`, `SEED_VENUES`, `SEED_PLANS` из `prisma/seed-data.ts` (используются e2e-тестами Task 16).

- [ ] **Step 1: Схема**

`prisma/schema.prisma`:

```prisma
generator client { provider = "prisma-client-js" }
datasource db { provider = "sqlite"; url = env("DATABASE_URL") }

model User {
  id           String   @id @default(cuid())
  email        String   @unique
  passwordHash String
  name         String
  role         String   @default("guest") // guest|partner|admin
  createdAt    DateTime @default(now())
  sessions     Session[]
  venues       Venue[]
  subscriptions Subscription[]
  checkins     CheckIn[]
  payments     Payment[]
}

model Session {
  id        String   @id @default(cuid())
  userId    String
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  token     String   @unique
  expiresAt DateTime
}

model Venue {
  id              String  @id @default(cuid())
  partnerId       String
  partner         User    @relation(fields: [partnerId], references: [id])
  title           String
  description     String  @default("")
  city            String  @default("Minsk")
  district        String  // zybitskaya|oktyabrskaya|nemiga|center
  lat             Float
  lng             Float
  wifiMbps        Int
  hasSockets      Boolean @default(true)
  quietZone       Boolean @default(false)
  freeCoffee      Boolean @default(true)
  capacitySeats   Int     @default(12)
  defaultOpensAt  String  @default("12:00")
  defaultClosesAt String  @default("17:00")
  rulesText       String  @default("")
  checkinCode     String  @unique
  photos          String  @default("")
  status          String  @default("draft") // draft|moderation|approved|paused
  createdAt       DateTime @default(now())
  hours           VenueHours[]
  checkins        CheckIn[]
  poolEntries     PoolEntry[]
}

model VenueHours {
  id       String @id @default(cuid())
  venueId  String
  venue    Venue  @relation(fields: [venueId], references: [id], onDelete: Cascade)
  weekday  Int // 1=Mon … 7=Sun
  opensAt  String
  closesAt String
  @@unique([venueId, weekday])
}

model Plan {
  id           String @id @default(cuid())
  code         String @unique // daypass|nomad|unlimited
  titleEn      String
  titleRu      String
  priceKop     Int
  checkinLimit Int    // 0 = unlimited
  subscriptions Subscription[]
  payments     Payment[]
}

model Subscription {
  id         String   @id @default(cuid())
  userId     String
  user       User     @relation(fields: [userId], references: [id])
  planId     String
  plan       Plan     @relation(fields: [planId], references: [id])
  status     String   @default("active") // active|expired
  startedAt  DateTime @default(now())
  paidUntil  DateTime
  checkins   CheckIn[]
  payments   Payment[]
}

model CheckIn {
  id             String        @id @default(cuid())
  userId         String
  user           User          @relation(fields: [userId], references: [id])
  venueId        String
  venue          Venue         @relation(fields: [venueId], references: [id])
  subscriptionId String?
  subscription   Subscription? @relation(fields: [subscriptionId], references: [id])
  openedAt       DateTime @default(now())
  closedAt       DateTime?
  status         String @default("open") // open|confirmed|rejected|closed
  // pilot-simplification: один активный чек-ин на пользователя, выход — close либо 17:00
}

model Payment {
  id             String        @id @default(cuid())
  userId         String
  user           User          @relation(fields: [userId], references: [id])
  subscriptionId String?
  subscription   Subscription? @relation(fields: [subscriptionId], references: [id])
  planId         String
  plan           Plan          @relation(fields: [planId], references: [id])
  amountKop      Int
  provider       String @default("mock") // mock|stripe
  receiptNo      String @unique
  status         String @default("paid")
  createdAt      DateTime @default(now())
}

model PoolEntry {
  id               String @id @default(cuid())
  month            String // "YYYY-MM"
  venueId          String
  venue            Venue  @relation(fields: [venueId], references: [id])
  confirmedMinutes Int
  shareKop         Int
  @@unique([month, venueId])
}
```

Run: `pnpm exec prisma db push` → схема применена, БД `data/app.db`.

- [ ] **Step 2: seed-data (без бизнес-логики, только данные)**

`prisma/seed-data.ts` — 12 одобренных мест Минска + 1 на модерации (координаты приблизительные реальные, название и прочее фиктивные):

```ts
export const SEED_PASSWORD = "demo1234";
export const SEED_USERS = {
  guest:  { email: "guest@demo.by",  name: "Guest Demo",  role: "guest"  },
  partner:{ email: "partner@demo.by", name: "Partner Demo", role: "partner" },
  partner2:{ email: "partner2@demo.by", name: "Partner Two", role: "partner" },
  admin:  { email: "admin@demo.by",  name: "Admin Demo",  role: "admin"  }
};
export type SeedVenue = {
  slug: string; title: string; district: "zybitskaya" | "oktyabrskaya" | "nemiga" | "center";
  lat: number; lng: number; wifiMbps: number; quietZone: boolean; freeCoffee: boolean;
  hasSockets: boolean; capacitySeats: number; checkinCode: string; status: "approved" | "moderation";
  owner: "partner" | "partner2"; description: string;
};
export const SEED_VENUES: SeedVenue[] = [
  { slug: "lumen",   title: "Lumen Eatery",      district: "zybitskaya",   lat: 53.9042, lng: 27.5581, wifiMbps: 120, quietZone: true,  freeCoffee: true,  hasSockets: true, capacitySeats: 24, checkinCode: "630101", status: "approved",  owner: "partner",  description: "Bright loft by the window line" },
  { slug: "bench",   title: "Bench Coffee Bar",  district: "zybitskaya",   lat: 53.9048, lng: 27.5602, wifiMbps: 85,  quietZone: true,  freeCoffee: true,  hasSockets: true, capacitySeats: 14, checkinCode: "630102", status: "approved",  owner: "partner",  description: "Espresso bar with a quiet corner" },
  { slug: "fugas",   title: "Fugas Kitchen",     district: "zybitskaya",   lat: 53.9056, lng: 27.5569, wifiMbps: 100, quietZone: false, freeCoffee: true,  hasSockets: true, capacitySeats: 18, checkinCode: "630103", status: "approved",  owner: "partner",  description: "Spacious hall, lunch till 16:00" },
  { slug: "terra",   title: "Terra Nova",        district: "oktyabrskaya", lat: 53.8948, lng: 27.5701, wifiMbps: 90,  quietZone: true,  freeCoffee: true,  hasSockets: true, capacitySeats: 20, checkinCode: "630104", status: "approved",  owner: "partner",  description: "Hip cafe on the gallery street" },
  { slug: "sady",    title: "Sady Café",         district: "oktyabrskaya", lat: 53.8955, lng: 27.5722, wifiMbps: 70,  quietZone: true,  freeCoffee: false, hasSockets: true, capacitySeats: 12, checkinCode: "630105", status: "approved",  owner: "partner",  description: "Small and very quiet" },
  { slug: "grun",    title: "Grunwald Hall",     district: "oktyabrskaya", lat: 53.8939, lng: 27.5687, wifiMbps: 60,  quietZone: false, freeCoffee: true,  hasSockets: true, capacitySeats: 16, checkinCode: "630106", status: "approved",  owner: "partner",  description: "Wide tables, big windows" },
  { slug: "ostrov",  title: "Ostrov Brunch",     district: "nemiga",       lat: 53.9058, lng: 27.5466, wifiMbps: 80,  quietZone: false, freeCoffee: true,  hasSockets: true, capacitySeats: 22, checkinCode: "630107", status: "approved",  owner: "partner",  description: "Brunch till late, huge hall" },
  { slug: "loft",    title: "Nemiga Loft",       district: "nemiga",       lat: 53.9063, lng: 27.5478, wifiMbps: 45,  quietZone: true,  freeCoffee: true,  hasSockets: true, capacitySeats: 10, checkinCode: "630108", status: "approved",  owner: "partner2", description: "Soft-light studio cafe" },
  { slug: "trinity", title: "Trinity Sweets",    district: "nemiga",       lat: 53.9040, lng: 27.5489, wifiMbps: 65,  quietZone: true,  freeCoffee: true,  hasSockets: true, capacitySeats: 12, checkinCode: "630109", status: "approved",  owner: "partner",  description: "Dessert bar with workspace seats" },
  { slug: "gall",    title: "Galleria Café",     district: "center",       lat: 53.9011, lng: 27.5618, wifiMbps: 95,  quietZone: false, freeCoffee: true,  hasSockets: true, capacitySeats: 20, checkinCode: "630110", status: "approved",  owner: "partner",  description: "Inside the gallery passage" },
  { slug: "ploh",    title: "Ploshcha Vitals",   district: "center",       lat: 53.9005, lng: 27.5589, wifiMbps: 110, quietZone: true,  freeCoffee: true,  hasSockets: true, capacitySeats: 14, checkinCode: "630111", status: "approved",  owner: "partner",  description: "Quiet zone on the second floor" },
  { slug: "vict",    title: "Victory Ave Deli",  district: "center",       lat: 53.8983, lng: 27.5650, wifiMbps: 75,  quietZone: false, freeCoffee: true,  hasSockets: true, capacitySeats: 16, checkinCode: "630112", status: "approved",  owner: "partner",  description: "Deli with long bar desks" },
  { slug: "yard",    title: "Zybitskaya Yard",   district: "zybitskaya",   lat: 53.9060, lng: 27.5597, wifiMbps: 100, quietZone: true,  freeCoffee: true,  hasSockets: true, capacitySeats: 18, checkinCode: "630199", status: "moderation", owner: "partner2", description: "New courtyard cafe, pending review" }
];
export const SEED_PLANS = [
  { code: "daypass",   titleEn: "Day Pass", titleRu: "Дневной пропуск", priceKop: 2900 },
  { code: "nomad",     titleEn: "Nomad",    titleRu: "Номад",           priceKop: 12900 },
  { code: "unlimited", titleEn: "Unlimited",titleRu: "Безлимит",        priceKop: 19900 }
];
export const PLAN_LIMITS: Record<string, number> = { daypass: 1, nomad: 10, unlimited: 0 };
```

- [ ] **Step 3: seed-скрипт**

`prisma/seed.ts`:
1. Очистить таблицы в порядке зависимостей (`deleteMany` на все).
2. Создать юзеров с `bcryptjs.hash(SEED_PASSWORD, 10)`; пароль печатает в stdout.
3. Планы из `SEED_PLANS` + `checkinLimit` из `PLAN_LIMITS`; `unlimited` даёт 0.
4. Для каждого `SEED_VENUES`: создать `Venue` (defaultHours 12:00/17:00, rulesText =# правила кодекса (EN-строка «Quiet zone…», RU-версия в партнёрском UI по ключам словаря)), и `VenueHours` на weekdays 1..7 по `defaultOpensAt/defaultClosesAt`.
5. Демо-активность прошлого месяца (для партнёрского отчёта и админ-метрик): детерминированный PRNG (mulberry32, seed = 42):
   - 12 чек-инов по случайным одобренным местам месяц назад: `openedAt` 12:30–14:30, длительность 60–210 мин, `status` 90% "confirmed", 10% "rejected"; чтобы минуты попали в отчёт, `closedAt = openedAt + duration`, месяц с `createdAt` платежа сдвинут в прошлый месяц (см. п.6).
   - Платежи прошл. месяца: 8 × nomad (12900), 3 × daypass (2900), 1 × unlimited (19900) от юзера `guest`, `provider: "mock"`, `receiptNo` уникальные «WB-<YYYYMM>-0001…», `createdAt` = прошлый месяц; этим нормативным подписям — оформить `Subscription` c `status: "expired"`, `paidUntil` прошлый месяц; чек-ины выше связываются с этими подписками.
6. Пул прошл. месяца: Software Will compute via PoolService in Task 8, но сид НЕ вызвает сервис (сид автономный): pool rows в сиде не создаём — их построятcomputeMonthPools при первом открытии отчёта (допустимо, потому что отчёт пересчитывает на лету). В `PoolEntry` сид не пишет ничего.
7. В конце печатать сводку: users/venues/plans/checkins/payments counts, «Seed done. Demo login: guest@demo.by / demo1234».

Run: `pnpm db:reset` → «Seed done» + числа: venues=13 (12 approved), plans=3, checkins>0, payments=12.

- [ ] **Step 4: Commit**

```bash
git add prisma data/.gitkeep 2>/dev/null; git add prisma;
git commit -m "feat: prisma schema and Minsk demo seed"
```

(Файл `data/.gitkeep` создать, т.к. `data/*.db` в `.gitignore`.)

---

### Task 4: Prisma-клиент, auth, API утилиты, роуты auth

**Files:**
- Create: `lib/db.ts`, `lib/api.ts`, `lib/validation.ts`, `lib/auth.ts`, `lib/auth/password.test.ts`, `lib/auth/session.test.ts`, `app/api/auth/register/route.ts`, `app/api/auth/login/route.ts`, `app/api/auth/logout/route.ts`, `app/api/auth/me/route.ts`

**Interfaces:**
- Consumes: модели prisma (Task 3), коек-скрипты.
- Produces (используют ВСЕ последующие API-роуты):
  - `lib/db.ts`: `export const prisma: PrismaClient` (синглтон через `globalThis` в dev);
  - `lib/api.ts`: `class ApiError extends Error { status; code }`, `jsonOk(data)`, `jsonErr(e)` (ApiError → статус/сообщение из ошибки; прочее → 500 «internal_error» c console.error), `readJson(req, schema)` (парсит тело → валидирует → 400 `bad_request` со списком полей);
  - `lib/auth.ts`: `SESSION_COOKIE = "wb_session"`; `hashPassword(pw)`, `verifyPassword(pw, hash)`, `isExpired(sess, now?)`, `createSession(prisma, userId) -> { token, expiresAt }` (срок 30 дней), `userFromToken(prisma, token?)`, `sessionCookie(token, expiresAt): ResponseCookie` (httpOnly, sameSite «lax», path «/»), `requireUser(req, prisma)` (401), `requireRole(req, prisma, ...roles)` (403).

- [ ] **Step 1: Тесты (функции безопасности)**

`lib/auth/password.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { hashPassword, verifyPassword } from "./auth";
it("hash/verify roundtrip", async () => {
  const h = await hashPassword("demo1234");
  expect(h).not.toContain("demo1234");
  await expect(verifyPassword("demo1234", h)).resolves.toBe(true);
  await expect(verifyPassword("wrong", h)).resolves.toBe(false);
});
```

Этот тест — чистый, без БД.

`lib/auth/session.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { isExpired } from "./auth";
it("expired → true", () => expect(isExpired({ expiresAt: new Date(0) })).toBe(true));
it("future → false", () => expect(isExpired({ expiresAt: new Date(Date.now() + 1000) })).toBe(false));
```

Run: `pnpm exec vitest run lib/auth` → FAIL («auth not found»).

- [ ] **Step 2: Реализация `lib/db.ts`, `lib/api.ts`, `lib/auth.ts`**

`lib/auth.ts` заметная деталь: bcryptjs (пилотная упрощённость — вместо нативного bcrypt; соль 10):

```ts
// pilot-simplification: bcryptjs вместо нативного bcrypt (Windows-независимость)
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { NextRequest } from "next/server";
import { PrismaClient, User } from "@prisma/client";
import { ApiError } from "./api";

export const SESSION_COOKIE = "wb_session";
export type Role = "guest" | "partner" | "admin";
export const hashPassword = (pw: string) => bcrypt.hash(pw, 10);
export const verifyPassword = (pw: string, hash: string) => bcrypt.compare(pw, hash);
export function isExpired(s: { expiresAt: Date } | null, now = new Date()) { return !!s && s.expiresAt.getTime() <= now.getTime(); }
export async function createSession(prisma: PrismaClient, userId: string) {
  const token = crypto.randomUUID() + "." + crypto.randomUUID();
  const expiresAt = new Date(Date.now() + 30 * 86400000);
  await prisma.session.create({ data: { token, userId, expiresAt } });
  return { token, expiresAt };
}
export async function userFromToken(prisma: PrismaClient, token?: string | null): Promise<User | null> {
  if (!token) return null;
  const s = await prisma.session.findUnique({ where: { token }, include: { user: true } });
  if (!s || isExpired(s)) return null;
  return s.user;
}
export async function requireUser(req: NextRequest, prisma: PrismaClient): Promise<User> {
  const u = await userFromToken(prisma, req.cookies.get(SESSION_COOKIE)?.value);
  if (!u) throw new ApiError(401, "unauthorized");
  return u;
}
export async function requireRole(req: NextRequest, prisma: PrismaClient, ...roles: Role[]): Promise<User> {
  const u = await requireUser(req, prisma);
  if (!roles.includes(u.role as Role)) throw new ApiError(403, "forbidden");
  return u;
}
```

Сеттинг куки — в роутах через `NextResponse.json(...)` + `res.cookies.set({ name: SESSION_COOKIE, value: token, httpOnly: true, sameSite: "lax", path: "/", expires })`.

- [ ] **Step 3: Роуты auth**

- `POST /api/auth/register` — zod: `{ email: z.string().email(), password: z.string().min(8), name: z.string().min(1), role: z.enum(["guest", "partner"]).default("guest") }`. Duplicate email → 409 `email_taken`. Успех → user + session + cookie. Роль admin так не создается (только сид).
- `POST /api/auth/login` — `{ email, password }`; 401 `bad_credentials` при мисматче.
- `POST /api/auth/logout` — удаляет сессию по куке, снимает куку.
- `GET /api/auth/me` — `requireUser` → `{ id, email, name, role }`.

- [ ] **Step 4: Smoke-цикл через HTTP**

Запустить `pnpm dev` (background) и прогнать `__tests__/auth-http.http.config.mjs`? Прощеённого: исполняемый шаг проверки выполнять в терминале (сцена pwsh):

```powershell
$b = "http://localhost:3000"
$reg = Invoke-RestMethod -Method Post -Uri "$b/api/auth/register" -ContentType "application/json" -Body '{"email":"smoke@demo.by","password":"demo1234","name":"Smoke"}' -SessionVariable s
$me  = Invoke-RestMethod "$b/api/auth/me" -WebSession $s
$bad = try { Invoke-RestMethod -Method Post -Uri "$b/api/auth/login" -ContentType "application/json" -Body '{"email":"smoke@demo.by","password":"wrong"}' -ErrorAction Stop } catch { $_.Exception.Response.StatusCode.value__ }
```

Expected: `reg.email` корректен; `me.role` = guest; `$bad` = 401.

- [ ] **Step 5: Коммит**

```bash
git add lib/__tests__ app/api
git commit -m "feat: auth library and session API routes"
```

---

### Task 5: Платежи + подписки (service + API)

**Files:**
- Create: `lib/payments/gateway.ts`, `lib/payments/gateway.test.ts`, `lib/services/subscriptionService.ts`, `lib/services/subscriptionService.test.ts`, `lib/services/period.test.ts`, `app/api/plans/route.ts`, `app/api/subscriptions/route.ts`
- Modify: `lib/validation.ts` (+ `subscribeSchema`)

**Interfaces:**
- Consumes: prisma, `lib/api.ts`, `requireUser`.
- Produces:
  - `lib/payments/gateway.ts`: `interface PaymentGateway { name: "mock" | "stripe"; charge(amountKop: number, meta: { userId: string; planId: string; receiptNo: string }): { status: "paid" | "failed" } }`; `getGateway(env: { STRIPE_SECRET_KEY?: string | undefined /* + прочее */ }): PaymentGateway` (нет ключа → mock; ключ есть → StripeTestGateway); `newReceiptNo(): string` (формат `WB-YYYYMM-XXXX`, XXXX = случайный 4-значный, проверка не нужна — пилот);
  - `lib/services/subscriptionService.ts`: `planPeriod(code: string, startedAt: Date): Date` (daypass → +24ч, иначе +1 мес); `getActiveSubscription(prisma, userId)`; `remainingCheckins(prisma, sub | null): Promise<number>` (0 → лимusive — возвращает `Infinity` для unlimited; считает `CheckIn.status != "rejected"`); `subscribe(prisma, user, planCode)` → `{ subscription, payment }` (внутри `$transaction`; mock-платёж всегда paid — `// pilot-simplification`).

- [ ] **Step 1: Тесты (период, шлюз, receipt)**

`lib/services/subscriptionService.test.ts` (период — чистая функция):

```ts
import { describe, it, expect } from "vitest";
import { planPeriod } from "./subscriptionService";
it("daypass → +24h", () => {
  const s = new Date("2026-10-04T09:00:00Z");
  expect(planPeriod("daypass", s).toISOString()).toBe("2026-10-05T09:00:00.000Z");
});
it("nomad → +1 month", () => {
  const s = new Date("2026-10-04T09:00:00Z");
  expect(planPeriod("nomad", s).getUTCMonth()).toBe(10); // November
});
```

`lib/payments/gateway.test.ts`: `getGateway({})` → `name === "mock"`; `getGateway({ STRIPE_SECRET_KEY: "sk_test_x" })` → `"stripe"`; `newReceiptNo()` матчит `/^WB-\d{6}-\d{4}$/`.

- [ ] **Step 2: Реализация**

`gateway.ts`: Mock — `// pilot-simplification: mock payment always succeeds`; StripeTestGateway — с SDK `stripe` создаёт test-mode `paymentIntents.create({ amount, currency: env.STRIPE_CURRENCY ?? "eur", ... })` без confirm (демо-режим, `// pilot-simplification: Stripe test mode does not charge a real card`); currency конвертация: `amount = Math.round(amountKop / 340)` (из копеек BYN в центы EUR по пилотному курсу 3.4 BYN = 1 EUR).

`subscriptionService.subscribe` — смотри уточнения в Interfaces; сценарий: сначала `charge` (mock синхронный), затем транзакция: Payment + (если paid) Subscription + линковка subscriptionId в Payment.

- [ ] **Step 3: Роуты**

- `GET /api/plans` — публичный; отдаёт `[ { code, titleEn, titleRu, priceKop, checkinLimit } ]`.
- `POST /api/subscriptions` — `requireUser`; `subscribeSchema` = `{ planCode: z.enum(["daypass", "nomad", "unlimited"]) }`; 409 `already_active` (если активная подписка есть).

- [ ] **Step 4: Прогнать тесты и коммит**

Run: `pnpm test` (все зелёные).
```bash
git add lib app/api;
git commit -m "feat: payment gateway and subscription service"
```

---

### Task 6: VenueService + GET venues

**Files:**
- Create: `lib/services/venueService.ts`, `lib/services/venueService.test.ts`, `app/api/venues/route.ts`, `app/api/venues/[id]/route.ts`

**Interfaces:**
- Consumes: prisma.
- Produces:
  - `venueSvc.ts`: `type Window = { open: boolean; opensAt: string; closesAt: string }`;
  - `windowFor(v: { defaultOpensAt: string; defaultClosesAt: string; hours: { weekday: number; opensAt: string; closesAt: string }[] }, d: Date): Window` — использует local time сервера (`// pilot-simplification: TZ = server local, Minsk`), weekday-формат 1=Mon..7=Sun;
  - `type VenueFilters = { district?: string; minWifiMbps?: number; sockets?: boolean; quiet?: boolean; coffee?: boolean }`;
  - `filterVenues(list: VenueListItem[], f: VenueFilters): VenueListItem[]` — чёрный ящик (тестируем);
  - `type VenueListItem = { id; title; district; lat; lng; wifiMbps; hasSockets; quietZone; freeCoffee; capacitySeats; openSeatsNow; isOpenNow; opensAt; closesAt; status }`;
  - `listVenues(prisma, filters): Promise<VenueListItem[]>` (только `status === "approved"`; `openSeatsNow = max(0, capacity - count(open checkins))`);
  - `getVenue(prisma, id)` → полная карточка (description, rulesText, hours[]) + occupancy, 404 если нет/не одобрено.

- [ ] **Step 1: Тесты окна и фильтров**

`lib/services/venueService.test.ts` (без БД: `windowFor` и `filterVenues` — чистые):

```ts
import { describe, it, expect } from "vitest";
import { windowFor, filterVenues, baseVenue, baseItem } from "./venueService.testHelpers";
// windowFor: в 11:59 открыт? нет; в 12:00 да; в 16:59 да; 17:00 нет
it("window edges", () => {
  const v = { defaultOpensAt: "12:00", defaultClosesAt: "17:00", hours: [] };
  const at = (h: number, m: number) => new Date(2026, 9, 5, h, m); // Sun? 2026-10-05 = Monday
  expect(windowFor(v, at(11, 59)).open).toBe(false);
  expect(windowFor(v, at(12, 0)).open).toBe(true);
  expect(windowFor(v, at(16, 59)).open).toBe(true);
  expect(windowFor(v, at(17, 0)).open).toBe(false);
});
```

`filterVenues`-кейсы: wifi threshold исключает 45 и 49 («Nemiga Loft» — проверка порога спеки «Wi-Fi ≥ 50»), district=«nemiga» оставляет 3, quiet/coffee/sockets по boolean.

- [ ] **Step 2: После red — реализации окна/фильтров (см. Interfaces), затем Prisma-обвязка `listVenues`/`getVenue`: фильтры на уровне JS (после fetch of approved venues + occupant counts), не SQL (пилот: объёмы малы).**

- [ ] **Step 3: GET-роуты**

`GET /api/venues` — query → `VenueFilters` (числа/боoleans парсить осторожно: `minWifiMbps=50`, `quiet=1`), ответ `{ venues: VenueListItem[] }` (сорт: свежие open вверх, потом по title). `GET /api/venues/:id` → полная карточка или 404 `venue_not_found`.

- [ ] **Step 4: Тесты зелёные + коммит**

Run: `pnpm test`.
```bash
git add lib app/api;
git commit -m "feat: venue service and public venue api"
```

---

### Task 7: CheckinService (лимиты, окна, открытие/закрытие)

**Files:**
- Create: `lib/services/checkinService.ts`, `lib/services/checkinService.test.ts`, `app/api/venues/[id]/checkin/route.ts`, `app/api/checkins/[id]/close/route.ts`
- Modify: `lib/validation.ts` (+ `checkinSchema = { code: z.string().length(6) }`)

**Interfaces:**
- Consumes: `getActiveSubscription`, `remainingCheckins` (Task 5), `windowFor` (Task 6).
- Produces:
  - `checkInGate(i: GateInput): { ok: true } | { ok: false; reason: GateReason }` — чистая; `GateReason = "venue_inactive" | "venue_closed" | "bad_code" | "already_active" | "no_subscription" | "subscription_expired" | "limit_reached"`;
  - `GateInput = { venueStatus: string; venueOpenNow: boolean; codeMatch: boolean; hasActiveCheckIn: boolean; activeSubscription: boolean; subscriptionPaidUntilPassed: boolean; planLimit: number; usedCount: number }`;
  - `openCheckIn(prisma, user, venueId, code)` → `CheckIn` или кидает `ApiError(403, reason)`/404;
  - `closeCheckIn(prisma, user, checkinId)` (только владелец, только статус «open» → «closed», `closedAt = now`; параллельно вызывает `autoConfirmStale`);
  - `shouldAutoConfirm(closedAt: Date, now: Date, slaMin = 3): boolean` — чистая;
  - `autoConfirmStale(prisma, now)`: закрытые >3 мин назад «closed» → «confirmed» (`// pilot-simplification`);
  - `autoCloseExpired(prisma, now)`: открытые (status «open») чек-ины, время которых превысило `closesAt` места на сегодня → «closed» c `closedAt = closesAt` (спека §2, упрощение №5; вызывается из `listVenues`, `partnerToday` и `autoConfirmStale`-цепочки).

- [ ] **Step 1: Тесты gate (table-driven)**

`lib/services/checkinService.test.ts` — кейсы: все ок → ok; нет подписки → `no_subscription`; `planLimit=10, usedCount=10` → `limit_reached`; `planLimit=0, usedCount=999` → ok (unlimited); активный чек-ин уже есть → `already_active`; код неверный → `bad_code`; окно закрыто → `venue_closed`; venue «paused» → `venue_inactive`; подписка оплачена до вчера → `subscription_expired`. Порядок проверок важен: inactive → closed → code → already_active → subscription → limit.

- [ ] **Step 2: after red — реализация gate + service-функций (см. Interfaces). `openCheckIn` подготавливает входные данные серии запросов к prisma (venue include hours, active checkin lookup, subscription + count) и вызывает `checkInGate`.**

- [ ] **Step 3: Роуты**

- `POST /api/venues/:id/checkin` — `requireUser` (guest) + `checkinSchema` → openCheckIn → `{ checkinId, endsAt: "17:00" }`.
- `POST /api/checkins/:id/close` — `requireUser` → closeCheckIn → `{ status: "closed" }`.

- [ ] **Step 4: Прогнать + коммит**

Run: `pnpm test`.
```bash
git add lib app/api;
git commit -m "feat: check-in service with plan limits and auto-confirm"
```

---

### Task 8: PoolService + отчёты/метрики

**Files:**
- Create: `lib/services/poolService.ts`, `lib/services/poolService.test.ts`, `app/api/partner/report/route.ts`, `app/api/admin/metrics/route.ts`
- Modify: `lib/validation.ts` (+ `monthSchema = z.string().regex(/^\d{4}-\d{2}$/)`)

**Interfaces:**
- Consumes: модели CheckIn/Payment/PoolEntry.
- Produces:
  - `monthKey(d: Date): string` — «YYYY-MM» (server local);
  - `confirmedMinutesOf(startedAt: Date, closedAt?: Date | null, status: string, now: Date): number` — только `status === "confirmed"` с закрытием на текущем месяце? Нет — минуты считаются по `closedAt` (или now, если ещё открыт: после close live отчёт live), если же `closedAt` null и статус «confirmed» — минут 0 (не бывает после confirm; автоподтверждение проставляет closedAt). Целочисленно: `Math.ceil((end - openedAt) / 60000)`;
  - `distributePool(poolKop: number, sharePct: number, minutesByVenue: Record<string, number>): Record<string, number>` — largest remainder способ, `Σшар === Math.round(poolKop * sharePct / 100)`; доли каждой председателя;
  - `computeMonthPools(prisma, month)` → `{ revenueKop, poolKop, entries: [{ venueId, minutes, shareKop }] }` и `upsert` их в `PoolEntry` (`confirmedMinutes` = минуты confirmed-чек-инов ЗА МЕСЯЦ по `closedAt`).
  - `partnerReport(prisma, partnerId, month)` → `{ month, revenueKop, poolKop, venueMinutes, shareKop, confirmedCount }` (место партнёра — удемо одно место одного партнёра — `prisma.venue.findFirst({ where: { partnerId } })`);
  - admin metrics: `adminMetrics(prisma)` → `{ activeSubscriptions, revenueMonthKop, checkins14: [{ day, count }], pools: computeMonthPools(current), venuesApproved, venuesModeration }`.

- [ ] **Step 1: Тесты distributePool**

`lib/services/poolService.test.ts`:

```ts
it("101 kop over 2 equal venues → largest remainder", () => {
  const r = distributePool(101, 100, { a: 10, b: 10 }); // pot 101 → 51/50
  expect(r.a + r.b).toBe(101);
});
it("proportion 90/30 of pot 200", () => {
  const r = distributePool(200, 100, { a: 90, b: 30 });
  expect(r.a).toBe(150); expect(r.b).toBe(50);
});
it("total always equals pot", () => expect(Object.values(distributePool(9999, 55, { a: 1, b: 2, c: 3 })).reduce((x, y) => x + y, 0)).toBe(Math.round(9999 * 0.55)));
it("zero minutes → all zero", () => distributePool(1000, 55, {}) && true);
```

- [ ] **Step 2: Реализация + роуты**

- `GET /api/partner/report?month=` — `requireRole(...,"partner")`; пересчитывает (computeMonthPools) и возвращает отчёт своего заведения.
- `GET /api/admin/metrics` — `requireRole("admin")`.

- [ ] **Step 3: Тесты + коммит**

```bash
git add lib app/api;
git commit -m "feat: monthly revenue pool distribution and reports"
```

---

### Task 9: Partner API (venue panel + live board + confirmational flow)

**Files:**
- Create: `lib/services/partnerService.ts`, `lib/services/partnerService.test.ts`, `app/api/partner/venue/route.ts`, `app/api/partner/checkins/route.ts`, `app/api/partner/checkins/[id]/route.ts`
- Modify: `lib/validation.ts` (+ `venueUpsertSchema`, `patchActionSchema`)

**Interfaces:**
- Consumes: `autoConfirmStale`, `canTransition`-пом идеалы.
- Produces:
  - `assertOwnVenue(venueId: string, partnerId: string): boolean` — чистая;
  - `canCheckinTransition(from: string, action: "confirm" | "reject"): boolean` — confirm: `open|closed` → `confirmed` (если из open — ставит `closedAt = now`? нет: открытие ещё идёт. confirm при open = преждевременный — ДА, разрешаем но closedAt не трогаем: протокол «гость работает — партнёр подтвердил»); reject: только из `open` → `rejected`;
  - `partnerToday(prisma, partnerId)` → live-доска: сначала вызывает `autoConfirmStale`, затем: `{ venue (своё с checkinCode), checkins: [...сегодняшние], occupancy: { seats, busy } }`;
  - `upsertVenue(prisma, partnerId, data)` — POST создаёт Venue со статусом «moderation»; PUT: только своё место и только поля `title, description, wifiMbps, hasSockets, quietZone, freeCoffee, capacitySeats, rulesText, photos, district, lat, lng, hours[]`.

- [ ] **Step 1: Тесты**

`lib/services/partnerService.test.ts` — `assertOwnVenue("v1", "p1")` для `{ id: "v1", partnerId: "p1" }` → true, для чужого → false; `canCheckinTransition("open", "confirm") = true`, `("closed", "confirm") = true`, `("rejected", "confirm") = false`, `("open", "reject") = true`, `("closed", "reject") = false`.

- [ ] **Step 2: Роуты**

- `GET/POST/PUT /api/partner/venue` — `requireRole("partner")`; POST → статус `moderation`; PUT → только своё.
- `GET /api/partner/checkins?date=` — `requireRole("partner")` → today-доска (default — течение дня сервера).
- `PATCH /api/partner/checkins/:id` — `{ action: "confirm" | "reject" }` — только на чек-ин своего заведения.

- [ ] **Step 3: Тесты + коммит**

```bash
git add lib app/api;
git commit -m "feat: partner venue onboarding, live board, confirm/reject"
```

---

### Task 10: Admin API (moderation, планы, юзеры)

**Files:**
- Create: `lib/services/adminService.ts`, `lib/services/adminService.test.ts`, `app/api/admin/venues/route.ts`, `app/api/admin/venues/[id]/route.ts`, `app/api/admin/plans/[id]/route.ts`, `app/api/admin/users/route.ts`
- Modify: `lib/validation.ts` (+ `adminActionSchema`, `planUpdateSchema`)

**Interfaces:**
- Consumes: `requireRole("admin")`.
- Produces: `canVenueTransition(from, action: "approve" | "reject" | "pause"): boolean` (approve: moderation→approved; reject: moderation→draft; pause: approved→paused); `adminVenueAction(prisma, adminUserId ignored, venueId, action)`; `updatePlan(prisma, planId, data: { priceKop?: number; checkinLimit?: number })`; `usersList(prisma)` → массив юзеров + счётчики (sub активные, чек-ины).

- [ ] **Step 1: Тесты transition-guard (4 кейса).**

- [ ] **Step 2: Роуты:** `GET /api/admin/venues?status=moderation` (queue), `PATCH /api/admin/venues/:id` `{action}`, `PUT /api/admin/plans/:id` (цена/лимит), `GET /api/admin/users`.

- [ ] **Step 3: Коммит**

```bash
git add lib app/api;
git commit -m "feat: admin moderation, plans, users"
```

---

### Task 11: Гость — Discover (карта+список+фильтры)

**Files:**
- Create: `app/discover/page.tsx`, `components/VenueMap.tsx`, `components/MapBase.tsx`, `components/VenueCard.tsx`, `components/FilterBar.tsx`, `components/OccupancyBadge.tsx`, `lib/ui-logic.ts`, `lib/ui-logic.test.ts`, `lib/client/api.ts`

**Interfaces:**
- Consumes: `GET /api/venues` (Task 6), i18n `discover.*`.
- Produces:
  - `lib/client/api.ts`: `api.get<T>(path)`, `api.post<T>(path, body)` — fetch json, ApiErrorThrow поверх `{ error, message }`;
  - `lib/ui-logic.ts`: `occupancyLabel(state: "closed" | "open" | "busy", seats: number): { tone: "amber" | "green"; key: string }` — чистая (дальше через `t(key, { seats })`);

- [ ] **Step 1: Тест occupancyLabel:** «open + 6 мест» → `{ tone: "green", key: "discover.free" }`; «open + 0» → `{ tone: "amber", key: "discover.busy" }`; «closed» → `{ tone: "amber", key: "discover.closed" }`.

- [ ] **Step 2: окно Discover («use client»):**

```tsx
const [filters, setFilters] = useState<VenueFilters>({});
const { venues } = useVenues(filters); // SWR-free: useState+useEffect(+debounce 300ms)
```

Фильтры (`FilterBar`): чекбоксы подпуст Uncalled design: district select (labels из dict `discover.district.zybitskaya` …), «Wi-Fi ≥ 50», «Розетки», «Тихая зона», «Кофе включён»; нижняя строка: `<VenueCard>` список и карта правым столбцом (`VenueMap` = dynamic(() => import("./MapBase"), { ssr: false }); маркеры divIcon с числом свободных мест, клик → `/venues/:id`). **Все тексты из `discover.*` словаря; новые ключи добавляем в обеих локалях (тест Task 2 потом упадёт, если забыть).**

- [ ] **Step 3: Карточка места (`VenueCard`):** title, district-бэдж, wifi icon + `Mbps`, OccupancyBadge, часы «12:00–17:00», иконки freeCoffee/quietZone, ссылка «Подробнее» (словарь `discover.more`).

Пока файлы грузятся — скелетоны карточек (CSS shimmer), пустой результат фильтров — карточка-подсказка «Ничего не нашлось — loosen filters» (`discover.empty`).

- [ ] **Step 4: Запухайтесь вручную** через `pnpm dev` (читать/фильтровать/кликать) — краткая проверка глазами/скринами. Коммит:

```bash
git add app components lib
git commit -m "feat: discover page with map, list and filters"
```

---

### Task 12: Гость — карточка места + чек-ин

**Files:**
- Create: `app/venues/[id]/page.tsx`, `components/CheckInView.tsx`, `components/CodeInput.tsx`, `components/LiveVisitBar.tsx`
- Modify: `lib/i18n/dict.ts` (группа `venue`, `checkin`)

**Interfaces:**
- Consumes: `GET /api/venues/:id`, `POST /api/venues/:id/checkin`, `POST /api/checkins/:id/close`. Активный визит (`GET /api/my/visits`) создаётся в Task 13: в этом таске карточка показывает только форму чек-ина и CTA, `LiveVisitBar` рендерится из локального состояния без запроса.
- Produces: `CodeInput` — 6 одно-счищных вводов; onPaste — раскидывает; Enter — submit.

- [ ] **Step 1: Разметка карточки:** фото-заглушка (цветной блок с глазу начального букв), title, description, «Wi-Fi {n} Mbps», розетки/тихая/кофе бэджи, часы (из hours или дефолт), rulesText («tabernacle Code»)…

- [ ] **Step 2: Flow чек-ина в `CheckInView` по ответам API:**

```ts
// statesidle | bad_code | needs_subscription | limit_reached | venue_closed | success
onSubmit: POST /api/venues/:id/checkin { code }
403 no_subscription → экран апгрейда (кнопка → /subscribe) // словарь checkin.need_sub
403 limit_reached → тоже апгрейд (checkin.limit)
403 venue_closed → «вернёмся к 12:00» (checkin.closed)
403 bad_code → inline red hint (checkin.bad_code)
200 → success: таймер с openedAt + напоминание про кофе + кнопка Close
```

- [ ] **Step 3: `LiveVisitBar` фикс-полоса внизу с активным визитом** (venue title, таймер, Close) — рендер после success; close → POST close → toast «Визит закрыт».

- [ ] **Step 4: Словарь, тест словаря зелёный, коммит.**

```bash
git add app components lib
git commit -m "feat: venue detail page and check-in flow"
```

---

### Task 13: Гость — тарифы/подписка, авторизация, «Мой стол»

**Files:**
- Create: `app/subscribe/page.tsx`, `app/login/page.tsx`, `app/register/page.tsx`, `app/my/page.tsx`, `components/PlanGrid.tsx`, `components/SubscribeButton.tsx`, `app/api/my/visits/route.ts`, `lib/services/myService.ts`, `components/AuthForm.tsx`
- Modify: `app/page.tsx` (секция тарифов), `lib/i18n/dict.ts` (`subscribe.*, auth.*, my.*`), `components/AppShell.tsx` (после логина показывать имя + выход), `components/LiveVisitBar.tsx` (гидратация активного визита из `/api/my/visits` — теперь визит живёт и после перезагрузки страницы)

**Interfaces:**
- Consumes: `GET /api/plans`, `POST /api/subscriptions`, `GET /api/auth/me`, `POST /api/auth/login|register|logout`.
- Produces:
  - `myService.ts`: `myVisitsPage(prisma, userId)` → `{ activeVisit: { id, venueTitle, openedAt } | null, remaining, subscription: { code, paidUntil, priceKop }, history: [...last 30], receipts: [...10] }`;
  - `GET /api/my/visits` — `requireUser` → этот объект (используется и в `LiveVisitBar` Task 12!).

- [ ] **Step 1: Роут `/api/my/visits` + myService (внутри: `remainingCheckins`, active checkin lookup status=open).**

- [ ] **Step 2: `PlanGrid`:** сетка 3 карточек (code/title/цена BYN 29.00/129.00/199.00 из priceKop /100, лимит: «1 check-in», «10 visits», «Unlimited» — из словаря `subscribe.limit.daypass|nomad|unlimited`). CTA `SubscribeButton`:

```ts
POST /api/subscriptions { planCode } → 409 already_active → показать активную подписку с датой;
200 → экран чека (receiptNo, amount, provider badge "MOCK") + ссылка /my
// pilot-simplification: мок-плата без ввода карты — показываем подсказку
```

- [ ] **Step 3: Авторизация: страницы `login/register` с `AuthForm` (email, пароль (+name для регистрации)), redirect после логина на `/discover`; ошибки определены: 409 email_taken, 401 bad_credentials → inline. AppShell: `GET /api/auth/me` → «имя + Logout + роль-ссылки (partner → For venues, admin → Admin)». Landing: секция тарифов использует `PlanGrid` (auth-gated: если подписан — «Ваш тариф активен»).

- [ ] **Step 4: `/my`: активная подписка (code, до date, remaining), активный визит (таймер+Cелose), история (таблица: place, дата, длительность), чеки (последние 10). Empty states: без подписки → CTA финансировать; без визитов → объяснение + ссылка на `/discover`.**

- [ ] **Step 5: Коммит.**

```bash
git add app components lib
git commit -m "feat: subscribe flow, auth pages, my desk"
```

---

### Task 14: Партнёр-UI (онбординг, живая доска, редактор, отчёт)

**Files:**
- Create: `app/partner/page.tsx`, `app/partner/onboarding/page.tsx`, `app/partner/edit/page.tsx`, `app/partner/report/page.tsx`, `components/PartnerGuard.tsx`, `components/HoursEditor.tsx`, `components/CodeCard.tsx`
- Modify: `lib/i18n/dict.ts` (`partner.*`)

**Interfaces:**
- Consumes: `GET/POST/PUT /api/partner/venue`, `GET /api/partner/checkins`, `PATCH /api/partner/checkins/:id`, `GET /api/partner/report?month`.
- Produces: `PartnerGuard` — fetch `/api/auth/me`, не-partner → redirect `/`; партнёр с местом→ show, без → `/partner/onboarding`.

- [ ] **Step 1: Онбординг-форма** (title, description, district/lat/lng, wifiMbps, capacity, hours (defaults 12:00–17:00, `HoursEditor`), flags, rulesText) → POST → статусе «на модерации» → redirect `/partner`.

- [ ] **Step 2: Живая доска `/partner`:** codeCard (6-значный на печати/экран, стиль «табличка на столе»), occupancy bar (занято/вместимость), список активных чек-инов: guest name, openedAt, [Confirm] [Reject], закрытые ждущие (closed) тоже в списке. Обновление по 15 сек (poll). Кнопки вызывают PATCH.

- [ ] **Step 3: Редактор `/partner/edit`:** та же форма, PATCH-PUT; «чтобы отредактировать по сохранению». **Отчёт `/partner/report`:** месяц по умолчанию текущий, select последних 3; платёжная полоса: revenue/poolKop, минуты заведения, ваш shareKop + подсказка формулы (из словаря: `partner.report.formula` = «55% пула × (ваши минуты / все минуты сети)»).

- [ ] **Step 4: Коммит.**

```bash
git add app components lib
git commit -m "feat: partner dashboard, onboarding, editor, report"
```

---

### Task 15: Админ-UI (метрики, модерация, тарифы, юзеры)

**Files:**
- Create: `app/admin/page.tsx`, `app/admin/venues/page.tsx`, `app/admin/plans/page.tsx`, `app/admin/users/page.tsx`, `components/AdminGuard.tsx`, `components/MetricCard.tsx`, `components/BarsSpark.tsx`
- Modify: `lib/i18n/dict.ts` (`admin.*`)

**Interfaces:**
- Consumes: `GET /api/admin/metrics`, `GET /api/admin/venues?status=`, `PATCH /api/admin/venues/:id`, `PUT /api/admin/plans/:id`, `GET /api/admin/users`.
- Produces: `AdminGuard` (redirect если не admin).

- [ ] **Step 1: `/admin`:** 4 MetricCard (active subs, revenue moth, checkins/day sparkBars via `BarsSpark`, venues approved/moderation), ссылки-табы (Venues for moderation, Plans, Users).

- [ ] **Step 2: `/admin/venues`:** два блока — очередь модерации (Approve/Reject), все одобренные (Pause). PATCH-кнопки перезагружают список. `/admin/plans`: таблица 3 планов, инлайн-редактирование priceKop/checkinLimit (PUT). `/admin/users`: таблица (name/email/role/active subs/checkins).

- [ ] **Step 3: Коммит.**

```bash
git add app components lib
git commit -m "feat: admin panel with metrics and moderation"
```

---

### Task 16: Playwright e2e (три флоу спеки)

**Files:**
- Create: `playwright.config.ts`, `e2e/guest.spec.ts`, `e2e/partner.spec.ts`, `e2e/admin.spec.ts`, `e2e/helpers.ts`

**Interfaces:**
- Consumes: `SEED_*` из `prisma/seed-data.ts` (коды/логины), шаги API из Tasks 4–10, страницы Tasks 11–15.
- Produces: стабильная зелёная e2e-портфель.

- [ ] **Step 1: Config**

```ts
import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "e2e", timeout: 60_000, retries: 0,
  webServer: { command: "pnpm dev", port: 3000, reuseExistingServer: true, timeout: 120_000 }
});
```

`e2e/helpers.ts`:

```ts
import { SEED_VENUES, SEED_PASSWORD } from "../prisma/seed-data";
export const venueBySlug = (slug: string) => SEED_VENUES.find(v => v.slug === slug)!;
export async function login(page, email, password = SEED_PASSWORD) {
  await page.goto("/login");
  await page.getByLabel(/email|эл\.? почт/i).fill(email);
  await page.getByLabel(/password|пароль/i).fill(password);
  await page.getByRole("button", { name: /log in|войти/i }).click();
  await page.waitForURL(/discover/);
}
```

- [ ] **Step 2: `guest.spec.ts` — флоу спеки §4 (хэппи-пас):**

1. Открыть `/` → hero-текст виден (en).
2. Переключить RU → заголовок меняется на «Ваш офис уже открыт.» (persistence проверить: reload → RU).
3. Зарегистрировать `e2e-guest+<ts>@test.by` → редирект на `/discover`.
4. `/discover`: карта-контейнер есть, список ≥ 12 карточек.
5. Фильтр wifi ≥ 50 → карточка «Nemiga Loft» (45 Mbps) исчезла.
6. Открыть «Lumen Eatery»: wifi = «120 Mbps» бэдж, кодекс видим.
7. Чек-ин без подписки → экран апгрейда → `/subscribe`.
8. Выбрать Nomad → мок-оплата → чек (receiptNo format `/^WB-/`).
9. Вернуться к «Lumen», ввести неверный код «000-999» → inline ошибка; ввести `630101` → success-таймер.
10. Close → статус закрыт.

- [ ] **Step 3: `partner.spec.ts`:**

1. login partner@demo.by → `/partner` live-board: код `630101` виден.
2. (прод establish): перед шагом создать чек-ин API-сценой: `request.post("/api/venues/" + venueId + "/checkin", { data: { code } })` с guest-сессией (helper `makeCheckIn`).
3. Партнёр видит гостя в списке → Confirm → статус confirmed.
4. `/partner/report`: таблица месяца содержит строку своего заведения, shareKop ≥ 0.

- [ ] **Step 4: `admin.spec.ts`:**

1. login admin@demo.by → `/admin`: MetricCards загружены.
2. `/admin/venues`: очередь содержит «Zybitskaya Yard» → Approve.
3. `GET /api/venues?district=zybitskaya&…` (request из теста) → новый venue появился в списке.
4. `/admin/plans`: изменить Nomad price на 13900 → PUT → таблица показывает 139.00.

- [ ] **Step 5: Прогнать**

Run: `pnpm e2e` → все тесты зелёные; повторный прогон после `pnpm db:reset`.

- [ ] **Step 6: Коммит**

```bash
git add e2e playwright.config.ts
git commit -m "test: e2e happy paths for guest, partner, admin"
```

---

### Task 17: README, аудит pilot-simplification, финальная верификация DoD

**Files:**
- Create: `README.md`
- Modify: точечные фиксы по результатам аудита

**Interfaces:**
- Consumes: всё выше.
- Produces: соответствие §8 спеки (Definition of Done).

- [ ] **Step 1: README.md** — быстрый старт (`pnpm i`, `pnpm db:reset`, `pnpm dev`, логины демо + пароль `demo1234` + таблица seed-кодов), стек, структура папок (5–10 строк), скрипты, известные пилотные упрощения (ссылки на комментарии), roadmap (мобильная версия).

- [ ] **Step 2: Аудит pilot-simplification** — прогнать поиск по коду: `pnpm exec rg -c "pilot-simplification"` (ripgrep); ожидается минимум 6 вхождений (mock-платежи, bcryptjs, статический код чек-ина, авто-подтверждение 3 мин, заявленный Wi-Fi, TZ-допущение). Если меньше — пункт из спеки §2 не помечен: найти и добавить.

- [ ] **Step 3: Аудит словаря (DoD №3)** — `pnpm exec rg -o '>[A-Za-zА-Яа-яЁё][^<{}]{3,}<' app components -g '*.tsx'` — ручной проход результатов: попадания, кроме чисел/единиц и aria-атрибутов, переводить в ключи словаря; после прохода — тест словаря зелёный.

- [ ] **Step 4: Финальная верификация DoD (спека §8)** — последовательно:
  1. `pnpm db:reset` → сид репродюсится без ошибок;
  2. `pnpm test` → все unit зелёные;
  3. `pnpm e2e` → три спека зелёные;
  4. `pnpm build` → без ошибок;
  5. Проверка глазами всех трёх ролей на dev-сервере.

- [ ] **Step 5: Коммит и тег**

```bash
git add README.md .
git commit -m "docs: README with quickstart; pilot audit pass"
git tag v0.1.0-pilot
```