"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { Globe2 } from "lucide-react";
import { languages, languageCookie, locales, type Language } from "@/lib/locales";
import styles from "./locale.module.css";

const position = { en: 0, ar: 1, es: 2, zh: 3, ja: 4 };
export type Labels = Record<string, [en: string, ar: string, es: string, zh: string, ja: string]>;

const Context = createContext({ lang: "en" as Language, change: (_: Language) => {} });

export function AccountLocale({ initial, children }: { initial: Language; children: ReactNode }) {
  const [lang, setLang] = useState(initial);
  const change = (code: Language) => {
    document.cookie = languageCookie + "=" + code + "; Path=/; Max-Age=31536000; SameSite=Lax";
    setLang(code);
  };
  return <Context.Provider value={{ lang, change }}>
    <div className={styles.root} lang={lang} dir={lang === "ar" ? "rtl" : "ltr"}>{children}</div>
  </Context.Provider>;
}

export function useLabels<K extends string>(labels: Record<K, Labels[string]>) {
  const { lang } = useContext(Context);
  return { lang, t: (key: K) => labels[key][position[lang]] };
}

export function LanguagePicker() {
  const { lang, change } = useContext(Context);
  return <label className={styles.picker} dir="ltr">
    <Globe2 size={17} aria-hidden/>{lang.toUpperCase()}
    <select aria-label={languages[lang]} value={lang} onChange={e => change(e.target.value as Language)}>
      {locales.map(code => <option key={code} value={code} lang={code}>{languages[code]}</option>)}
    </select>
  </label>;
}
