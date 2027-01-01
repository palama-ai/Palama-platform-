import { alternatives, locales, localized, translatedPaths } from "@/lib/locales";
import type { MetadataRoute } from "next";
import { NEWS_ARTICLES } from "@/lib/news-articles";

const base = "https://www.palamalab.com";

export default function sitemap(): MetadataRoute.Sitemap {
  const pages = [
    ["/", 1], ["/products", 0.9], ["/download", 0.9], ["/browser", 0.9],
    ["/company", 0.8], ["/company/about", 0.7], ["/contact", 0.7],
    ["/contact/sales", 0.6], ["/use-cases", 0.8], ["/pricing", 0.8],
    ["/news", 0.7], ["/creators", 0.6], ["/developers", 0.6],
    ["/developers/agents", 0.5], ["/developers/api", 0.5], ["/developers/forum", 0.4],
    ["/developers/docs", 0.5], ["/developers/open-source", 0.5], ["/developers/sdk", 0.5],
    ["/platform", 0.6], ["/platform/models", 0.5], ["/platform/skills", 0.5],
    ["/platform/tools", 0.5], ["/platform/memory", 0.5], ["/platform/dashboard", 0.4],
    ["/legal/terms", 0.3], ["/legal/privacy", 0.3], ["/legal/refund-policy", 0.3], ["/legal/brand", 0.3],
    ["/support/status", 0.4],
  ] as const;

  return [
    ...locales.filter(lang => lang !== "en").flatMap(lang => translatedPaths.filter(path => path !== "/milo").map(path => ({
      url: base + localized(lang, path),
      alternates: { languages: alternatives(path)! },
    }))),
    ...pages.map(([path, priority]) => ({
      url: base + path,
      alternates: alternatives(path) ? { languages: alternatives(path)! } : undefined,
      changeFrequency: path === "/news" ? "weekly" as const : "monthly" as const,
      priority,
    })),
    ...NEWS_ARTICLES.map((article) => ({
      url: `${base}/news/${article.slug}`,
      changeFrequency: "yearly" as const,
      priority: 0.5,
    })),
  ];
}
