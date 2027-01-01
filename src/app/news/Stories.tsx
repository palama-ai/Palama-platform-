import type { Language } from "@/lib/locales";
import { newsCopy, storyPreview } from "./copy";
import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import type { NewsArticle, NewsSource } from "@/lib/news-articles";
import s from "./News.module.css";

export function Story({ story, lead = false, lang = "en" }: { story: NewsArticle; lead?: boolean; lang?: Language }) {
  const copy = newsCopy[lang];
  const preview = storyPreview(story, lang);
  return (
    <Link className={lead ? s.lead : s.story} href={"/news/" + story.slug} hrefLang="en">
      <div className={s.cover} data-poster={story.tag === "Product"}>
        <Image fill priority={lead} src={story.image} alt="" sizes="(max-width:760px) 92vw, 48vw" style={{ objectPosition: lead ? "center" : story.imagePosition }} />
      </div>
      <div className={s.info}>
        <div className={s.meta}><span>{copy[story.tag]}</span><time dateTime={story.isoDate}>{preview.date}</time></div>
        <h2>{preview.title}</h2>
        {lead && <p>{preview.summary}</p>}
        <span className={s.read}>{copy.read} <ArrowUpRight size={18} /></span>
      </div>
    </Link>
  );
}

export function Sources({ sources, heading }: { sources: NewsSource[]; heading: string }) {
  return (
    <section className={s.sources}>
      <h2>{heading}</h2>
      <div>{sources.map(source => (
        <a key={source.url} href={source.url} target="_blank" rel="noopener noreferrer">
          <span dir="ltr"><strong>{source.outlet}</strong> · {source.date}</span>
          <span dir="auto">{source.title}</span><ArrowUpRight size={19} />
        </a>
      ))}</div>
    </section>
  );
}
