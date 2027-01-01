import homeStyles from "@/lib/LabHome.module.css";
import ProductStage from "@/lib/ProductStage";
import brand from "@/lib/Product.module.css";
import LabHome, { homeCopy } from "@/lib/LabHome";
import Head from "next/head";
import dynamic from "next/dynamic";
import { useCases } from "@/app/use-cases/copy";
import { companyCopy } from "@/app/company/copy";
import { contactCopy } from "@/app/contact/_components/copy";
import { newsCopy } from "@/app/news/copy";
import MiloPreview from "@/app/milo/Preview";
import { miloCopy } from "@/app/milo/copy";
import type { GetStaticPropsContext, InferGetStaticPropsType } from "next";
import { alternatives, locales, localized, origin, sections, translatedPaths, tag } from "@/lib/locales";
import { marketing } from "@/lib/marketing";
import { pricingCatalog } from "@/app/pricing/catalog";
import PricingClient from "@/app/pricing/PricingClient";
import LanguageMenu from "@/lib/LanguageMenu";
import styles from "./international.module.css";

const WorkflowDemo = dynamic(() => import("@/app/use-cases/WorkflowDemo"));
const Company = dynamic(() => import("@/app/company/Company"));
const NewsClient = dynamic(() => import("@/app/news/NewsClient"));
const VoiceAdvisor = dynamic(() => import("@/app/contact/_components/VoiceAdvisorClient"));

export function getStaticPaths() {
  return { fallback: false, paths: locales.filter(l => l !== "en").flatMap(l => translatedPaths.map(s => localized(l, s))) };
}

export function getStaticProps({ params }: GetStaticPropsContext) {
  const lang = locales.find(l => l === params?.lang);
  const path = translatedPaths.find(s => s === "/" + (Array.isArray(params?.section) ? params.section.join("/") : ""));
  if (!lang || lang === "en" || !path) return { notFound: true as const };
  const plans = path === "/pricing" ? pricingCatalog() : [];
  const lab = companyCopy[lang];
  const contact = contactCopy[lang];
  const news = newsCopy[lang];
  const info = path === "/use-cases" ? [useCases[lang].title + useCases[lang].accent, useCases[lang].intro]
    : path === "/company/about" ? [lab.about, lab.question]
    : path === "/company" ? [lab.overview, lab.intro]
    : path === "/news" ? [news.title, news.intro]
    : path === "/contact/sales" ? [contact.sales, contact.salesIntro]
    : path === "/contact" ? [lab.contact, contact.intro]
    : path === "/milo" ? [miloCopy[lang].greeting + miloCopy[lang].name, miloCopy[lang].intro]
    : path === "/" ? [homeCopy[lang].title, homeCopy[lang].intro]
    : marketing[lang].pages[path].slice(1);
  const voiceAvailable = path.startsWith("/contact") && Boolean(process.env.DEEPGRAM_API_KEY?.trim());
  return { props: { lang, path, copy: marketing[lang], plans, info, aboutLabel: lab.about, voiceAvailable } };
}

export default function International({ lang, path, copy, plans, info, aboutLabel, voiceAvailable }: InferGetStaticPropsType<typeof getStaticProps>) {
  const { pages, examples, steps, actions } = copy;
  const home = path === "/";
  const milo = path === "/milo";
  const [heading, description] = info;
  const company = path === "/company" || path === "/company/about";
  const contact = path === "/contact" || path === "/contact/sales";
  const news = path === "/news";
  const href = (section: typeof translatedPaths[number]) => localized(lang, section);
  const url = origin + href(path);
  const browser = path === "/browser";
  const download = path === "/download";
  const title = heading + " | PalamaLab";
  const catalog = path === "/products";
  const pricing = path === "/pricing";
  const cases = path === "/use-cases";
  const branded = cases || company || contact || news || pricing || home || milo || catalog || browser || download;
  const image = news || path === "/company/about" ? "/news/aui-ventures-2026.jpg" : milo ? "/brand/milo-darna-tea.webp" : browser ? "/brand/chaouen.webp" : cases || download ? "/brand/desk.webp" : "/brand/marrakech.webp";
  const store = "https://apps.microsoft.com/detail/" + (browser ? "9p7zl6gg3t5d" : "9PM0544GVWM6");
  const schema = {
    "@context": "https://schema.org", "@type": "WebPage", name: title, description, url, inLanguage: tag(lang),
    isPartOf: { "@type": "WebSite", "@id": origin + "/#website", url: origin, name: "PalamaLab" },
    mainEntity: browser || download ? { "@type": "SoftwareApplication", name: browser ? "Palama Browser" : "Palama Co-Worker",
      operatingSystem: "Windows", applicationCategory: "BusinessApplication", downloadUrl: store } : undefined
  };
  return <div className={branded ? styles.home : styles.site}>
    <Head>
      <title>{title}</title>
      {milo && <meta name="robots" content="noindex, nofollow" />}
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
    <header className={branded ? styles.homeHeader : undefined}>
      <a href={href("/")} dir="ltr">{branded
        ? <img width="156" height="40" src="/brand/darna.svg" alt="PalamaLab" />
        : <><img width="28" height="28" src="/logo-light.png" alt="" /> PALAMA LAB</>}
      </a>
      <nav>{sections.slice(1).map(s => <a key={s} href={href(s)} aria-current={path === s ? "page" : undefined}>{pages[s][0]}</a>)}</nav>
      <LanguageMenu lang={lang} path={path} />
    </header>
    {cases ? <main><WorkflowDemo lang={lang} /></main>
      : company ? <main><Company lang={lang} about={path === "/company/about"} /></main>
      : news ? <main><NewsClient lang={lang} /></main>
      : contact ? <main><VoiceAdvisor key={path} lang={lang} voiceAvailable={voiceAvailable} variant={path === "/contact/sales" ? "sales" : "contact"} /></main>
      : pricing ? <main><PricingClient initialPlans={plans} lang={lang} /></main> : milo ? <main><MiloPreview lang={lang} /></main> : home ? <main><LabHome lang={lang} /></main>  : catalog ? (
      <main className={homeStyles.home + " " + styles.catalog} dir={lang === "ar" ? "rtl" : "ltr"}>
        <h1>{heading}</h1>
        <p>{description}</p>
        <ProductStage names={["Palama Co-Worker", "Palama Browser", "Milo"]} urls={[href("/download"), href("/browser"), href("/milo")]} copy={homeCopy[lang]} />
        <a className={styles.button} href={href("/download")}>{pages["/download"][0]} Palama</a>
      </main>
    ) : <main className={branded ? brand.page : undefined}>
      <div className={branded ? brand.hero : undefined}>
      <div>
      <h1>{heading}</h1>
      <p>{description}</p>
      {download && <ol>{steps.map(step => <li key={step}>{step}</li>)}</ol>}
      {browser || download ? <a className={styles.button} href={store}>{actions[0]}</a>
        : <a className={styles.button} href={href("/download")}>{pages["/download"][0]} Palama</a>}
      </div>
      {branded && <img className={brand.art} src={image} width={1536} height={1024} alt="" />}
      </div>
      {(browser || download) && <img className={styles.preview} src={browser ? "/browser/screenshot-assistant-markdown.png" : "/palama-app-showcase.webp"} alt={browser ? "Palama Browser" : "Palama Co-Worker"} fetchPriority="high" />}
      {(browser || download) && <section>
        <h2><a href={href("/use-cases")}>{pages["/use-cases"][0]}</a></h2>
        <div className={styles.grid}>{examples.map((example, i) => <article key={example}><strong>0{i+1}</strong><p>{example}</p></article>)}</div>
      </section>}
    </main>}
    <footer>
      <a href={href("/company")}>PalamaLab</a>
      <a href={href("/company/about")}>{aboutLabel}</a>
      <a href={href("/news")}>{homeCopy[lang].news}</a>
      <a href={href("/contact")}>{homeCopy[lang].contact}</a>
      <a href="mailto:office@palamalab.com" dir="ltr">office@palamalab.com</a>
    </footer>
  </div>;
}
