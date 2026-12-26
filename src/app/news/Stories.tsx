import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import type { NewsArticle, NewsSource } from "@/lib/news-articles";
import s from "./News.module.css";

export function Story({ story, lead = false }: { story: NewsArticle; lead?: boolean }) {
  return (
    <Link className={lead ? s.lead : s.story} href={"/news/" + story.slug}>
      <div className={s.cover}>
        <Image fill priority={lead} src={story.image} alt="" sizes="(max-width:760px) 92vw, 48vw" style={{ objectPosition: lead ? "center" : story.imagePosition }} />
      </div>
      <div className={s.info}>
        <div className={s.meta}><span>{story.tag}</span><time dateTime={story.isoDate}>{story.date}</time></div>
        <h2>{story.title}</h2>
        {lead && <p>{story.summary}</p>}
        <span className={s.read}>Read story <ArrowUpRight size={18} /></span>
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
          <span><strong>{source.outlet}</strong> · {source.date}</span>
          <span>{source.title}</span><ArrowUpRight size={19} />
        </a>
      ))}</div>
    </section>
  );
}
