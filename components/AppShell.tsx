"use client";
// Каркас приложения: шапка (лого-текст, навигация, переключатель языка,
// вход/регистрация), основное поле и подвал (копирайт + город).
// Партнёрская и админская навигация добавляются в Task 14/15 после ролей.
import Link from "next/link";
import type { ReactNode } from "react";
import { useLang } from "@/lib/i18n/context";
import { LangSwitcher } from "@/components/LangSwitcher";

const NAV_LINKS = [
  { key: "nav.discover", href: "/discover" },
  { key: "nav.myDesk", href: "/my" }
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const { t } = useLang();
  return (
    <div className="wb-shell">
      <header className="wb-header">
        <div className="wb-header-inner">
          <Link href="/" className="wb-logo">
            <svg className="wb-logo-mark" width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 10h11v6a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4v-6Z" />
              <path d="M15 11h2.2a2.3 2.3 0 0 1 0 4.6H15" />
              <path d="M7.5 3.5c-.8 1.2.8 1.7 0 2.9" />
              <path d="M10.5 3.5c-.8 1.2.8 1.7 0 2.9" />
            </svg>
            <span>{t("common.brand.title")}</span>
          </Link>
          <nav className="wb-nav">
            {NAV_LINKS.map((l) => (
              <Link key={l.key} href={l.href} className="wb-nav-link">{t(l.key)}</Link>
            ))}
          </nav>
          <div className="wb-user">
            <LangSwitcher />
            <Link href="/login" className="wb-btn wb-btn--ghost">{t("nav.login")}</Link>
            <Link href="/register" className="wb-btn wb-btn--primary">{t("nav.register")}</Link>
          </div>
        </div>
      </header>
      <main className="wb-main">{children}</main>
      <footer className="wb-footer">
        <div className="wb-footer-inner">
          <span className="wb-footer-copy">{t("common.footer.copyright", { year: new Date().getFullYear() })}</span>
          <span className="wb-footer-city">{t("common.footer.city")}</span>
        </div>
      </footer>
    </div>
  );
}
