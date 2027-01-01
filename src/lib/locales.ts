export const languages = { en: "English", es: "Español", ar: "العربية", zh: "简体中文", ja: "日本語" };
export type Language = keyof typeof languages;
export const locales = Object.keys(languages) as Language[];
export const languageCookie = "palama_language";

export function preferredLanguage(saved: string | undefined, header: string | null): Language {
  const manual = locales.find(code => code === saved);
  if (manual) return manual;

  const choices = (header ?? "").split(",").map(entry => {
    const [range, ...params] = entry.trim().toLowerCase().split(";");
    const quality = params.map(p => p.trim()).find(p => p.startsWith("q="));
    return { code: range.trim().split("-")[0], weight: quality ? Number(quality.slice(2)) : 1 };
  }).filter(choice => choice.weight > 0 && choice.weight <= 1)
    .sort((a, b) => b.weight - a.weight);
  for (const choice of choices) {
    const supported = locales.find(code => code === choice.code);
    if (supported) return supported;
  }
  return "en";
}

export const sections = ["/", "/products", "/browser", "/download", "/use-cases", "/pricing", "/company", "/contact"] as const;
export const translatedPaths = [...sections, "/company/about", "/news", "/contact/sales", "/milo"] as const;
export type Section = typeof sections[number];
export const origin = "https://www.palamalab.com";
export const tag = (lang: Language) => lang === "zh" ? "zh-Hans" : lang;
export function localized(lang: Language, path: string) {
  return lang === "en" ? path : "/" + lang + (path === "/" ? "" : path);
}
export function alternatives(path: string): Record<string, string> | undefined {
  if (!translatedPaths.some(section => section === path)) return undefined;
  return Object.fromEntries<string>([
    ...locales.map(lang => [tag(lang), origin + localized(lang, path)] as const),
    ["x-default", origin + path],
  ]);
}
