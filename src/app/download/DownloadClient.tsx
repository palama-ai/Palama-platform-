"use client";

import { useState } from "react";
import { preload } from "react-dom";
import Answer from "../components/ui/Answer";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowUpRight,
  Check,
  Command,
  Monitor,
  ShieldCheck,
} from "lucide-react";
import { MicrosoftStoreBadge } from "../components/ui/MicrosoftStoreBadge";

const WINDOWS_URL = process.env.NEXT_PUBLIC_WINDOWS_DOWNLOAD_URL || "";

function WindowsVectorIcon({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M2 3.4L10.8 2.2V11.3H2V3.4ZM12.2 2L22 0.6V11.3H12.2V2ZM2 12.7H10.8V21.8L2 20.6V12.7ZM12.2 12.7H22V23.4L12.2 22V12.7Z" />
    </svg>
  );
}

function AppleVectorIcon({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43Zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45Z" />
    </svg>
  );
}

const WORKFLOW_MODES = [
  {
    id: "execution",
    label: "Direct execution",
    icon: <Monitor size={15} />,
    headline: "Control apps, browsers, and workflows end to end.",
    desc: "Palama works directly across your desktop interface, filling forms, extracting data, organizing files, and finishing multi-step tasks autonomously.",
    points: [
      "Native GUI & browser control on Windows",
      "Handles spreadsheets, docs, terminal & web apps",
      "Real-time visual step tracking from one window",
    ],
  },
  {
    id: "workspace",
    label: "Compact bar",
    icon: <Command size={15} />,
    headline: "From floating command bar to full workstation.",
    desc: "Keep Palama collapsed as a minimal floating bar while you work, or expand the full workspace for deep research, multi-file tasks, and execution logs.",
    points: [
      "Instant keyboard-first toggle between compact and full view",
      "Automatic multi-model routing for planning and speed",
      "Clean obsidian interface designed for sustained focus",
    ],
  },
  {
    id: "control",
    label: "Under your control",
    icon: <ShieldCheck size={15} />,
    headline: "Your permissions, local context, and approval gates.",
    desc: "Sensitive actions pause cleanly for your approval. Local workspaces and preferences stay on your machine under strict desktop boundaries.",
    points: [
      "Microsoft Store verified and packaged installation",
      "Clear permission prompts before high-impact actions",
      "No cloud VM lock-in. Runs natively on your PC",
    ],
  },
] as const;

export default function DownloadPage() {
  preload("/download-hero-bg.webp", { as: "image", fetchPriority: "high" });
  preload("/palama-app-showcase.webp", { as: "image", fetchPriority: "high" });
  const [selectedPlatform, setSelectedPlatform] = useState<"windows" | "macos">("windows");
  const [activeMode, setActiveMode] = useState<string>("execution");
  const currentMode = WORKFLOW_MODES.find((m) => m.id === activeMode) || WORKFLOW_MODES[0];

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#000000",
        color: "#ededed",
        fontFamily: "var(--font-geist-sans), 'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
      }}
    >
      <style>{`
        .cx-top-stage {
          position: relative;
          width: 100%;
          overflow: hidden;
        }
        .cx-hero-backdrop {
          position: absolute;
          inset: 0 0 auto 0;
          height: min(740px, 92vh);
          pointer-events: none;
          z-index: 0;
          overflow: hidden;
          mask-image: linear-gradient(180deg, rgba(0,0,0,1) 0%, rgba(0,0,0,0.85) 50%, rgba(0,0,0,0) 100%);
          -webkit-mask-image: linear-gradient(180deg, rgba(0,0,0,1) 0%, rgba(0,0,0,0.85) 50%, rgba(0,0,0,0) 100%);
        }
        .cx-hero-backdrop img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          object-position: center top;
          opacity: 0.72;
          display: block;
        }
        .cx-hero-backdrop::after {
          content: "";
          position: absolute;
          inset: 0;
          background:
            radial-gradient(ellipse 75% 65% at 50% 34%, rgba(0,0,0,0.42) 0%, rgba(0,0,0,0.18) 65%, rgba(0,0,0,0.65) 100%),
            linear-gradient(180deg, rgba(0,0,0,0.45) 0%, rgba(0,0,0,0.12) 32%, rgba(0,0,0,0.75) 78%, #000000 100%);
        }
        .cx-wrap {
          max-width: 1120px;
          margin: 0 auto;
          padding: 0 24px;
          position: relative;
          z-index: 2;
        }
        .cx-hero {
          padding-top: calc(var(--nav-height) + 84px);
          padding-bottom: 52px;
          text-align: center;
          position: relative;
          z-index: 2;
        }
        .cx-h1 {
          font-size: clamp(2.5rem, 5.4vw, 4.35rem);
          font-weight: 600;
          letter-spacing: -0.045em;
          line-height: 1.03;
          color: #ffffff;
          max-width: 780px;
          margin: 0 auto 20px;
        }
        .cx-lead {
          font-size: clamp(1rem, 1.4vw, 1.15rem);
          color: #a1a1aa;
          line-height: 1.6;
          max-width: 560px;
          margin: 0 auto 32px;
          font-weight: 400;
        }
        .cx-cta-row {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 14px;
          flex-wrap: wrap;
        }
        .cx-os-switch {
          display: inline-flex;
          padding: 4px;
          border-radius: 9999px;
          background: rgba(255,255,255,0.04);
          border: 1px solid rgba(255,255,255,0.1);
          height: 54px;
          align-items: center;
        }
        .cx-os-tab {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          height: 44px;
          padding: 0 18px;
          border-radius: 9999px;
          border: none;
          background: transparent;
          color: #a1a1aa;
          font-size: 0.88rem;
          font-weight: 500;
          cursor: pointer;
          font-family: inherit;
          transition: background 0.18s ease, color 0.18s ease;
        }
        .cx-os-tab.active {
          background: #ffffff;
          color: #09090b;
        }
        .cx-os-tab:hover:not(.active) {
          color: #ffffff;
        }
        .cx-showcase {
          margin: 12px auto 88px;
          border-radius: 22px;
          overflow: hidden;
          border: 1px solid rgba(255,255,255,0.1);
          background: #070709;
          box-shadow: 0 36px 90px rgba(0,0,0,0.75);
          position: relative;
        }
        .cx-showcase img {
          width: 100%;
          height: auto;
          display: block;
        }
        .cx-section-label {
          font-size: 0.74rem;
          text-transform: uppercase;
          letter-spacing: 0.14em;
          color: #71717a;
          font-weight: 600;
          margin-bottom: 14px;
        }
        .cx-modes-wrap {
          border-top: 1px solid rgba(255,255,255,0.08);
          padding: 76px 0;
        }
        .cx-modes-tabs {
          display: flex;
          gap: 8px;
          flex-wrap: wrap;
          margin-bottom: 32px;
        }
        .cx-mode-btn {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 10px 18px;
          border-radius: 9999px;
          border: 1px solid rgba(255,255,255,0.1);
          background: rgba(255,255,255,0.02);
          color: #a1a1aa;
          font-size: 0.88rem;
          font-weight: 500;
          cursor: pointer;
          font-family: inherit;
          transition: all 0.18s ease;
        }
        .cx-mode-btn.active {
          background: #ffffff;
          color: #09090b;
          border-color: #ffffff;
        }
        .cx-mode-btn:hover:not(.active) {
          border-color: rgba(255,255,255,0.24);
          color: #ffffff;
        }
        .cx-mode-panel {
          display: grid;
          grid-template-columns: 1.15fr 1fr;
          gap: 48px;
          align-items: center;
          padding: 8px 0;
        }
        .cx-mode-h2 {
          font-size: clamp(1.5rem, 2.8vw, 2.1rem);
          font-weight: 600;
          letter-spacing: -0.03em;
          line-height: 1.18;
          color: #ffffff;
          margin: 0 0 14px;
        }
        .cx-mode-p {
          font-size: 0.96rem;
          color: #a1a1aa;
          line-height: 1.65;
          margin: 0;
        }
        .cx-mode-points {
          display: flex;
          flex-direction: column;
          gap: 14px;
          padding-left: 28px;
          border-left: 1px solid rgba(255,255,255,0.08);
        }
        .cx-point-row {
          display: flex;
          align-items: flex-start;
          gap: 12px;
          font-size: 0.92rem;
          color: #e4e4e7;
          line-height: 1.45;
        }
        .cx-point-icon {
          width: 22px;
          height: 22px;
          border-radius: 9999px;
          background: rgba(255,255,255,0.07);
          border: 1px solid rgba(255,255,255,0.12);
          display: inline-flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
          margin-top: 1px;
          color: #ffffff;
        }
        .cx-install-section {
          border-top: 1px solid rgba(255,255,255,0.08);
          padding: 76px 0 96px;
        }
        .cx-install-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 32px;
        }
        .cx-platform-card {
          position: relative;
          overflow: hidden;
          background: transparent;
          border: none;
          border-radius: 24px;
          padding: 185px 24px 20px;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          gap: 24px;
          transition: transform 0.25s ease;
        }
        .cx-card-art {
          position: absolute;
          inset: 0 0 auto 0;
          height: 300px;
          pointer-events: none;
          z-index: 0;
          overflow: hidden;
          mask-image: radial-gradient(ellipse 92% 84% at 50% 24%, rgba(0,0,0,1) 24%, rgba(0,0,0,0.68) 60%, rgba(0,0,0,0) 100%);
          -webkit-mask-image: radial-gradient(ellipse 92% 84% at 50% 24%, rgba(0,0,0,1) 24%, rgba(0,0,0,0.68) 60%, rgba(0,0,0,0) 100%);
        }
        .cx-card-art img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          object-position: center top;
          opacity: 0.9;
          display: block;
          transition: transform 0.6s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.3s ease;
        }
        .cx-platform-card:hover .cx-card-art img {
          transform: scale(1.04);
          opacity: 1;
        }
        .cx-card-art::after {
          content: "";
          position: absolute;
          inset: 0;
          background: linear-gradient(180deg, rgba(0,0,0,0.05) 0%, rgba(0,0,0,0.38) 64%, #000000 100%);
        }
        .cx-card-inner {
          position: relative;
          z-index: 1;
        }
        .cx-os-heading {
          display: flex;
          align-items: center;
          gap: 14px;
          margin-bottom: 12px;
        }
        .cx-os-meta {
          font-size: 0.78rem;
          font-weight: 500;
          letter-spacing: 0.04em;
          color: #a1a1aa;
          margin-left: auto;
        }

        @media (max-width: 860px) {
          .cx-mode-panel {
            grid-template-columns: 1fr;
            padding: 4px 0;
            gap: 24px;
          }
          .cx-mode-points {
            padding-left: 0;
            padding-top: 20px;
            border-left: none;
            border-top: 1px solid rgba(255,255,255,0.08);
          }
          .cx-install-grid {
            grid-template-columns: 1fr;
          }
        }
        @media (max-width: 640px) {
          .cx-wrap { padding: 0 16px; }
          .cx-hero { padding-top: calc(var(--nav-height) + 38px); padding-bottom: 34px; }
          .cx-showcase { border-radius: 14px; margin-bottom: 52px; }
          .cx-modes-wrap, .cx-install-section { padding: 48px 0 64px; }
          .cx-platform-card { padding: 155px 8px 16px; }
        }
      `}</style>

      <div className="cx-top-stage">
        <div className="cx-hero-backdrop" aria-hidden="true">
          <img
            src="/download-hero-bg.webp"
            alt=""
            width={1280}
            height={714}
            loading="eager"
            fetchPriority="high"
            decoding="sync"
          />
        </div>

        <div className="cx-wrap">
          {/* 01 HERO */}
          <section className="cx-hero">
          <motion.div
            initial={false}
            animate={{ opacity: 1, y: 0 }}
          >
            <h1 className="cx-h1">
              Download Palama Co-Worker for Windows
            </h1>

            <p className="cx-lead">
              Use an AI desktop assistant to organize files, fill out forms and work across Windows apps from one conversation.
            </p>

            <div className="cx-cta-row">
              {selectedPlatform === "windows" ? (
                <MicrosoftStoreBadge size="lg" />
              ) : (
                <a
                  href="#install-platforms"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 9,
                    height: 54,
                    padding: "0 24px",
                    borderRadius: 10,
                    background: "#ffffff",
                    color: "#09090b",
                    fontSize: "0.94rem",
                    fontWeight: 600,
                    textDecoration: "none",
                  }}
                >
                  <AppleVectorIcon size={18} />
                  <span>macOS coming soon</span>
                </a>
              )}

              <div className="cx-os-switch" role="tablist" aria-label="Select operating system">
                <button
                  type="button"
                  role="tab"
                  aria-selected={selectedPlatform === "windows"}
                  className={`cx-os-tab ${selectedPlatform === "windows" ? "active" : ""}`}
                  onClick={() => setSelectedPlatform("windows")}
                >
                  <WindowsVectorIcon size={14} />
                  <span>Windows</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={selectedPlatform === "macos"}
                  className={`cx-os-tab ${selectedPlatform === "macos" ? "active" : ""}`}
                  onClick={() => {
                    setSelectedPlatform("macos");
                    document.getElementById("install-platforms")?.scrollIntoView({ behavior: "smooth" });
                  }}
                >
                  <AppleVectorIcon size={14} />
                  <span>macOS</span>
                </button>
              </div>
            </div>
          </motion.div>
        </section>

        {/* 02 FULL-WIDTH DESKTOP SHOWCASE */}
        <div className="cx-showcase" style={{ aspectRatio: "16 / 9" }}>
          <img
            src="/palama-app-showcase.webp"
            alt="Palama Co-Worker desktop application interface"
            width={1440}
            height={810}
            loading="eager"
            fetchPriority="high"
            decoding="sync"
          />
        </div>

        {/* 03 — INTERACTIVE WORKFLOW PILLARS */}
        <section className="cx-modes-wrap">
          <div className="cx-section-label">Built for desktop execution</div>

          <div className="cx-modes-tabs" role="tablist">
            {WORKFLOW_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                role="tab"
                aria-selected={activeMode === m.id}
                className={`cx-mode-btn ${activeMode === m.id ? "active" : ""}`}
                onClick={() => setActiveMode(m.id)}
              >
                {m.icon}
                <span>{m.label}</span>
              </button>
            ))}
          </div>

          <div className="cx-mode-panel">
            <div>
              <h2 className="cx-mode-h2">{currentMode.headline}</h2>
              <p className="cx-mode-p">{currentMode.desc}</p>
            </div>
            <div className="cx-mode-points">
              {currentMode.points.map((pt) => (
                <div key={pt} className="cx-point-row">
                  <span className="cx-point-icon">
                    <Check size={12} />
                  </span>
                  <span>{pt}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 04 — INSTALL PLATFORMS (Monochrome vector icons + Store + Specs) */}
        <section className="cx-install-section" id="install-platforms">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: 16, marginBottom: 32 }}>
            <div>
              <div className="cx-section-label">Get the app</div>
              <h2 style={{ fontSize: "clamp(1.75rem, 3.4vw, 2.5rem)", fontWeight: 600, letterSpacing: "-0.035em", margin: 0, color: "#ffffff" }}>
                Choose your platform
              </h2>
            </div>
            <Link
              href="/use-cases"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                color: "#a1a1aa",
                fontSize: "0.88rem",
                textDecoration: "none",
              }}
            >
              <span>Explore use cases</span>
              <ArrowUpRight size={14} />
            </Link>
          </div>

          <div className="cx-install-grid">
            {/* Windows Stage */}
            <div className="cx-platform-card">
              <div className="cx-card-art" aria-hidden="true">
                <img
                  src="/windows-card-bg.webp"
                  alt=""
                  width={880}
                  height={491}
                  loading="eager"
                  decoding="async"
                />
              </div>

              <div className="cx-card-inner">
                <div className="cx-os-heading">
                  <span style={{ color: "#60cdff", display: "inline-flex", filter: "drop-shadow(0 4px 16px rgba(96,205,255,0.35))" }}>
                    <WindowsVectorIcon size={32} />
                  </span>
                  <h3 style={{ fontSize: "1.65rem", fontWeight: 600, letterSpacing: "-0.03em", margin: 0, color: "#ffffff" }}>
                    Windows
                  </h3>
                  <span className="cx-os-meta">Windows 10 &amp; 11</span>
                </div>
                <p style={{ fontSize: "0.95rem", color: "#a1a1aa", lineHeight: 1.55, margin: 0 }}>
                  Native 64-bit desktop app, verified on the Microsoft Store.
                </p>
              </div>

              <div className="cx-card-inner" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 14 }}>
                <MicrosoftStoreBadge size="lg" />
                {WINDOWS_URL && (
                  <a
                    href={WINDOWS_URL}
                    style={{ fontSize: "0.84rem", color: "#a1a1aa", textDecoration: "underline" }}
                  >
                    Direct installer
                  </a>
                )}
              </div>
            </div>

            {/* macOS preview */}
            <div className="cx-platform-card">
              <div className="cx-card-art" aria-hidden="true">
                <img
                  src="/macos-card-bg.webp"
                  alt=""
                  width={880}
                  height={491}
                  loading="eager"
                  decoding="async"
                />
              </div>

              <div className="cx-card-inner">
                <div className="cx-os-heading">
                  <span style={{ color: "#ffffff", display: "inline-flex", filter: "drop-shadow(0 4px 16px rgba(255,255,255,0.22))" }}>
                    <AppleVectorIcon size={33} />
                  </span>
                  <h3 style={{ fontSize: "1.65rem", fontWeight: 600, letterSpacing: "-0.03em", margin: 0, color: "#ffffff" }}>
                    macOS
                  </h3>
                  <span className="cx-os-meta">Coming soon</span>
                </div>
                <p style={{ fontSize: "0.95rem", color: "#a1a1aa", lineHeight: 1.55, margin: 0 }}>
                  Palama Co-Worker for Apple Silicon is in development.
                </p>
              </div>

            </div>
          </div>
          <Answer question="How do I install Palama Co-Worker on Windows?">
            Select the Microsoft Store badge above and choose Install on your Windows 10 or 11 PC. Open Palama Co-Worker from the Start menu and sign in to start with the <Link href="/pricing" className="underline">free Palama Access plan</Link>.
          </Answer>
          <Answer question="Can AI control my computer and automate repetitive tasks?">
            Yes, Palama Co-Worker can use Windows apps and your browser to complete a sequence of steps. Try asking it to find invoices in a test folder and show you a list of proposed filenames before renaming anything.
          </Answer>
        </section>
      </div>
      </div>
    </div>
  );
}
