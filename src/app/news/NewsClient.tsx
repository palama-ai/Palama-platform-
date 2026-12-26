"use client";

import { useState } from "react";
import { NEWS_ARTICLES, PRESS_SOURCES } from "@/lib/news-articles";
import { Sources, Story } from "./Stories";
import s from "./News.module.css";

const stories = [...NEWS_ARTICLES].sort((a, b) => b.isoDate.localeCompare(a.isoDate));
const categories = ["All", ...new Set(stories.map(story => story.tag))];

export default function NewsClient() {
  const [category, select] = useState("All");
  const [lead, ...rest] = stories.filter(story => category === "All" || story.tag === category);
  return (
    <div className={s.page}>
      <header className={s.header}>
        <h1>Newsroom<span>.</span></h1>
        <div className={s.filters} role="group" aria-label="Filter stories">
          {categories.map(label => (
            <button key={label} aria-pressed={category === label} onClick={() => select(label)}>{label}</button>
          ))}
        </div>
      </header>
      <div aria-live="polite">
        {lead && <Story story={lead} lead />}
        {rest.length > 0 && <div className={s.grid}>{rest.map(article => <Story key={article.slug} story={article} />)}</div>}
      </div>
      <Sources sources={PRESS_SOURCES} heading="Press & coverage" />
    </div>
  );
}
