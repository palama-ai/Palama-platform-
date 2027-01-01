// Run with node tests/international-build.mjs after next build.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = file => readFileSync(".next/server/" + file, "utf8");
const sitemap = read("app/sitemap.xml.body");
const origin = "https://www.palamalab.com";
for (const section of ["", "/products", "/download", "/browser", "/pricing", "/use-cases", "/company", "/company/about", "/news", "/contact", "/contact/sales"]) {
  const titles = new Set();
  for (const lang of ["en", "es", "ar", "zh", "ja"]) {
    const path = lang === "en" ? section || "/" : "/" + lang + section;
    const html = read(lang === "en" ? "app" + (section || "/index") + ".html" : "pages" + path + ".html");
    assert.ok(html.includes('lang="' + (lang === "zh" ? "zh-Hans" : lang) + '"'), path);
    if (lang === "ar") assert.match(html, /<html[^>]*dir="rtl"/);
    assert.ok(sitemap.includes("<loc>" + origin + path + "</loc>"), path);
    assert.ok(html.includes('rel="canonical" href="' + origin + (path === "/" ? "" : path) + '"'), path);
    for (const tag of ["en", "es", "ar", "zh-Hans", "ja", "x-default"]) {
      assert.ok(html.match(new RegExp('hreflang="' + tag + '"', "i")), path + " " + tag);
    }
    assert.match(html, /<h1[ >]/);
    titles.add(html.match(/<title[^>]*>(.*?)<\/title>/)?.[1]);
  }
  assert.equal(titles.size, 5, section);
}
console.log("Checked all 55 localized pages.");
