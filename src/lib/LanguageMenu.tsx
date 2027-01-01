"use client";

import { useEffect, useRef } from "react";
import { languageCookie, languages, locales, localized, translatedPaths, tag, type Language } from "./locales";
import { Globe } from "lucide-react";
import s from "./LanguageMenu.module.css";

const automatic = { en: "Automatic", ar: "تلقائي", es: "Automático", zh: "自动", ja: "自動" };

function chooseLanguage(path: string, code?: Language) {
  document.cookie = `${languageCookie}=${code ?? ""}; Path=/; Max-Age=${code ? 31536000 : 0}; SameSite=Lax`;
  const url = new URL(window.location.href);
  if (translatedPaths.some(section => section === path)) {
    url.pathname = localized(code ?? "en", path);
    url.searchParams.delete("lang");
  } else {
    url.pathname = localized(code ?? "en", "/");
    url.search = "";
    url.hash = "";
  }
  window.location.assign(url);
}

export default function LanguageMenu({ lang, path }: { lang: Language; path: string }) {
  const destination = translatedPaths.some(section => section === path) ? path : "/";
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
      <button type="button" dir="auto" onClick={() => chooseLanguage(path)}>{automatic[lang]}</button>
      {locales.map(code => <a key={code} lang={tag(code)} hrefLang={tag(code)}
        href={localized(code, destination)} aria-current={code === lang ? "page" : undefined}
        onClick={event => {
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
          event.preventDefault();
          chooseLanguage(path, code);
        }}
        dir="auto">
        {languages[code]}
      </a>)}
    </div>
  </details>;
}
