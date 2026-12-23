export const languages = { en: "English", es: "Español", ar: "العربية", zh: "简体中文", ja: "日本語" };
export type Language = keyof typeof languages;
export const locales = Object.keys(languages) as Language[];
export const sections = ["/", "/products", "/browser", "/download", "/use-cases", "/pricing", "/company", "/contact"] as const;
export type Section = typeof sections[number];
export const origin = "https://www.palamalab.com";
export const tag = (lang: Language) => lang === "zh" ? "zh-Hans" : lang;
export function localized(lang: Language, path: string) {
  return lang === "en" ? path : "/" + lang + (path === "/" ? "" : path);
}
export function alternatives(path: string): Record<string, string> | undefined {
  if (!sections.some(section => section === path)) return undefined;
  return Object.fromEntries<string>([
    ...locales.map(lang => [tag(lang), origin + localized(lang, path)] as const),
    ["x-default", origin + path],
  ]);
}
