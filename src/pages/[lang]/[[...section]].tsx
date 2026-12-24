import LabHome, { homeCopy } from "@/lib/LabHome";
import Head from "next/head";
import type { GetStaticPropsContext, InferGetStaticPropsType } from "next";
import { alternatives, locales, localized, origin, sections, tag, type Section } from "@/lib/locales";
import { marketing } from "@/lib/marketing";
import { PLANS } from "@/lib/plans";
import LanguageMenu from "@/lib/LanguageMenu";
import styles from "./international.module.css";

export function getStaticPaths() {
  return { fallback: false, paths: locales.filter(l => l !== "en").flatMap(l => sections.map(s => localized(l, s))) };
}

export function getStaticProps({ params }: GetStaticPropsContext) {
  const lang = locales.find(l => l === params?.lang);
  const path = sections.find(s => s === "/" + (Array.isArray(params?.section) ? params.section.join("/") : ""));
  if (!lang || lang === "en" || !path) return { notFound: true as const };
  const plans = path === "/pricing" ? PLANS.map(p => ({
    name: p.name, prices: p.pricing.map(v => ({ amount: v.amountUSD, annual: v.cycle === "annual" }))
  })) : [];
  return { props: { lang, path, copy: marketing[lang], plans } };
}

export default function International({ lang, path, copy, plans }: InferGetStaticPropsType<typeof getStaticProps>) {
  const { pages, examples, steps, actions } = copy;
  const home = path === "/";
  const heading = home ? homeCopy[lang].title : pages[path][1];
  const description = home ? homeCopy[lang].intro : pages[path][2];
  const href = (section: Section) => localized(lang, section);
  const url = origin + href(path);
  const browser = path === "/browser";
  const download = path === "/download";
  const title = heading + " | PalamaLab";
  const image = home ? "/lab/gallery.webp" : browser ? "/browser/screenshot-assistant-markdown.png" : "/palama-app-showcase.webp";
  const store = "https://apps.microsoft.com/detail/" + (browser ? "9p7zl6gg3t5d" : "9PM0544GVWM6");
  const related: Section[] = path === "/company" ? ["/products", "/contact"] : ["/download", "/browser"];
  const schema = {
    "@context": "https://schema.org", "@type": "WebPage", name: title, description, url, inLanguage: tag(lang),
    isPartOf: { "@type": "WebSite", "@id": origin + "/#website", url: origin, name: "PalamaLab" },
    mainEntity: browser || download ? { "@type": "SoftwareApplication", name: browser ? "Palama Browser" : "Palama Co-Worker",
      operatingSystem: "Windows", applicationCategory: "BusinessApplication", downloadUrl: store } : undefined
  };
  return <div className={home ? styles.home : styles.site}>
    <Head>
      <title>{title}</title>
      <meta name="description" content={description} />
      <link rel="canonical" href={url} />
      {Object.entries(alternatives(path)!).map(([code, link]) => <link key={code} rel="alternate" hrefLang={code} href={link} />)}
      <meta property="og:title" content={title} />
      <meta property="og:type" content="website" />
      <meta property="og:site_name" content="PalamaLab" />
      <meta property="og:url" content={url} />
      <meta property="og:description" content={description} />
      <meta property="og:image" content={origin + image} />
      <meta property="og:locale" content={{ ar: "ar_AR", zh: "zh_CN", es: "es_ES", ja: "ja_JP" }[lang]} />
      <meta name="twitter:card" content="summary_large_image" />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, "\\u003c") }} />
    </Head>
    <header>
      <a href={href("/")} dir="ltr"><img width="28" height="28" src="/logo-light.png" alt="" /> PALAMA LAB</a>
      <nav>{sections.slice(1).map(s => <a key={s} href={href(s)} aria-current={path === s ? "page" : undefined}>{pages[s][0]}</a>)}</nav>
      <LanguageMenu lang={lang} path={path} />
    </header>
    {home ? <main><LabHome lang={lang} /></main> : <main>
      <h1>{heading}</h1>
      <p>{description}</p>
      {download && <ol>{steps.map(step => <li key={step}>{step}</li>)}</ol>}
      {plans.length > 0 && <div className={styles.grid}>{plans.map(plan => <article key={plan.name}>
        <h2>{plan.name}</h2>{plan.prices.map(price => <p key={String(price.annual)}>{actions[price.annual ? 2 : 1]} <bdi>${price.amount}</bdi></p>)}
      </article>)}</div>}
      {browser || download ? <a className={styles.button} href={store}>{actions[0]}</a>
        : path === "/contact" || path === "/pricing" ? <a className={styles.button} href={path}>{actions[path === "/contact" ? 4 : 3]} ({actions[5]})</a>
        : <a className={styles.button} href={href("/download")}>{pages["/download"][0]} Palama</a>}
      {(browser || download) && <img className={styles.preview} src={image} alt={browser ? "Palama Browser" : "Palama Co-Worker"} fetchPriority="high" />}
      {(browser || download || path === "/use-cases") && <section>
        <h2><a href={href("/use-cases")}>{pages["/use-cases"][0]}</a></h2>
        <div className={styles.grid}>{examples.map((example, i) => <article key={example}><strong>0{i+1}</strong><p>{example}</p></article>)}</div>
      </section>}
      {["/", "/products", "/company"].includes(path) && <section className={styles.grid}>
        {related.map(s => <a key={s} href={href(s)}><h2>{pages[s][1]}</h2><p>{pages[s][2]}</p></a>)}
      </section>}
    </main>}
    <footer><a href={href("/company")}>PalamaLab</a><a href="mailto:office@palamalab.com">office@palamalab.com</a></footer>
  </div>;
}
