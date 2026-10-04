"use client";
// Лендинг: hero, «3 шага», заголовок тарифов (сетка тарифов появляется в Task 13).
import Link from "next/link";
import { useLang } from "@/lib/i18n/context";

const HOW_STEPS = ["landing.how.step1", "landing.how.step2", "landing.how.step3"] as const;

export default function Page() {
  const { t } = useLang();
  return (
    <article>
      <section className="wb-hero">
        <h1>{t("landing.hero.headline")}</h1>
        <p className="wb-hero-sub">{t("landing.hero.sub")}</p>
        <div className="wb-cta-row">
          <Link href="/register" className="wb-btn wb-btn--primary">{t("landing.hero.cta")}</Link>
        </div>
      </section>

      <section className="wb-section">
        <h2 className="wb-section-title">{t("landing.how.title")}</h2>
        <ol className="wb-steps">
          {HOW_STEPS.map((key, i) => (
            <li key={key} className="wb-card wb-step">
              <span className="wb-step-num" aria-hidden="true">{i + 1}</span>
              <p className="wb-step-text">{t(key)}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="wb-section">
        <h2 className="wb-section-title">{t("landing.pricing.title")}</h2>
      </section>
    </article>
  );
}
