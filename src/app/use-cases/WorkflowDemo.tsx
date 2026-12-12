"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  ArrowRight, Check, Copy, FileText, Folder, MessageSquareText, Pause, Play,
  RotateCcw, Terminal, type LucideIcon,
} from "lucide-react";
import { workflows } from "./workflows";
import s from "./workflow.module.css";

type Example = (typeof workflows)[number];

function subscribe(refresh: () => void) {
  window.addEventListener("hashchange", refresh);
  window.addEventListener("popstate", refresh);
  // Next Link can update the fragment via the History API.
  const navigation = (window as Window & { navigation?: EventTarget }).navigation;
  // Wait until Next has committed the navigation before notifying React.
  const onEntryChange = () => queueMicrotask(refresh);
  navigation?.addEventListener("currententrychange", onEntryChange);
  return () => {
    window.removeEventListener("hashchange", refresh);
    window.removeEventListener("popstate", refresh);
    navigation?.removeEventListener("currententrychange", onEntryChange);
  };
}

export default function WorkflowDemo() {
  const hash = useSyncExternalStore(subscribe, () => location.hash.slice(1), () => "");
  const example = workflows.find(item => item.id === hash) ?? workflows[0];
  return (
    <div className={s.wrap}>
      <nav className={s.categories} aria-label="Choose a use case">
        {workflows.map(({ id, name, icon: Icon }) => (
          <a id={id} key={id} href={"#" + id} aria-current={example.id === id ? "true" : undefined}>
            <Icon size={16} /> {name}
          </a>
        ))}
      </nav>
      <ExamplePanel key={example.id} example={example} />
    </div>
  );
}

function ExamplePanel({ example }: { example: Example }) {
  const [stage, setStage] = useState(2);
  const [playing, setPlaying] = useState(false);
  const [copy, setCopy] = useState<"idle" | "copied" | "manual">("idle");
  const prompt = useRef<HTMLParagraphElement>(null);
  const step = example.steps[stage];

  useEffect(() => {
    if (!playing) return;
    const timer = window.setTimeout(() => {
      if (stage < 2) setStage(stage + 1);
      else setPlaying(false);
    }, 3000);
    return () => window.clearTimeout(timer);
  }, [playing, stage]);

  useEffect(() => {
    if (copy === "idle") return;
    const timer = window.setTimeout(() => setCopy("idle"), 2300);
    return () => window.clearTimeout(timer);
  }, [copy]);

  async function copyPrompt() {
    try {
      await navigator.clipboard.writeText(example.prompt);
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

  const PlaybackIcon = playing ? Pause : stage === 2 ? RotateCcw : Play;

  return (
    <section className={s.walkthrough} aria-label={example.title}>
      <div className={s.prompt}>
        <div className={s.promptHead}>
          <span><MessageSquareText size={15}/> Your prompt</span>
          <button onClick={copyPrompt} aria-live="polite">
            {copy === "copied" ? <Check size={14}/> : <Copy size={14}/>}
            {copy === "idle" ? "Copy prompt" : copy === "copied" ? "Copied" : "Text selected"}
          </button>
        </div>
        <p ref={prompt}>{example.prompt}</p>
      </div>

      <div className={s.flow}>
        <div className={s.rail}>
          {example.steps.map(({icon: Icon, title, detail}, index) => (
            <button className={s.stop} key={title} aria-pressed={stage === index}
              data-reached={index <= stage} aria-controls="example-output"
              onClick={() => { setPlaying(false); setStage(index); }}>
              <span className={s.node}><Icon size={19} /></span>
              <span className={s.instruction}>
                <strong>{title}</strong>
                <span>{detail}</span>
              </span>
              {stage === index && <span aria-hidden="true" className={s.connector} />}
            </button>
          ))}
        </div>
        <div className={s.canvas}>
          <div className={s.canvasHeader}>
            <span>Example {stage === 2 ? "result" : "preview"}</span>
            <button onClick={togglePlayback}>
              <PlaybackIcon size={13}/>{playing ? "Pause" : stage === 2 ? "Replay" : "Play"}
            </button>
          </div>
          <div id="example-output" aria-live="polite" aria-atomic="true">
            <Preview key={stage} example={example} stage={stage} />
          </div>
          <div className={s.caption}>
            <span>0{stage + 1} / 03</span>
            <span>{step.title}</span>
            <button aria-label={stage === 2 ? "Return to first step" : "Next step"}
              onClick={() => { setPlaying(false); setStage((stage + 1) % 3); }}>
              <ArrowRight size={16}/>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

function Preview({example, stage}: {example: Example; stage: number}) {
  const {file, rows} = example.steps[stage];
  const isCode = example.id === "developers";
  const FileIcon: LucideIcon = isCode ? Terminal : example.steps[stage].icon;
  return (
    <div className={s.artifact} data-kind={example.id}>
      <div className={s.titlebar}>
        <FileIcon size={16}/><span>{file}</span>
        <i aria-hidden="true"/><i aria-hidden="true"/><i aria-hidden="true"/>
      </div>
      {example.id === "business" ? (
        <table className={s.sheet}>
          <thead><tr>{[["Sender","Attachment","Total"],["Invoice","PDF","Sheet"],["Vendor","Total","Status"]][stage].map(title => <th key={title}>{title}</th>)}</tr></thead>
          <tbody>{rows.map(([name, amount, status]) => (
            <tr key={name}><td>{name}</td><td>{amount}</td>
              <td>{stage === 2 ? <span data-review={status === "Review"}>{status}</span> : status}</td>
            </tr>
          ))}</tbody>
        </table>
      ) : isCode ? (
        <pre className={s.code}>{rows.map(([line]) => <span key={line}>{line}</span>)}</pre>
      ) : (
        <div className={s.list}>
          {example.id === "teams" && <strong>Launch week</strong>}
          {rows.map(([label, text]) => (
            <div key={label}>
              {example.id === "personal" ? <Folder size={15}/> : <FileText size={14}/>}
              <b>{label}</b><span>{text}</span>
            </div>
          ))}
        </div>
      )}
      {stage === 2 && (
        <div className={s.outcome}>
          <Check size={14} />
          {{business: "2 matched · $30 discrepancy", developers: "Cart tests passed", personal: "4 tabs open · 3 groups", teams: "Draft saved · Not shared"}[example.id]}
        </div>
      )}
    </div>
  );
}
