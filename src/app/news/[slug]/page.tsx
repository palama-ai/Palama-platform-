import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { NEWS_ARTICLES, getNewsArticle } from "@/lib/news-articles";
import { sitePageMetadata } from "@/lib/site-metadata";
import { Sources, Story } from "../Stories";
import s from "../News.module.css";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return NEWS_ARTICLES.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props) {
  const article = getNewsArticle((await params).slug);
  if (!article) notFound();
  const meta = sitePageMetadata({
    title: article.title,
    description: article.summary,
    path: "/news/" + article.slug,
    image: article.image,
    type: "article",
  });
  return { ...meta, openGraph: { ...meta.openGraph, type: "article" as const, publishedTime: article.isoDate, section: article.tag } };
}

export default async function NewsArticlePage({ params }: Props) {
  const article = getNewsArticle((await params).slug);
  if (!article) notFound();
  const cover = article.gallery.find(photo => photo.src === article.image);
  const gallery = article.gallery.filter(photo => photo.src !== article.image);
  const related = NEWS_ARTICLES.filter(item => item.slug !== article.slug).slice(0, 2);
  const origin = "https://www.palamalab.com";
  const publisher = { "@type": "Organization", "@id": origin + "/#organization", name: "PalamaLab", url: origin };
  const schema = {
    "@context": "https://schema.org", "@type": "NewsArticle",
    headline: article.title, description: article.summary, datePublished: article.isoDate,
    articleSection: article.tag, mainEntityOfPage: origin + "/news/" + article.slug,
    image: [article.image, ...gallery.map(photo => photo.src)].map(path => origin + path),
    author: publisher, publisher,
  };

  return (
    <div className={s.page}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, "\\u003c") }} />
      <article>
        <header className={s.title}>
          <div className={s.meta}><span>{article.tag}</span><time dateTime={article.isoDate}>{article.date}</time></div>
          <h1>{article.title}</h1>
          <p>{article.summary}</p>
        </header>
        <figure>
          <a className={s.hero} href={article.image} target="_blank" rel="noopener noreferrer">
            <Image fill src={article.image} alt={cover?.caption || article.title} priority sizes="(max-width: 1200px) 92vw, 1150px" />
          </a>
          <figcaption>{cover?.caption}</figcaption>
        </figure>
        <div className={s.body}>
          <aside>
            <p>{article.eventDate}</p>
            <dl>{article.highlights.map(h => <div key={h.label}><dt>{h.label}</dt><dd>{h.value}</dd></div>)}</dl>
          </aside>
          <div className={s.prose}>
            {article.paragraphs.map(p => <p key={p}>{p}</p>)}
            {article.tag === "Product" && <Link href="/download">Explore Palama Co-Worker →</Link>}
          </div>
        </div>
        {gallery.length > 0 && <section>
          <h2 className={s.sectionTitle}>In pictures</h2>
          <div className={s.photos}>{gallery.map(photo => (
            <figure key={photo.src}>
              <a href={photo.src} target="_blank" rel="noopener noreferrer"><Image fill sizes="(max-width:760px) 92vw, 50vw" src={photo.src} alt={photo.caption} /></a>
              <figcaption>{photo.caption}</figcaption>
            </figure>
          ))}</div>
        </section>}
        <Sources sources={article.sources} heading="Sources" />
      </article>
      <div className={s.more}><h2 className={s.sectionTitle}>More stories</h2><Link href="/news">All news ↗</Link></div>
      <div className={s.grid}>{related.map(item => <Story key={item.slug} story={item} />)}</div>
    </div>
  );
}
