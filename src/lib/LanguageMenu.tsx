"use client";

import { useEffect, useRef } from "react";
import { languages, locales, localized, sections, tag, type Language } from "./locales";
import { Globe } from "lucide-react";
import s from "./LanguageMenu.module.css";

export default function LanguageMenu({ lang, path }: { lang: Language; path: string }) {
  const destination = sections.some(section => section === path) ? path : "/";
  const menu = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const el = menu.current;
    if (!el) return;
    const dismiss = (event: Event) => {
      if (el.open && event.target instanceof Node && !el.contains(event.target)) el.open = false;
    };
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
    };
  }, [path]);
  return <details key={path} ref={menu} className={s.menu} onKeyDown={event => {
    if (event.key === "Escape" && event.currentTarget.open) {
      event.currentTarget.open = false;
      event.currentTarget.querySelector("summary")?.focus();
    }
  }}>
    <summary aria-label={`Language: ${languages[lang]}`} title={languages[lang]}>
      <Globe size={18} aria-hidden="true" /><span>{lang.toUpperCase()}</span>
    </summary>
    <div className={s.options}>
      {locales.map(code => <a key={code} lang={tag(code)} hrefLang={tag(code)}
        href={localized(code, destination)} aria-current={code === lang ? "page" : undefined}
        dir="auto">
        {languages[code]}
      </a>)}
    </div>
  </details>;
}
