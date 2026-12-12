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

export default function HomeShowcaseSections() {
  const [activeConnector, setActiveConnector] = useState("gmail");

  return (
    <div
      style={{
        width: "100%",
        background: "#000000",
        color: "#ffffff",
        fontFamily: "var(--font-geist-sans), 'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
      }}
    >
      <style>{`
        .hm-wrap {
          max-width: 1080px;
          margin: 0 auto;
          padding: 0 24px;
        }
        .hm-h2 {
          font-size: clamp(1.85rem, 3.8vw, 2.75rem);
          font-weight: 600;
          letter-spacing: -0.04em;
          line-height: 1.08;
          color: #ffffff;
          margin: 0 0 12px;
        }
        .hm-sub {
          font-size: 0.92rem;
          color: #aaaab3;
          line-height: 1.6;
          max-width: 694px;
          text-wrap: pretty;
          margin: 0 auto;
        }
        .hm-sub strong {color: #dedee4; font-weight: 500}
        .hm-examples, .hm-company a {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          font-size: .88rem;
          font-weight: 500;
          color: #99c2ff;
        }
        .hm-examples {margin-top: 28px}
        .hm-examples:hover, .hm-company a:hover {text-decoration: underline; text-underline-offset: 4px}
        .hm-company {
          border-top: 1px solid #262629;
          padding: 48px 0 58px;
          display: flex;
          gap: 24px;
          justify-content: space-between;
          flex-wrap: wrap;
        }
        .hm-company h2 {font-size: clamp(1.35rem, 3vw, 1.85rem); font-weight: 550; letter-spacing: -.035em}
        .hm-company p {max-width: 530px; line-height: 1.7; font-size: .95rem; color: #aaaab3}
        .hm-intro-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 24px;
          margin-top: 38px;
        }
        .hm-intro-card {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 12px;
          padding: 8px 4px;
          text-align: left;
        }
        .hm-how-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 16px;
          margin-top: 40px;
        }
        .hm-glass-card {
          position: relative;
          overflow: hidden;
          border-radius: 20px;
          background: linear-gradient(180deg, rgba(255,255,255,0.055) 0%, rgba(255,255,255,0.015) 30%, #050507 100%);
          border: 1px solid rgba(255,255,255,0.09);
          box-shadow: inset 0 1px 0 rgba(255,255,255,0.12), 0 24px 50px rgba(0,0,0,0.55);
          transition: border-color 0.25s ease, transform 0.25s ease;
        }
        .hm-glass-card:hover {
          border-color: rgba(255,255,255,0.19);
        }
        .hm-how-card {
          padding: 24px 18px 0;
          min-height: 332px;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          text-align: center;
        }
        .hm-bento-top {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 16px;
          margin-top: 40px;
        }
        .hm-bento-bottom {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 16px;
          margin-top: 16px;
        }
        .hm-bento-card {
          padding: 22px;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          min-height: 282px;
          text-align: left;
        }
        .hm-card-art-bg {
          transition: transform 0.6s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.3s ease;
        }
        .hm-glass-card:hover .hm-card-art-bg {
          transform: scale(1.04);
        }
        @media (max-width: 980px) {
          .hm-intro-grid, .hm-how-grid, .hm-bento-top, .hm-bento-bottom {
            grid-template-columns: 1fr;
          }
        }
        @media (max-width: 640px) {
          .hm-wrap {
            padding: 0 16px;
          }
          .hm-how-grid {
            grid-template-columns: 1fr;
          }
        }
      `}</style>

      {/* ═══════════════════════════════════════════════════════════════ */}
      {/* 01 — MONOCHROME ECOSYSTEM STRIP                                */}
      {/* ═══════════════════════════════════════════════════════════════ */}
      <section style={{ padding: "56px 0 8px" }}>
        <div className="hm-wrap">
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexWrap: "wrap",
              gap: "18px 34px",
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

      {/* ═══════════════════════════════════════════════════════════════ */}
      {/* 02 — WHAT IS PALAMA ? (BORDERLESS)                             */}
      {/* ═══════════════════════════════════════════════════════════════ */}
      <section style={{ padding: "84px 0" }}>
        <div className="hm-wrap" style={{ textAlign: "center" }}>
          <h2 className="hm-h2">Meet Palama, your desktop AI assistant</h2>
          <p className="hm-sub">
            Built for focused work beyond the chat box, Palama can plan tasks and operate connected apps,
            browser sessions, files, and terminal workflows. Its combination of <strong>AI desktop assistant</strong> features
            and <strong>AI agent software</strong> helps streamline everyday digital work.
          </p>

          <div className="hm-intro-grid">
            {[
              { icon: <Monitor size={18} />, label: "Native Desktop & Browser Control" },
              { icon: <Cpu size={18} />, label: "Real-Time, Multi-Model Execution" },
              { icon: <Lock size={18} />, label: "Connected Apps & Local Permissions" },
            ].map((item) => (
              <div key={item.label} className="hm-intro-card">
                <span
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: "#d4d4d8",
                    flexShrink: 0,
                  }}
                >
                  {item.icon}
                </span>
                <span style={{ fontSize: "0.92rem", fontWeight: 500, color: "#f4f4f5", lineHeight: 1.35 }}>
                  {item.label}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════ */}
      {/* 03 — HOW IT WORKS (HIGH-CRAFT 4-CARD SHOWCASE)                 */}
      {/* ═══════════════════════════════════════════════════════════════ */}
      <section style={{ padding: "76px 0" }}>
        <div className="hm-wrap" style={{ textAlign: "center" }}>
          <h2 className="hm-h2">One workspace for connected workflows</h2>
          <p className="hm-sub">
            Use <strong>AI automation software</strong> and <strong>desktop automation software</strong> to coordinate
            desktop tasks, while <strong>browser automation software</strong> supports web-based actions.
            Palama brings these capabilities together as <strong>AI workflow automation</strong> for work that spans multiple tools.
          </p>

          <div className="hm-how-grid" role="list">
            {/* Card 1: Connect Workspace — Interactive Glossy Stack */}
            <div className="hm-glass-card hm-how-card" role="listitem" style={{ paddingBottom: 18 }}>
              <div>
                <h3 style={{ fontSize: "1.06rem", fontWeight: 600, color: "#ffffff", margin: "0 0 8px" }}>
                  Connect Workspace
                </h3>
                <p style={{ fontSize: "0.79rem", color: "#8a8a93", lineHeight: 1.5, margin: 0 }}>
                  Connect services such as Gmail, Google Drive, and Notion, or use a local terminal.
                </p>
              </div>
              <div
                style={{
                  marginTop: 22,
                  display: "flex",
                  flexDirection: "column",
                  gap: 6,
                  textAlign: "left",
                  maskImage: "linear-gradient(180deg, rgba(0,0,0,0.65) 0%, #000 28%, #000 78%, rgba(0,0,0,0.5) 100%)",
                  WebkitMaskImage: "linear-gradient(180deg, rgba(0,0,0,0.65) 0%, #000 28%, #000 78%, rgba(0,0,0,0.5) 100%)",
                }}
              >
                {WORKSPACE_ROWS.map((row) => {
                  const selected = activeConnector === row.id;
                  return (
                    <button
                      key={row.id}
                      type="button"
                      onClick={() => setActiveConnector(row.id)}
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
                        boxShadow: selected ? "0 8px 24px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.28)" : "none",
                        color: selected ? "#ffffff" : "#71717a",
                        transition: "all 0.16s ease",
                      }}
                    >
                      <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                        <span style={{ color: selected ? "#ffffff" : "#71717a", display: "inline-flex" }}>{row.icon}</span>
                        <span>{row.label}</span>
                      </span>
                      {selected && <Check size={12} color="#ffffff" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Card 3: Plan + Execute — Multi-Facet 3D Isometric Sculpture */}
            <div className="hm-glass-card hm-how-card" role="listitem" style={{ paddingBottom: 18 }}>
              <div>
                <h3 style={{ fontSize: "1.06rem", fontWeight: 600, color: "#ffffff", margin: "0 0 8px" }}>
                  Plan + Execute
                </h3>
                <p style={{ fontSize: "0.79rem", color: "#8a8a93", lineHeight: 1.5, margin: 0 }}>
                  Describe a goal once and let Palama plan and carry out the task.
                </p>
              </div>
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 14, marginTop: 10 }}>
                {/* Shaded 3D Isometric Cube Stack SVG with Specular Lighting */}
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
                    {/* Starlight micro particles */}
                    <circle cx="18" cy="24" r="1.2" fill="#fff" opacity="0.55" />
                    <circle cx="102" cy="30" r="1" fill="#fff" opacity="0.45" />
                    <circle cx="24" cy="88" r="1" fill="#fff" opacity="0.35" />
                    <circle cx="96" cy="84" r="1.3" fill="#fff" opacity="0.5" />
                    {/* Top small cube */}
                    <polygon points="60,12 80,23 60,34 40,23" fill="rgba(255,255,255,0.28)" stroke="rgba(255,255,255,0.45)" strokeWidth="0.8" />
                    <polygon points="40,23 60,34 60,55 40,44" fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.22)" strokeWidth="0.8" />
                    <polygon points="80,23 60,34 60,55 80,44" fill="rgba(255,255,255,0.16)" stroke="rgba(255,255,255,0.32)" strokeWidth="0.8" />
                    {/* Lower-left cube */}
                    <polygon points="39,47 59,58 39,69 19,58" fill="rgba(255,255,255,0.2)" stroke="rgba(255,255,255,0.34)" strokeWidth="0.8" />
                    <polygon points="19,58 39,69 39,92 19,81" fill="rgba(255,255,255,0.05)" stroke="rgba(255,255,255,0.16)" strokeWidth="0.8" />
                    <polygon points="59,58 39,69 39,92 59,81" fill="rgba(255,255,255,0.12)" stroke="rgba(255,255,255,0.24)" strokeWidth="0.8" />
                    {/* Lower-right cube */}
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
                  <span>Give any command...!</span>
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
            </div>

            {/* Card 4: Inspect Output — Flush Glossy Terminal Frame */}
            <div className="hm-glass-card hm-how-card" role="listitem" style={{ paddingBottom: 0 }}>
              <div>
                <h3 style={{ fontSize: "1.06rem", fontWeight: 600, color: "#ffffff", margin: "0 0 8px" }}>
                  Inspect Output
                </h3>
                <p style={{ fontSize: "0.79rem", color: "#8a8a93", lineHeight: 1.5, margin: 0 }}>
                  Review browser actions, terminal runs, and file changes as work progresses.
                </p>
              </div>
              <div
                style={{
                  marginTop: 24,
                  marginLeft: -2,
                  marginRight: -2,
                  padding: "14px 14px 24px",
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
            </div>
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════ */}
      {/* 04 — WHAT WE PROVIDE (SCULPTED BENTO SHOWCASE)                 */}
      {/* ═══════════════════════════════════════════════════════════════ */}
      <section style={{ padding: "76px 0 96px" }}>
        <div className="hm-wrap" style={{ textAlign: "center" }}>
          <h2 className="hm-h2">Designed for deliberate execution</h2>
          <p className="hm-sub">
            Palama combines <strong>AI co-worker software</strong> capabilities with an <strong>autonomous AI assistant</strong> approach.
            It can take action across connected tools while keeping the workflow visible for review.
            Use <strong>AI task automation</strong> to reduce repetitive steps, and an <strong>AI browser agent</strong> to assist with web navigation.
          </p>
          <Link href="/use-cases" className="hm-examples">Explore use cases <ArrowUpRight size={16} /></Link>

          {/* Top 3 Bento Cards */}
          <div className="hm-bento-top">
            {/* Bento 1: Tilted Glass Desktop Preview Stage (/card_agent_desktop.jpg monochrome) */}
            <div className="hm-glass-card hm-bento-card" style={{ paddingTop: 0 }}>
              <div
                style={{
                  position: "relative",
                  height: 168,
                  marginLeft: -22,
                  marginRight: -22,
                  overflow: "hidden",
                  maskImage: "linear-gradient(180deg, rgba(0,0,0,0.95) 45%, transparent 100%)",
                  WebkitMaskImage: "linear-gradient(180deg, rgba(0,0,0,0.95) 45%, transparent 100%)",
                }}
              >
                <img
                  src="/card_agent_desktop.jpg"
                  alt=""
                  className="hm-card-art-bg"
                  style={{
                    width: "100%",
                    height: "100%",
                    objectFit: "cover",
                    objectPosition: "center 35%",
                    filter: "grayscale(0.82) contrast(1.12)",
                  }}
                />
              </div>
              <div>
                <h3 style={{ fontSize: "1.04rem", fontWeight: 600, color: "#ffffff", margin: "0 0 6px" }}>
                  Compact Command Core
                </h3>
                <p style={{ fontSize: "0.8rem", color: "#8a8a93", lineHeight: 1.5, margin: 0 }}>
                  Toggle effortlessly between floating command bar and full view.
                </p>
              </div>
            </div>

            {/* Bento 2: Scoped OAuth Signal Bridge (Distinct from Card 2 above) */}
            <div className="hm-glass-card hm-bento-card">
              <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", gap: 14, flex: 1, padding: "12px 0" }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                  <span
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: 12,
                      background: "rgba(255,255,255,0.04)",
                      border: "1px solid rgba(255,255,255,0.12)",
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      color: "#d4d4d8",
                    }}
                  >
                    <Mail size={16} />
                  </span>
                  <div
                    style={{
                      flex: 1,
                      height: 1,
                      background: "linear-gradient(90deg, rgba(255,255,255,0.12), rgba(255,255,255,0.6), rgba(255,255,255,0.12))",
                      position: "relative",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <span
                      style={{
                        width: 42,
                        height: 42,
                        borderRadius: 12,
                        background: "linear-gradient(180deg, rgba(255,255,255,0.14) 0%, rgba(255,255,255,0.04) 100%)",
                        border: "1px solid rgba(255,255,255,0.28)",
                        boxShadow: "0 0 28px rgba(255,255,255,0.16)",
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <ShieldCheck size={17} color="#ffffff" />
                    </span>
                  </div>
                  <span
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: 12,
                      background: "rgba(255,255,255,0.04)",
                      border: "1px solid rgba(255,255,255,0.12)",
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      color: "#d4d4d8",
                    }}
                  >
                    <Layers size={16} />
                  </span>
                </div>

                <div
                  style={{
                    margin: "6px auto 0",
                    padding: "6px 12px",
                    borderRadius: 9999,
                    background: "rgba(255,255,255,0.05)",
                    border: "1px solid rgba(255,255,255,0.12)",
                    fontSize: "0.72rem",
                    color: "#d4d4d8",
                  }}
                >
                  OAuth 2.0 · Scoped Per Session
                </div>
              </div>
              <div>
                <h3 style={{ fontSize: "1.04rem", fontWeight: 600, color: "#ffffff", margin: "0 0 6px" }}>
                  OAuth Workspace Bridge
                </h3>
                <p style={{ fontSize: "0.8rem", color: "#8a8a93", lineHeight: 1.5, margin: 0 }}>
                  Scoped account linking that triggers only when genuinely needed.
                </p>
              </div>
            </div>

            {/* Bento 3: Tactile Angled Keycap Matrix */}
            <div className="hm-glass-card hm-bento-card">
              <div style={{ display: "flex", justifyContent: "center", alignItems: "center", flex: 1, padding: "6px 0" }}>
                <div
                  style={{
                    transform: "perspective(520px) rotateX(18deg) rotateZ(-12deg)",
                    display: "grid",
                    gridTemplateColumns: "repeat(3, 52px)",
                    gap: 9,
                    padding: 12,
                    borderRadius: 16,
                    background: "linear-gradient(165deg, rgba(255,255,255,0.06) 0%, rgba(255,255,255,0.01) 100%)",
                    border: "1px solid rgba(255,255,255,0.12)",
                    boxShadow: "0 18px 40px rgba(0,0,0,0.65)",
                  }}
                >
                  {[
                    { k: "Store", ic: <Monitor size={14} />, active: true },
                    { k: "CLI", ic: <Terminal size={14} />, active: false },
                    { k: "Web", ic: <Globe size={14} />, active: false },
                    { k: "Files", ic: <FolderOpen size={14} />, active: false },
                    { k: "Auth", ic: <Lock size={14} />, active: false },
                    { k: "Code", ic: <Code2 size={14} />, active: false },
                  ].map((item) => (
                    <div
                      key={item.k}
                      style={{
                        height: 46,
                        borderRadius: 10,
                        background: item.active
                          ? "linear-gradient(180deg, #ffffff 0%, #d4d4d8 100%)"
                          : "linear-gradient(180deg, rgba(255,255,255,0.08) 0%, rgba(255,255,255,0.02) 100%)",
                        border: item.active
                          ? "1px solid #ffffff"
                          : "1px solid rgba(255,255,255,0.12)",
                        boxShadow: item.active
                          ? "0 6px 20px rgba(255,255,255,0.22)"
                          : "inset 0 1px 0 rgba(255,255,255,0.12)",
                        color: item.active ? "#09090b" : "#a1a1aa",
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: 2,
                      }}
                    >
                      {item.ic}
                      <span style={{ fontSize: "0.56rem", fontWeight: 700, letterSpacing: "0.02em" }}>{item.k}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <h3 style={{ fontSize: "1.04rem", fontWeight: 600, color: "#ffffff", margin: "0 0 6px" }}>
                  Desktop-Native Packaging
                </h3>
                <p style={{ fontSize: "0.8rem", color: "#8a8a93", lineHeight: 1.5, margin: 0 }}>
                  Signed Microsoft Store builds running natively on Windows.
                </p>
              </div>
            </div>
          </div>

          {/* Bottom 2 Wide Showcase Cards */}
          <div className="hm-bento-bottom">
            {/* Bottom-Left Wide: Sculpted Dark Metal Horizon Artwork (/download-hero-bg.webp) */}
            <div className="hm-glass-card hm-bento-card" style={{ minHeight: 265, paddingTop: 0 }}>
              <div
                style={{
                  position: "relative",
                  height: 158,
                  marginLeft: -22,
                  marginRight: -22,
                  overflow: "hidden",
                  maskImage: "linear-gradient(180deg, rgba(0,0,0,0.96) 40%, transparent 100%)",
                  WebkitMaskImage: "linear-gradient(180deg, rgba(0,0,0,0.96) 40%, transparent 100%)",
                }}
              >
                <img
                  src="/download-hero-bg.webp"
                  alt=""
                  className="hm-card-art-bg"
                  style={{
                    width: "100%",
                    height: "100%",
                    objectFit: "cover",
                    objectPosition: "center 30%",
                    opacity: 0.9,
                  }}
                />
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 12, flexWrap: "wrap" }}>
                <div>
                  <h3 style={{ fontSize: "1.08rem", fontWeight: 600, color: "#ffffff", margin: "0 0 6px" }}>
                    Built for Makers &amp; Teams
                  </h3>
                  <p style={{ fontSize: "0.8rem", color: "#8a8a93", lineHeight: 1.5, margin: 0 }}>
                    Explore milestones from Ventures Adventure and our desktop roadmap.
                  </p>
                </div>
                <Link
                  href="/news"
                  style={{
                    fontSize: "0.8rem",
                    color: "#ffffff",
                    textDecoration: "underline",
                    whiteSpace: "nowrap",
                  }}
                >
                  Read Newsroom
                </Link>
              </div>
            </div>

            {/* Bottom-Right Wide: Glossy Live Code Execution Window */}
            <div className="hm-glass-card hm-bento-card" style={{ minHeight: 265, paddingTop: 0 }}>
              <div
                style={{
                  marginLeft: -6,
                  marginRight: -6,
                  marginBottom: 16,
                  padding: "16px 18px 18px",
                  borderRadius: "0 0 14px 14px",
                  background: "linear-gradient(180deg, rgba(255,255,255,0.06) 0%, #040406 60%)",
                  border: "1px solid rgba(255,255,255,0.12)",
                  borderTop: "none",
                  boxShadow: "0 14px 32px rgba(0,0,0,0.5)",
                  fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                  fontSize: "0.73rem",
                  lineHeight: 1.7,
                  color: "#a1a1aa",
                }}
              >
                <div style={{ color: "#52525b", marginBottom: 4 }}>&#47;&#47; Execute desktop automation with approval gates</div>
                <div>
                  <span style={{ color: "#52525b", marginRight: 10 }}>01</span>
                  <span style={{ color: "#ffffff", fontWeight: 600 }}>const</span> task ={" "}
                  <span style={{ color: "#ffffff", fontWeight: 600 }}>await</span> palama.execute(&#123;
                </div>
                <div>
                  <span style={{ color: "#52525b", marginRight: 10 }}>02</span>
                  &nbsp;&nbsp;surfaces: [&quot;browser&quot;, &quot;terminal&quot;, &quot;files&quot;],
                </div>
                <div>
                  <span style={{ color: "#52525b", marginRight: 10 }}>03</span>
                  &nbsp;&nbsp;approvalGate: <span style={{ color: "#ffffff", fontWeight: 600 }}>true</span>
                </div>
                <div>
                  <span style={{ color: "#52525b", marginRight: 10 }}>04</span>
                  &#125;);
                </div>
              </div>
              <div>
                <h3 style={{ fontSize: "1.08rem", fontWeight: 600, color: "#ffffff", margin: "0 0 6px" }}>
                  Deterministic Approval Gates
                </h3>
                <p style={{ fontSize: "0.8rem", color: "#8a8a93", lineHeight: 1.5, margin: 0 }}>
                  Sensitive actions pause cleanly for review before running on your PC.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>
      <div className="hm-wrap">
        <section className="hm-company">
          <h2>Built by Palamalab in Rabat</h2>
          <p>
            Palamalab is a software and automation company based at 5 Rue Tajmouati, Rabat, Morocco.
            For information about Palama, contact <a href="mailto:office@palamalab.com">office@palamalab.com</a>.
          </p>
        </section>
      </div>
    </div>
  );
}
