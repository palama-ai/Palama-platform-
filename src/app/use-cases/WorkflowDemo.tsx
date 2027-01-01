"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  ArrowUpRight, Check, ChevronLeft, ChevronRight, Copy as CopyIcon, FileText, Folder,
  Pause, Play, RotateCcw, Clock3, Compass,
} from "lucide-react";
import { localized, type Language } from "@/lib/locales";
import { sample, workflows } from "./workflows";
import { useCases, type Copy } from "./copy";
import Medina from "./Medina";
import s from "./workflow.module.css";

type Example = (typeof workflows)[number];

function subscribe(refresh: () => void) {
  window.addEventListener("hashchange", refresh);
  window.addEventListener("popstate", refresh);
  // Next Link can update the fragment via the History API.
  const navigation = (window as Window & { navigation?: EventTarget }).navigation;
  const onEntryChange = () => queueMicrotask(refresh);
  navigation?.addEventListener("currententrychange", onEntryChange);
  return () => {
    window.removeEventListener("hashchange", refresh);
    window.removeEventListener("popstate", refresh);
    navigation?.removeEventListener("currententrychange", onEntryChange);
  };
}

export default function WorkflowDemo({ lang = "en" }: { lang?: Language }) {
  const hash = useSyncExternalStore(subscribe, () => location.hash.slice(1), () => "");
  const example = workflows.find(item => item.id === hash) ?? workflows[0];
  const c = useCases[lang];
  return (
    <div className={s.page} id="use-cases" lang={lang} dir={lang === "ar" ? "rtl" : "ltr"}>
      <header className={s.intro}>
        <h1>{c.title}<span>{c.accent}
          <svg viewBox="0 0 52 48" aria-hidden="true" fill="none" stroke="#FF8743" strokeWidth="8" strokeLinecap="round">
            <path d="M6 23 11 6M21 31 39 12M30 42 48 37"/>
          </svg>
        </span></h1>
        <p>{c.intro}</p>
      </header>
      <nav className={s.categories} aria-label={c.choose}>
        {workflows.map(({ id, icon: Icon }) => (
          <a id={id} key={id} href={"#" + id} aria-current={example.id === id ? "true" : undefined}>
            <Icon size={18} aria-hidden />{c[id].name}
          </a>
        ))}
      </nav>
      <ExamplePanel key={lang + example.id} example={example} lang={lang} />
      <div className={s.cta}>
        <Link href={localized(lang, "/download")}>{c.download}<ArrowUpRight size={18} aria-hidden /></Link>
        <Link href="/dashboard">{c.dashboard}<ArrowUpRight size={18} aria-hidden /></Link>
      </div>
    </div>
  );
}

function ExamplePanel({ example, lang }: { example: Example; lang: Language }) {
  const c = useCases[lang];
  const task = c[example.id];
  const [stage, setStage] = useState(2);
  const [playing, setPlaying] = useState(false);
  const [copy, setCopy] = useState<"idle" | "copied" | "manual">("idle");
  const prompt = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (!playing) return;
    const timer = window.setTimeout(() => {
      if (stage < 2) setStage(stage + 1);
      else setPlaying(false);
    }, 3500);
    return () => window.clearTimeout(timer);
  }, [playing, stage]);

  useEffect(() => {
    if (copy === "idle") return;
    const timer = window.setTimeout(() => setCopy("idle"), 2300);
    return () => window.clearTimeout(timer);
  }, [copy]);

  async function copyPrompt() {
    try {
      await navigator.clipboard.writeText(task.prompt);
      setCopy("copied");
    } catch {
      if (prompt.current) window.getSelection()?.selectAllChildren(prompt.current);
      setCopy("manual");
    }
  }

  function togglePlayback() {
    if (!playing && stage === 2) setStage(0);
    setPlaying(!playing);
  }

  function goTo(index: number) {
    setPlaying(false);
    setStage((index + 3) % 3);
  }

  const PlaybackIcon = playing ? Pause : stage === 2 ? RotateCcw : Play;
  return (
    <section className={s.walkthrough} aria-labelledby="task-title" data-task={example.id}>
      <div className={s.task}>
        <div className={s.product}>
          <Link href={localized(lang, example.path)}>
            {example.id === "personal" ? <Compass size={24} color="#ca5015" aria-hidden /> :
              <i aria-hidden="true" data-milo={example.id === "home"} />}
            <bdi>{example.product}</bdi><ArrowUpRight size={16} aria-hidden />
          </Link>
          {example.id === "home" && <small>{c.upcoming}</small>}
        </div>
        <h2 id="task-title">{task.title}</h2>
        <p ref={prompt}>{task.prompt}</p>
        <button type="button" onClick={copyPrompt} aria-live="polite" className={s.copy}>
          {copy === "copied" ? <Check size={17} aria-hidden /> : <CopyIcon size={17} aria-hidden />}
          {copy === "idle" ? c.copy : copy === "copied" ? c.copied : c.selected}
        </button>
      </div>
      <div className={s.canvas}>
        <Medina />
        <div className={s.artifact} data-terminal={example.id === "developers"}>
          <div id="example-output" aria-live="polite" aria-atomic="true">
            <Preview key={stage} example={example} stage={stage} c={c} />
          </div>
        </div>
      </div>
      <div className={s.controls}>
        <div className={s.transport}>
          <button className={s.play} type="button" onClick={togglePlayback}>
            <PlaybackIcon size={16} aria-hidden />{playing ? c.pause : stage === 2 ? c.replay : c.play}
          </button>
          <button type="button" aria-label={c.previous} onClick={() => goTo(stage - 1)}><ChevronLeft size={19} /></button>
          <div className={s.stages}>
            {task.steps.map(([label], i) => (
              <button type="button" key={label} onClick={() => goTo(i)} aria-label={label} title={label}
                aria-pressed={stage === i} aria-controls="example-output">{i + 1}</button>
            ))}
          </div>
          <button type="button" aria-label={c.next} onClick={() => goTo(stage + 1)}><ChevronRight size={19} /></button>
        </div>
        <div className={s.detail} aria-live="polite">
          <h3>{task.steps[stage][0]}</h3>
          <p>{task.steps[stage][1]}</p>
        </div>
      </div>
    </section>
  );
}

function Preview({ example, stage, c }: { example: Example; stage: number; c: Copy }) {
  const { file, rows, code } = sample(example.id, stage, c);
  const FileIcon = example.steps[stage];
  const RowIcon = example.id === "personal" ? Folder : example.id === "home" ? Clock3 : FileText;
  return (
    <div className={s.preview}>
      <div className={s.titlebar}>
        <FileIcon size={18} aria-hidden /><bdi>{file}</bdi>
        <span>{stage === 2 ? c.result : c.preview}</span>
      </div>
      {example.id === "business" ? (
        <table className={s.sheet}>
          <thead><tr>{c.invoice[stage].map(title => <th scope="col" key={title}>{title}</th>)}</tr></thead>
          <tbody>{rows.map(([name, amount, status], i) => (
            <tr key={name}><td><bdi>{name}</bdi></td><td><bdi dir="ltr">{amount}</bdi></td>
              <td>{stage === 2 ? <span data-review={i === 2}>{status}</span> : <bdi dir="ltr">{status}</bdi>}</td>
            </tr>
          ))}</tbody>
        </table>
      ) : code ? (
        <pre className={s.code} dir="ltr">{code}</pre>
      ) : (
        <div className={s.list}>
          {rows.map(([label, text]) => <div key={label}>
            <RowIcon size={16} aria-hidden /><bdi>{label}</bdi><span>{text}</span>
          </div>)}
        </div>
      )}
      {stage === 2 && <div className={s.outcome}><Check size={17} aria-hidden />{c[example.id].outcome}</div>}
    </div>
  );
}
