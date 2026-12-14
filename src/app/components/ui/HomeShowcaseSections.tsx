"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Check,
  Code2,
  Cpu,
  FolderOpen,
  Globe,
  Layers,
  Lock,
  Mail,
  Monitor,
  ShieldCheck,
  Terminal,
  ArrowUp,
  ArrowUpRight,
} from "lucide-react";

const ECOSYSTEM_TOOLS = [
  { name: "Gmail", icon: <Mail size={14} /> },
  { name: "Google Drive", icon: <FolderOpen size={14} /> },
  { name: "Notion", icon: <Layers size={14} /> },
  { name: "GitHub", icon: <Code2 size={14} /> },
  { name: "Browser", icon: <Globe size={14} /> },
  { name: "Terminal", icon: <Terminal size={14} /> },
  { name: "Windows", icon: <Monitor size={14} /> },
];

const WORKSPACE_ROWS = [
  { id: "drive", label: "Google Drive", icon: <FolderOpen size={13} /> },
  { id: "notion", label: "Notion Pages", icon: <Layers size={13} /> },
  { id: "gmail", label: "Gmail Workspace", icon: <Mail size={13} /> },
  { id: "terminal", label: "Local Terminal", icon: <Terminal size={13} /> },
];

const CAPS = [
  { icon: <Monitor size={17} />, label: "Native desktop & browser control" },
  { icon: <Cpu size={17} />, label: "Real-time, multi-model execution" },
  { icon: <Lock size={17} />, label: "Connected apps & local permissions" },
];

const WORKFLOW_STEPS = [
  {
    num: "01",
    title: "Connect Workspace",
    desc:
      "Connect services such as Gmail, Google Drive, and Notion, or open a local terminal.",
    body: (activeConnector: string, onSelect: (id: string) => void) => (
      <div
        style={{
          marginTop: 20,
          display: "flex",
          flexDirection: "column",
          gap: 6,
          textAlign: "left",
        }}
      >
        {WORKSPACE_ROWS.map((row) => {
          const selected = activeConnector === row.id;
          return (
            <button
              key={row.id}
              type="button"
              onClick={() => onSelect(row.id)}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 8,
                width: "100%",
                padding: "9px 11px",
                borderRadius: 10,
                fontSize: "0.76rem",
                fontFamily: "inherit",
                cursor: "pointer",
                fontWeight: selected ? 600 : 400,
                background: selected
                  ? "linear-gradient(90deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0.09) 100%)"
                  : "rgba(255,255,255,0.025)",
                border: selected
                  ? "1px solid rgba(255,255,255,0.34)"
                  : "1px solid rgba(255,255,255,0.06)",
                boxShadow: selected
                  ? "0 8px 24px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.28)"
                  : "none",
                color: selected ? "#ffffff" : "#71717a",
                transition: "all 0.16s ease",
              }}
            >
              <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                <span
                  style={{
                    color: selected ? "#ffffff" : "#71717a",
                    display: "inline-flex",
                  }}
                >
                  {row.icon}
                </span>
                <span>{row.label}</span>
              </span>
              {selected && <Check size={12} color="#ffffff" />}
            </button>
          );
        })}
      </div>
    ),
  },
  {
    num: "02",
    title: "Plan + Execute",
    desc:
      "Describe a goal once and let Palama plan and carry out the task.",
    body: () => (
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 14, marginTop: 10 }}>
        <div style={{ position: "relative", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div
            aria-hidden="true"
            style={{
              position: "absolute",
              width: 110,
              height: 110,
              borderRadius: "50%",
              background: "radial-gradient(circle, rgba(255,255,255,0.16) 0%, transparent 72%)",
              pointerEvents: "none",
            }}
          />
          <svg width="108" height="104" viewBox="0 0 120 116" fill="none" aria-hidden="true">
            <circle cx="18" cy="24" r="1.2" fill="#fff" opacity="0.55" />
            <circle cx="102" cy="30" r="1" fill="#fff" opacity="0.45" />
            <circle cx="24" cy="88" r="1" fill="#fff" opacity="0.35" />
            <circle cx="96" cy="84" r="1.3" fill="#fff" opacity="0.5" />
            <polygon points="60,12 80,23 60,34 40,23" fill="rgba(255,255,255,0.28)" stroke="rgba(255,255,255,0.45)" strokeWidth="0.8" />
            <polygon points="40,23 60,34 60,55 40,44" fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.22)" strokeWidth="0.8" />
            <polygon points="80,23 60,34 60,55 80,44" fill="rgba(255,255,255,0.16)" stroke="rgba(255,255,255,0.32)" strokeWidth="0.8" />
            <polygon points="39,47 59,58 39,69 19,58" fill="rgba(255,255,255,0.2)" stroke="rgba(255,255,255,0.34)" strokeWidth="0.8" />
            <polygon points="19,58 39,69 39,92 19,81" fill="rgba(255,255,255,0.05)" stroke="rgba(255,255,255,0.16)" strokeWidth="0.8" />
            <polygon points="59,58 39,69 39,92 59,81" fill="rgba(255,255,255,0.12)" stroke="rgba(255,255,255,0.24)" strokeWidth="0.8" />
            <polygon points="81,47 101,58 81,69 61,58" fill="rgba(255,255,255,0.22)" stroke="rgba(255,255,255,0.36)" strokeWidth="0.8" />
            <polygon points="61,58 81,69 81,92 61,81" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.18)" strokeWidth="0.8" />
            <polygon points="101,58 81,69 81,92 101,81" fill="rgba(255,255,255,0.14)" stroke="rgba(255,255,255,0.28)" strokeWidth="0.8" />
          </svg>
        </div>
        <div
          style={{
            width: "100%",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "7px 7px 7px 13px",
            borderRadius: 9999,
            background: "linear-gradient(180deg, rgba(255,255,255,0.09) 0%, rgba(255,255,255,0.04) 100%)",
            border: "1px solid rgba(255,255,255,0.18)",
            boxShadow: "0 8px 20px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.18)",
            fontSize: "0.73rem",
            color: "#e4e4e7",
          }}
        >
          <span>Give any command…!</span>
          <span
            style={{
              width: 24,
              height: 24,
              borderRadius: "50%",
              background: "#ffffff",
              color: "#09090b",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              boxShadow: "0 0 12px rgba(255,255,255,0.3)",
            }}
          >
            <ArrowUp size={12} strokeWidth={2.4} />
          </span>
        </div>
      </div>
    ),
  },
  {
    num: "03",
    title: "Inspect Output",
    desc:
      "Review browser actions, terminal runs, and file changes as work progresses.",
    body: () => (
      <div
        style={{
          marginTop: 22,
          borderRadius: "14px 14px 0 0",
          background: "linear-gradient(180deg, rgba(255,255,255,0.07) 0%, #050507 40%)",
          border: "1px solid rgba(255,255,255,0.16)",
          borderBottom: "none",
          boxShadow: "inset 0 1px 0 rgba(255,255,255,0.22)",
          textAlign: "left",
          fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
          fontSize: "0.68rem",
          lineHeight: 1.65,
          color: "#a1a1aa",
          overflow: "hidden",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
          <div style={{ display: "flex", gap: 4 }}>
            <span style={{ width: 6, height: 6, borderRadius: "50%", background: "rgba(255,255,255,0.28)" }} />
            <span style={{ width: 6, height: 6, borderRadius: "50%", background: "rgba(255,255,255,0.18)" }} />
            <span style={{ width: 6, height: 6, borderRadius: "50%", background: "rgba(255,255,255,0.12)" }} />
          </div>
          <span style={{ fontSize: "0.6rem", color: "#71717a" }}>palama.config.json</span>
        </div>
        <div><span style={{ color: "#52525b", marginRight: 8 }}>1</span><span style={{ color: "#ffffff" }}>&quot;desktop&quot;: &#123;</span></div>
        <div><span style={{ color: "#52525b", marginRight: 8 }}>2</span>&nbsp;&nbsp;&quot;browser&quot;: <span style={{ color: "#e4e4e7" }}>&quot;active&quot;</span>,</div>
        <div><span style={{ color: "#52525b", marginRight: 8 }}>3</span>&nbsp;&nbsp;&quot;terminal&quot;: <span style={{ color: "#e4e4e7" }}>&quot;verified&quot;</span>,</div>
        <div><span style={{ color: "#52525b", marginRight: 8 }}>4</span>&nbsp;&nbsp;&quot;gates&quot;: <span style={{ color: "#ffffff" }}>true</span></div>
        <div><span style={{ color: "#52525b", marginRight: 8 }}>5</span><span style={{ color: "#ffffff" }}>&#125;</span></div>
      </div>
    ),
  },
];

export default function HomeShowcaseSections() {
  const [activeConnector, setActiveConnector] = useState("gmail");

  return (
    <div
      className="hm-root"
      style={{
        width: "100%",
        background: "#000000",
        color: "#ffffff",
        fontFamily: "var(--font-geist-sans), 'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
      }}
    >
      <style>{`
        .hm-root {
          --line: #1f1f26;
          --accent: #2563eb;
          --accent-ink: #ffffff;
          --radius: 18px;
        }
        .hm-wrap {
          max-width: 1140px;
          margin: 0 auto;
          padding: 0 24px;
        }
        .hm-section {
          padding: 96px 0;
        }
        .hm-section--tight {
          padding-top: 48px;
        }
        .hm-head {
          text-align: left;
          max-width: 700px;
          margin: 0 0 10px;
        }
        .hm-head h2 {
          font-size: clamp(2rem, 4vw, 3rem);
          font-weight: 700;
          letter-spacing: -0.04em;
          line-height: 1.12;
          color: #ffffff;
          margin: 0 0 14px;
        }
        .hm-sub {
          font-size: 0.95rem;
          color: #8a8b94;
          line-height: 1.75;
          max-width: 640px;
          margin: 0;
          text-wrap: pretty;
        }
        .hm-sub strong { color: #dedee4; font-weight: 500; }
        .hm-examples {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          font-size: 0.88rem;
          font-weight: 500;
          color: #99c2ff;
          margin-top: 28px;
          text-decoration: none;
        }
        .hm-examples:hover { text-decoration: underline; text-underline-offset: 4px; }
        .hm-company {
          border-top: 1px solid #262629;
          padding: 48px 0 58px;
          max-width: 700px;
        }
        .hm-company h2 { font-size: 1rem; font-weight: 550; letter-spacing: -0.03em; margin: 0 0 10px; color: #dedee4; }
        .hm-company p { max-width: 530px; line-height: 1.7; font-size: 0.95rem; color: #8a8b94; margin: 0 0 10px; }
        .hm-company a { color: #ffffff; text-decoration: underline; }

        /* 02 — Meet Palama */
        .hm-caps { display: flex; gap: 30px; margin-top: 24px; flex-wrap: wrap; }
        .hm-cap { display: flex; align-items: center; gap: 10px; }
        .hm-cap svg { color: #d4d4d8; flex-shrink: 0; }
        .hm-cap span { color: #e7e7ec; font-size: 0.92rem; font-weight: 500; letter-spacing: -0.01em; }
        .hm-actions { display: flex; gap: 12px; flex-wrap: wrap; margin-top: 34px; }
        .hm-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          border-radius: 10px;
          border: 0;
          font-size: 0.92rem;
          font-weight: 600;
          letter-spacing: -0.01em;
          padding: 11px 22px;
          cursor: pointer;
          transition: opacity 0.15s ease, transform 0.12s ease;
          text-decoration: none;
        }
        .hm-btn--accent { background: var(--accent); color: var(--accent-ink); }
        .hm-btn--ghost { background: transparent; border: 1px solid var(--line); color: #ffffff; }
        .hm-btn:hover:not(:disabled) { opacity: 0.9; }
        .hm-btn:active { transform: scale(0.985); }
        .hm-btn:focus-visible { outline: 2px solid var(--accent); outline-offset: 3px; }

        /* 03 — Workflow cards */
        .hm-grid3 {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 20px;
          margin-top: 44px;
        }
        .hm-card {
          position: relative;
          overflow: hidden;
          border-radius: var(--radius);
          background: linear-gradient(180deg, rgba(255,255,255,0.04) 0%, #08080c 100%);
          border: 1px solid var(--line);
          box-shadow: inset 0 1px 0 rgba(255,255,255,0.10), 0 24px 50px rgba(0,0,0,0.5);
          display: flex;
          flex-direction: column;
          padding: 24px;
          min-height: 420px;
          transition: border-color 0.25s ease, transform 0.25s ease;
        }
        .hm-card:hover { border-color: #3a3a42; }
        .hm-num {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 24px;
          height: 24px;
          border-radius: 6px;
          background: var(--accent);
          color: var(--accent-ink);
          font-size: 0.75rem;
          font-weight: 700;
          margin-bottom: 14px;
        }
        .hm-card h3 {
          font-size: 1.06rem;
          font-weight: 600;
          color: #ffffff;
          margin: 0 0 8px;
          letter-spacing: -0.02em;
        }
        .hm-card p {
          font-size: 0.8rem;
          color: #8a8b94;
          line-height: 1.6;
          margin: 0 0 16px;
        }
        .hm-body { margin-top: auto; }

        /* 04 — Bento */
        .hm-bento {
          display: grid;
          grid-template-columns: 1.6fr 1fr;
          gap: 16px;
          margin-top: 40px;
        }
        .hm-bento-tall { grid-row: span 2; grid-column: 1; }
        .hm-bento-oauth { grid-row: 1; grid-column: 2; }
        .hm-bento-keys { grid-row: 2; grid-column: 2; }
        .hm-bento-makers { grid-row: 3; grid-column: 1 / 3; }
        .hm-bento-code { grid-row: 4; grid-column: 1 / 3; }
        .hm-bento-card {
          position: relative;
          overflow: hidden;
          border-radius: var(--radius);
          background: linear-gradient(180deg, rgba(255,255,255,0.04) 0%, #08080c 100%);
          border: 1px solid var(--line);
          box-shadow: inset 0 1px 0 rgba(255,255,255,0.10), 0 24px 50px rgba(0,0,0,0.5);
          display: flex;
          flex-direction: column;
          padding: 24px;
          min-height: 300px;
          transition: border-color 0.25s ease, transform 0.25s ease;
        }
        .hm-bento-card:hover { border-color: #3a3a42; }
        .hm-art {
          position: relative;
          height: 200px;
          margin: -24px -24px 18px;
          overflow: hidden;
        }
        .hm-art img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          object-position: center;
          filter: grayscale(0.55) contrast(1.1);
          opacity: 0.92;
          display: block;
        }
        .hm-keyboard {
          transform: perspective(520px) rotateX(18deg) rotateZ(-12deg);
          display: grid;
          grid-template-columns: repeat(3, 52px);
          gap: 9px;
          padding: 12px;
          border-radius: 16px;
          background: linear-gradient(165deg, rgba(255,255,255,0.06) 0%, rgba(255,255,255,0.01) 100%);
          border: 1px solid rgba(255,255,255,0.12);
          box-shadow: 0 18px 40px rgba(0,0,0,0.65);
          justify-self: center;
          align-self: center;
          max-width: fit-content;
        }
        .hm-key {
          height: 46px;
          border-radius: 10px;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 2px;
          font-size: 0.56rem;
          font-weight: 700;
          letter-spacing: 0.02em;
        }
        .hm-key--active {
          background: linear-gradient(180deg, #ffffff 0%, #d4d4d8 100%);
          border: 1px solid #ffffff;
          box-shadow: 0 6px 20px rgba(255,255,255,0.22);
          color: #09090b;
        }
        .hm-key--inactive {
          background: linear-gradient(180deg, rgba(255,255,255,0.08) 0%, rgba(255,255,255,0.02) 100%);
          border: 1px solid rgba(255,255,255,0.12);
          box-shadow: inset 0 1px 0 rgba(255,255,255,0.12);
          color: #a1a1aa;
        }
        .hm-code-window {
          margin: -6px -6px 16px;
          padding: 16px 18px 18px;
          background: linear-gradient(180deg, rgba(255,255,255,0.06) 0%, #040406 60%);
          border: 1px solid rgba(255,255,255,0.12);
          border-top: none;
          box-shadow: 0 14px 32px rgba(0,0,0,0.5);
          font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
          font-size: 0.73rem;
          line-height: 1.7;
          color: #a1a1aa;
          border-radius: 0 0 14px 14px;
        }

        @media (max-width: 980px) {
          .hm-grid3, .hm-bento { grid-template-columns: 1fr; }
          .hm-bento-tall { grid-row: auto; grid-column: 1; }
          .hm-bento-oauth, .hm-bento-keys, .hm-bento-makers, .hm-bento-code {
            grid-row: auto; grid-column: 1;
          }
          .hm-caps { gap: 18px; }
        }
        @media (max-width: 640px) {
          .hm-wrap { padding: 0 16px; }
          .hm-head h2 { font-size: clamp(1.75rem, 8vw, 2.4rem); }
          .hm-card { min-height: auto; padding: 18px; }
          .hm-bento-card { padding: 18px; min-height: auto; }
        }
        @media (prefers-reduced-motion: reduce) {
          .hm-card, .hm-bento-card, .hm-btn { transition: none; }
          .hm-card:hover, .hm-bento-card:hover { transform: none; }
          .hm-keyboard { transform: none; }
        }
      `}</style>

      {/* ═══════════════════════════════════════════════════════════════════ */}
      {/* 01 — MONOCHROME ECOSYSTEM STRIP                                  */}
      {/* ═══════════════════════════════════════════════════════════════════ */}
      <section style={{ padding: "56px 0 8px" }}>
        <div className="hm-wrap">
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexWrap: "wrap",
              gap: "14px 28px",
            }}
          >
            {ECOSYSTEM_TOOLS.map((tool) => (
              <span
                key={tool.name}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 7,
                  fontSize: "0.86rem",
                  fontWeight: 500,
                  color: "rgba(255, 255, 255, 0.56)",
                }}
              >
                {tool.icon}
                <span>{tool.name}</span>
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════════ */}
      {/* 02 — MEET PALAMA                                                 */}
      {/* ═══════════════════════════════════════════════════════════════════ */}
      <section className="hm-section hm-section--tight">
        <div className="hm-wrap">
          <div className="hm-head">
            <h2>Meet Palama, your desktop AI assistant</h2>
            <p className="hm-sub">
              Built for focused work beyond the chat box, Palama can plan tasks and operate connected
              apps, browser sessions, files, and terminal workflows. Its combination of{" "}
              <strong>AI desktop assistant</strong> features and <strong>AI agent software</strong>
              helps streamline everyday digital work.
            </p>
            <div className="hm-caps">
              {CAPS.map((cap) => (
                <div key={cap.label} className="hm-cap">
                  {cap.icon}
                  <span>{cap.label}</span>
                </div>
              ))}
            </div>
            <div className="hm-actions">
            <Link
              href="/download"
              className="hm-btn hm-btn--accent"
              style={{ textDecoration: "none" }}
            >
              Download Palama
            </Link>
            <Link
              href="/use-cases"
              className="hm-btn hm-btn--ghost"
              style={{ textDecoration: "none" }}
            >
              See use cases
            </Link>
          </div>
          </div>
        </div>
      </section>

      {/* ════════════════════════════════════════════════════════════════════ */}
      {/* 03 — CONNECTED WORKFLOWS                                         */}
      {/* ═══════════════════════════════════════════════════════════════════ */}
      <section className="hm-section">
        <div className="hm-wrap">
          <div className="hm-head" style={{ marginBottom: 6 }}>
            <h2>One workspace for connected workflows</h2>
            <p className="hm-sub">
              Use <strong>AI automation software</strong> and{" "}
              <strong>desktop automation software</strong> to coordinate desktop tasks, while{" "}
              <strong>browser automation software</strong> supports web-based actions. Palama brings
              these capabilities together as <strong>AI workflow automation</strong> for work that
              spans multiple tools.
            </p>
          </div>
          <div className="hm-grid3" role="list">
            {WORKFLOW_STEPS.map((step) => (
              <article key={step.num} className="hm-card" role="listitem">
                <div className="hm-num">{step.num}</div>
                <h3>{step.title}</h3>
                <p>{step.desc}</p>
                <div className="hm-body">{step.body(activeConnector, setActiveConnector)}</div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ════════════════════════════════════════════════════════════════════ */}
      {/* 04 — DELIBERATE EXECUTION (BENTO)                                */}
      {/* ═══════════════════════════════════════════════════════════════════ */}
      <section className="hm-section">
        <div className="hm-wrap">
          <div className="hm-head" style={{ marginBottom: 6 }}>
            <h2>Designed for deliberate execution</h2>
            <p className="hm-sub">
              Palama combines <strong>AI co-worker software</strong> capabilities with an{" "}
              <strong>autonomous AI assistant</strong> approach. It can take action across connected
              tools while keeping the workflow visible for review. Use{" "}
              <strong>AI task automation</strong> to reduce repetitive steps, and an{" "}
              <strong>AI browser agent</strong> to assist with web navigation.
            </p>
            <Link href="/use-cases" className="hm-examples">
              Explore use cases <ArrowUpRight size={16} />
            </Link>
          </div>
          <div className="hm-bento" role="list">
            <article className="hm-bento-card hm-bento-tall" role="listitem" aria-label="Compact Command Core">
              <div className="hm-art">
                <img src="/card_agent_desktop.jpg" alt="" />
              </div>
              <h3>Compact Command Core</h3>
              <p>Toggle effortlessly between floating command bar and full view.</p>
            </article>
            <article className="hm-bento-card hm-bento-oauth" role="listitem" aria-label="OAuth Workspace Bridge">
              <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", gap: 14, flex: 1, padding: "12px 0" }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                  <span
                    style={{
                      width: 44, height: 44, borderRadius: 12,
                      background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.12)",
                      display: "inline-flex", alignItems: "center", justifyContent: "center", color: "#d4d4d8",
                    }}
                  >
                    <Mail size={16} />
                  </span>
                  <div
                    style={{
                      flex: 1, height: 1,
                      background: "linear-gradient(90deg, rgba(255,255,255,0.12), rgba(255,255,255,0.6), rgba(255,255,255,0.12))",
                      position: "relative", display: "flex", alignItems: "center", justifyContent: "center",
                    }}
                  >
                    <span
                      style={{
                        width: 42, height: 42, borderRadius: 12,
                        background: "linear-gradient(180deg, rgba(255,255,255,0.14) 0%, rgba(255,255,255,0.04) 100%)",
                        border: "1px solid rgba(255,255,255,0.28)", boxShadow: "0 0 28px rgba(255,255,255,0.16)",
                        display: "inline-flex", alignItems: "center", justifyContent: "center",
                      }}
                    >
                      <ShieldCheck size={17} color="#ffffff" />
                    </span>
                  </div>
                  <span
                    style={{
                      width: 44, height: 44, borderRadius: 12,
                      background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.12)",
                      display: "inline-flex", alignItems: "center", justifyContent: "center", color: "#d4d4d8",
                    }}
                  >
                    <Layers size={16} />
                  </span>
                </div>
                <div
                  style={{
                    margin: "6px auto 0", padding: "6px 12px", borderRadius: 9999,
                    background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.12)",
                    fontSize: "0.72rem", color: "#d4d4d8",
                  }}
                >
                  OAuth 2.0 · Scoped Per Session
                </div>
              </div>
              <h3>OAuth Workspace Bridge</h3>
              <p>Scoped account linking that triggers only when genuinely needed.</p>
            </article>
            <article className="hm-bento-card hm-bento-keys" role="listitem" aria-label="Desktop-Native Packaging">
              <div className="hm-keyboard">
                {[
                  { k: "Store", ic: <Monitor size={14} />, active: true },
                  { k: "CLI", ic: <Terminal size={14} />, active: false },
                  { k: "Web", ic: <Globe size={14} />, active: false },
                  { k: "Files", ic: <FolderOpen size={14} />, active: false },
                  { k: "Auth", ic: <Lock size={14} />, active: false },
                  { k: "Code", ic: <Code2 size={14} />, active: false },
                ].map((item) => (
                  <div key={item.k} className={`hm-key ${item.active ? "hm-key--active" : "hm-key--inactive"}`}>
                    {item.ic}
                    <span>{item.k}</span>
                  </div>
                ))}
              </div>
              <h3>Desktop-Native Packaging</h3>
              <p>Signed Microsoft Store builds running natively on Windows.</p>
            </article>
            <article className="hm-bento-card hm-bento-makers" role="listitem" aria-label="Built for Makers & Teams">
              <div className="hm-art">
                <img src="/download-hero-bg.webp" alt="" />
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 12, flexWrap: "wrap" }}>
                <div>
                  <h3>Built for Makers &amp; Teams</h3>
                  <p>Explore milestones from Ventures Adventure and our desktop roadmap.</p>
                </div>
                <Link href="/news" style={{ fontSize: "0.8rem", color: "#ffffff", textDecoration: "underline", whiteSpace: "nowrap" }}>
                  Read Newsroom
                </Link>
              </div>
            </article>
            <article className="hm-bento-card hm-bento-code" role="listitem" aria-label="Deterministic Approval Gates">
              <div className="hm-code-window">
                <div style={{ color: "#52525b", marginBottom: 4 }}>// Execute desktop automation with approval gates</div>
                <div><span style={{ color: "#52525b", marginRight: 10 }}>01</span><span style={{ color: "#ffffff", fontWeight: 600 }}>const</span>{" "}<span style={{ color: "#ffffff", fontWeight: 600 }}>await</span> palama.execute(&#123;</div>
                <div><span style={{ color: "#52525b", marginRight: 10 }}>02</span>&nbsp;&nbsp;surfaces: [&quot;browser&quot;, &quot;terminal&quot;, &quot;files&quot;],</div>
                <div><span style={{ color: "#52525b", marginRight: 10 }}>03</span>&nbsp;&nbsp;approvalGate: <span style={{ color: "#ffffff", fontWeight: 600 }}>true</span></div>
                <div><span style={{ color: "#52525b", marginRight: 10 }}>04</span>&#125;);</div>
              </div>
              <h3>Deterministic Approval Gates</h3>
              <p>Sensitive actions pause cleanly for review before running on your PC.</p>
            </article>
          </div>
        </div>
      </section>
      <div className="hm-wrap">
        <section className="hm-company">
          <h2>Built by Palamalab</h2>
          <p>
            Palamalab is a software and automation company. For information about Palama, contact{" "}
            <a href="mailto:office@palamalab.com">office@palamalab.com</a>.
          </p>
        </section>
      </div>
    </div>
  );
}
