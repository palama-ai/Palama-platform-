import { languages, locales, localized, sections, tag, type Language } from "./locales";
import { Globe } from "lucide-react";

export default function LanguageMenu({ lang, path }: { lang: Language; path: string }) {
  const destination = sections.some(section => section === path) ? path : "/";
  return <details style={{ position: "relative", flexShrink: 0, zIndex: 100 }}>
    <summary aria-label={languages[lang]} style={{ cursor: "pointer", display: "flex", alignItems: "center", gap: 5, fontSize: 13, padding: "10px 0" }}>
      <Globe size={17} />{lang.toUpperCase()}
    </summary>
    <div style={{ position: "absolute", top: "100%", left: "50%", transform: "translateX(-50%)", background: "#161618", padding: 8, borderRadius: 14, width: 132, boxShadow: "0 6px 25px #0003" }}>
      {locales.map(code => <a key={code} lang={tag(code)} hrefLang={tag(code)}
        href={localized(code, destination)} aria-current={code === lang ? "page" : undefined}
        style={{ display: "block", color: "white", background: code === lang ? "#38383b" : undefined, padding: 10, borderRadius: 8, fontSize: 14, textAlign: "center" }}>
        {languages[code]}
      </a>)}
    </div>
  </details>;
}
