import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Fingerprint, Layers, ListChecks } from "lucide-react";
import { localized, type Language } from "@/lib/locales";
import { companyCopy } from "./copy";
import AtlasWindow from "./Window";
import s from "./company.module.css";

const products = [
  ["Palama Co-Worker", "/download", "/brand/desk.webp"],
  ["Palama Browser", "/browser", "/brand/chaouen.webp"],
  ["Milo", "/milo", "/brand/milo-friends.webp"],
];
const milestones = ["palama-co-worker-formerly-palama-persona-ventures-adventure-2026", "from-palama-persona-to-palama-co-worker"];
const icons = [ListChecks, Fingerprint, Layers];

export default function Company({ lang = "en", about = false }: { lang?: Language; about?: boolean }) {
  const c = companyCopy[lang];
  const to = (path: string) => localized(lang, path);
  return (
    <div id="company" className={s.page} dir={lang === "ar" ? "rtl" : "ltr"} lang={lang}>
      <section className={s.hero}>
        <div>
          <p className={s.eyebrow}><bdi>PalamaLab</bdi>{about ? c.about : c.overview}</p>
          <h1>{about ? c.start : c.title}<span>{about ? c.city : c.accent}</span></h1>
          <p className={s.intro}>{about ? c.question : c.intro}</p>
          <div className={s.links}>
            <Link href={about ? "#story" : to("/company/about")}>{about ? c.timeline : c.storyLink}<ArrowRight size={18} aria-hidden /></Link>
            <Link href={to(about ? "/company" : "/products")}>{about ? c.overview : c.products}<ArrowUpRight size={18} aria-hidden /></Link>
          </div>
        </div>
        {about ? <figure className={s.photo}>
          <div>
            <Image priority width={1200} height={800} src="/news/aui-ventures-2026.jpg" sizes="(max-width:840px) 90vw, 46vw" alt="" />
            <span aria-hidden="true"><Image src="/brand/darna-mark.svg" alt="" width={62} height={62} /></span>
          </div>
          <figcaption>{c.photo}</figcaption>
        </figure> : <AtlasWindow />}
      </section>

      {about ? <>
        <section id="story" className={s.timeline}>
          <h2>{c.timeline}</h2>
          <ol>
            {c.chapters.map(([when, title, body], i) => (
              <li key={when}>
                <span>{when}</span>
                <h3>{title}</h3>
                <p>{body}</p>
                <Link href={i < 2 ? "/news/" + milestones[i] : to("/milo")}>
                  {i < 2 ? c.more : "Milo"}<ArrowUpRight size={17} aria-hidden />
                </Link>
              </li>
            ))}
          </ol>
        </section>
        <section className={s.people}>
          <h2>{c.people}</h2>
          <div><h3>{c.creators}</h3><p dir="ltr">Ayoub Alioui<br />Nouhaila Lakhchaf<br />Rolando Soto</p></div>
          <div><h3>{c.mentors}</h3><p dir="ltr">Mahmoud Tatari<br />Touria Benlafqih</p></div>
        </section>
      </> : <>
        <section className={s.products}>
          <h2>{c.tools}</h2>
          <div>
            {products.map(([name, path, src], i) => (
              <Link href={to(path)} key={path}>
                <Image src={src} width={150} height={150} sizes="110px" alt="" />
                <div>
                  <h3><bdi>{name}</bdi><ArrowUpRight size={18} aria-hidden /></h3>
                  <p>{c.jobs[i]}</p>
                  {path === "/milo" && <strong>{c.soon}</strong>}
                </div>
              </Link>
            ))}
          </div>
        </section>
        <section className={s.values}>
          <h2>{c.approach}</h2>
          <div>
            {c.principles.map(([title, desc], i) => {
              const Icon = icons[i];
              return <div key={title}><Icon size={36} aria-hidden /><h3>{title}</h3><p>{desc}</p></div>;
            })}
          </div>
        </section>
      </>}
      <section className={s.end}>
        <h2>{c.together}</h2>
        <div className={s.links}>
          <Link href={to("/contact")}>{c.contact}<ArrowRight size={18} aria-hidden /></Link>
          <Link href={to("/news")}>{c.news}<ArrowUpRight size={18} aria-hidden /></Link>
        </div>
      </section>
    </div>
  );
}
