"use client";

import Image from "next/image";
import { useState } from "react";
import { ArrowDown, ArrowRight, CakeSlice, CalendarDays, Footprints, Mail, RotateCcw, Users } from "lucide-react";
import type { Language } from "@/lib/locales";
import brand from "@/lib/Product.module.css";
import Milo from "./Milo";
import Waitlist from "./Waitlist";
import { miloCopy } from "./copy";
import s from "./milo.module.css";

type Copy = typeof miloCopy.en;

function Hero({ lang }: { lang: Language }) {
  const copy = miloCopy[lang];
  return (
    <section className={s.hero} aria-labelledby="milo-title">
      <div className={s.intro}>
        <div className={s.release}>{copy.soon}</div>
        <h1 id="milo-title">{copy.greeting}<em>{copy.name}<span>.</span>
          <svg viewBox="0 0 252 22" preserveAspectRatio="none" aria-hidden="true">
            <path d="M4 16Q96-8 244 8Q254 10 247 14Q123 6 8 22Q0 22 4 16Z" fill="currentColor"/>
          </svg>
        </em></h1>
        <p>{copy.intro}</p>
      </div>

      <div className={s.scene}>
        <svg className={s.arch} viewBox="0 0 600 480" aria-hidden="true">
          <path fill="currentColor" d="M90 451V248Q90 95 300 7Q510 95 510 248V451Z" />
          <path fill="none" stroke="currentColor" strokeWidth="3" d="M75 423V246Q75 87 300 -11Q525 87 525 246V423"/>
        </svg>
        <Image src="/brand/milo-darna-tea.webp" alt={copy.illustration} fill
          sizes="(max-width: 740px) min(90vw, 420px), (max-width: 1440px) 48vw, 700px"
          loading="eager" fetchPriority="high" />
      </div>

      <div className={s.actions}>
        <Waitlist key={lang} lang={lang} />
        <a className={s.examplesLink} href="#preview">
          {copy.seeExamples}<ArrowDown size={18} aria-hidden="true" />
        </a>
      </div>
    </section>
  );
}

const topics = [CalendarDays, Mail, CakeSlice, Users, Footprints];

function Examples({ copy }: { copy: Copy }) {
  const [index, select] = useState(0);
  const [answered, answer] = useState(false);
  const [, question, reply, action, done] = copy.examples[index];

  return (
    <section className={s.examples} id="preview">
      <h2>{copy.examplesTitle}</h2>
      <p>{copy.choose}</p>
      <div className={s.choices} role="group" aria-label={copy.choose}>
        {topics.map((Icon, i) => <button key={i} aria-pressed={index === i} onClick={() => { select(i); answer(false); }}>
          <Icon size={26} strokeWidth={1.8} aria-hidden="true" />{copy.examples[i][0]}
        </button>)}
      </div>
      <div className={s.chat} aria-live="polite">
        <div key={index} className={s.exchange}>
          <p className={s.question}>{question}</p>
          <div className={s.reply}><Milo /><p>{reply}</p></div>
          {answered && <>
            <p className={s.question}>{action}</p>
            <div className={s.reply}><Milo happy /><p>{done}</p></div>
          </>}
        </div>
        <button className={s.follow} onClick={() => answer(!answered)}>
          {answered ? <><RotateCcw size={18}/>{copy.replay}</> : <>{action}<ArrowRight size={18}/></>}
        </button>
      </div>
    </section>
  );
}

export default function Preview({ lang = "en" }: { lang?: Language }) {
  const copy = miloCopy[lang];
  return (
    <div id="milo" className={brand.page + " " + s.page} lang={lang} dir={lang === "ar" ? "rtl" : "ltr"}>
      <Hero lang={lang} />
      <Examples copy={copy} />
      <section className={s.faq}>
        <h2>{copy.faq}</h2>
        <div>
          {copy.answers.map(([question, answer]) => <details key={question}>
            <summary>{question}</summary>
            <p>{answer}</p>
          </details>)}
        </div>
      </section>
    </div>
  );
}
