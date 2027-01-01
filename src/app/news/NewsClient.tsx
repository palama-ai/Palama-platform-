"use client";

import { useState } from "react";
import type { Language } from "@/lib/locales";
import { newsCopy } from "./copy";
import { NEWS_ARTICLES, PRESS_SOURCES } from "@/lib/news-articles";
import { Sources, Story } from "./Stories";
import s from "./News.module.css";

const stories = [...NEWS_ARTICLES].sort((a, b) => b.isoDate.localeCompare(a.isoDate));
const categories = ["All", ...new Set(stories.map(story => story.tag))] as const;

export default function NewsClient({ lang = "en" }: { lang?: Language }) {
  const copy = newsCopy[lang];
  const [category, select] = useState("All");
  const [lead, ...rest] = stories.filter(story => category === "All" || story.tag === category);
  return (
    <div className={s.page} lang={lang} id="news" dir={lang === "ar" ? "rtl" : "ltr"}>
      <header className={s.header}>
        <div><h1>{copy.title}<span aria-hidden="true" /></h1><p>{copy.intro}</p></div>
        <div className={s.filters} role="group" aria-label={copy.filter}>
          {categories.map(label => (
            <button type="button" key={label} aria-pressed={category === label} onClick={() => select(label)}>{copy[label]}</button>
          ))}
        </div>
      </header>
      <div aria-live="polite">
        {lead && <Story lang={lang} story={lead} lead />}
        {rest.length > 0 && <div className={s.grid}>{rest.map(article => <Story lang={lang} key={article.slug} story={article} />)}</div>}
      </div>
      <Sources sources={PRESS_SOURCES} heading={copy.sources} />
    </div>
  );
}
