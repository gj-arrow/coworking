"use client";
// Контекст языка: EN по умолчанию, выбор сохраняется в localStorage ("wb.lang").
// Ключи внутри групп плоские и сами могут содержать точки ("brand.title",
// "hero.headline"), поэтому resolve() – это ровно два шага: [группа, плоский ключ].
// Полный обход path не подходит: сегмент "brand" не существует как объект.
import { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from "react";
import { dict } from "./dict";

type Lang = keyof typeof dict;
type Ctx = { lang: Lang; setLang: (l: Lang) => void; t: (key: string, vars?: Record<string, string | number>) => string };

const LangCtx = createContext<Ctx>(null as unknown as Ctx);

function resolve(lang: Lang, key: string): string {
  const dot = key.indexOf(".");
  const group = dot > 0 ? key.slice(0, dot) : key;
  const rest = dot > 0 ? key.slice(dot + 1) : "";
  const groupDict = (dict[lang] as Record<string, Record<string, string>>)[group];
  return (groupDict && rest ? groupDict[rest] : undefined) ?? key;
}

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setState] = useState<Lang>("en");
  useEffect(() => {
    const saved = window.localStorage.getItem("wb.lang");
    if (saved === "ru" || saved === "en") setState(saved);
  }, []);
  useEffect(() => {
    // a11y: подтверждать выбранному языку атрибут <html lang>
    document.documentElement.lang = lang;
  }, [lang]);
  const setLang = useCallback((l: Lang) => {
    setState(l);
    window.localStorage.setItem("wb.lang", l);
  }, []);
  const t = useCallback((key: string, vars?: Record<string, string | number>) => {
    let s: string = resolve(lang, key);
    if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v));
    return s;
  }, [lang]);
  return <LangCtx.Provider value={{ lang, setLang, t }}>{children}</LangCtx.Provider>;
}

export const useLang = () => useContext(LangCtx);
