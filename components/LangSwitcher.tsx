"use client";
// Переключатель языка: показывает код ЦЕЛЕВОГО языка (common.lang.switch равен
// "RU" в en-словаре и "EN" в ru-словаре) и меняет активный язык.
import { useLang } from "@/lib/i18n/context";
import { Button } from "@/components/ui/Button";

export function LangSwitcher() {
  const { lang, setLang, t } = useLang();
  return (
    <Button
      variant="ghost"
      className="wb-lang"
      aria-label={t("common.lang.switch")}
      onClick={() => setLang(lang === "en" ? "ru" : "en")}
    >
      {t("common.lang.switch")}
    </Button>
  );
}
