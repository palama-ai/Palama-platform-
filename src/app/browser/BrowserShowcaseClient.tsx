"use client";

import { useEffect, useRef } from "react";
import { preload } from "react-dom";
import Link from "next/link";
import {
  ArrowUpRight,
  BookOpen,
  Compass,
  FileSpreadsheet,
  FileText,
  GitBranch,
  Headphones,
  Layers,
  ListChecks,
  Mail,
  MapPin,
  MousePointerClick,
  Newspaper,
  Search,
  ShieldCheck,
  Table2,
  type LucideIcon,
} from "lucide-react";
import {
  MicrosoftStoreBadge,
  PALAMA_BROWSER_STORE_URL,
} from "../components/ui/MicrosoftStoreBadge";

interface FolderScreen {
  index: string;
  label: string;
  src: string;
  alt: string;
}

const FOLDER_SCREENS: FolderScreen[] = [
  {
    index: "01",
    label: "Dark workspace",
    src: "/browser/screenshot-home-dark.png",
    alt: "Palama Browser dark workspace with discovery bar and assistant drawer.",
  },
  {
    index: "02",
    label: "Light mode",
    src: "/browser/screenshot-home-light.png",
    alt: "Palama Browser light theme workspace.",
  },
  {
    index: "03",
    label: "Markdown tables",
    src: "/browser/screenshot-assistant-markdown.png",
    alt: "Palama Browser assistant drawer displaying structured comparison tables.",
  },
  {
    index: "04",
    label: "Account & quota",
    src: "/browser/screenshot-settings-account.png",
    alt: "Palama Browser Settings Account screen showing weekly quota meter.",
  },
];

type TaskTone = "steel" | "sage" | "stone" | "slate";

interface AgentTaskItem {
  title: string;
  desc: string;
  tag: string;
  tone: TaskTone;
  icon: LucideIcon;
  image: string;
}

const TASK_TONE_STYLES: Record<
  TaskTone,
  { bg: string; border: string; accent: string; pillBg: string }
> = {
  steel: {
    bg: "#10141a",
    border: "rgba(148, 178, 208, 0.16)",
    accent: "#9bb7d4",
    pillBg: "rgba(16, 20, 26, 0.78)",
  },
  sage: {
    bg: "#101613",
    border: "rgba(143, 185, 162, 0.16)",
    accent: "#92bba5",
    pillBg: "rgba(16, 22, 19, 0.78)",
  },
  stone: {
    bg: "#161411",
    border: "rgba(198, 177, 150, 0.16)",
    accent: "#cbb69c",
    pillBg: "rgba(22, 20, 17, 0.78)",
  },
  slate: {
    bg: "#131318",
    border: "rgba(174, 178, 196, 0.16)",
    accent: "#b5bacd",
    pillBg: "rgba(19, 19, 24, 0.78)",
  },
};

const AGENT_TASK_ROWS: AgentTaskItem[][] = [
  [
    {
      title: "Compare top AI repos on GitHub",
      desc: "Inspect trending TypeScript repositories and build a clean summary table.",
      tag: "Research",
      tone: "slate",
      icon: GitBranch,
      image: "/browser/tasks/task-github.webp",
    },
    {
      title: "Find wireless headphones under $250",
      desc: "Compare battery life, noise cancellation, and prices across sources.",
      tag: "Shopping",
      tone: "stone",
      icon: Headphones,
      image: "/browser/tasks/task-headphones.webp",
    },
    {
      title: "Synthesize three primary sources",
      desc: "Read technical pages and turn findings into cited takeaways.",
      tag: "Briefing",
      tone: "sage",
      icon: BookOpen,
      image: "/browser/tasks/task-sources.webp",
    },
    {
      title: "Summarize Hacker News today",
      desc: "Open top discussions and group key engineering insights.",
      tag: "News",
      tone: "steel",
      icon: Newspaper,
      image: "/browser/tasks/task-newspaper.webp",
    },
    {
      title: "Compare product alternatives",
      desc: "Organize features, limits, and tiers into a structured Markdown matrix.",
      tag: "Analysis",
      tone: "slate",
      icon: Table2,
      image: "/browser/tasks/task-matrix.webp",
    },
  ],
  [
    {
      title: "Plan three days in Kyoto",
      desc: "Group nearby neighborhoods, opening hours, and map links cleanly.",
      tag: "Travel",
      tone: "stone",
      icon: MapPin,
      image: "/browser/tasks/task-kyoto.webp",
    },
    {
      title: "Search stays with exact filters",
      desc: "Navigate booking search flows, check dates, and compare options.",
      tag: "Booking",
      tone: "steel",
      icon: Compass,
      image: "/browser/tasks/task-hotels.webp",
    },
    {
      title: "Gather verified directory listings",
      desc: "Visit entries sequentially, save phone numbers, and avoid duplicates.",
      tag: "Discovery",
      tone: "sage",
      icon: Search,
      image: "/browser/tasks/task-directories.webp",
    },
    {
      title: "Summarize the active webpage",
      desc: "Extract structured headings, key facts, and source URLs beside your tab.",
      tag: "Reading",
      tone: "slate",
      icon: FileText,
      image: "/browser/tasks/task-summary.webp",
    },
    {
      title: "Inspect buttons, forms & downloads",
      desc: "Find installers, controls, and page actions directly in the open tab.",
      tag: "Navigation",
      tone: "stone",
      icon: MousePointerClick,
      image: "/browser/tasks/task-actions.webp",
    },
  ],
  [
    {
      title: "Export research to Excel (.xlsx)",
      desc: "Collect verified web entries, then delegate cleanly to Palama Co-Worker.",
      tag: "Co-Worker",
      tone: "sage",
      icon: FileSpreadsheet,
      image: "/browser/tasks/task-excel.webp",
    },
    {
      title: "Check Gmail via inline connector",
      desc: "Authenticate OAuth in one card and triage unread messages smoothly.",
      tag: "Workspace",
      tone: "steel",
      icon: Mail,
      image: "/browser/tasks/task-gmail.webp",
    },
    {
      title: "Multi-tab cross-site comparison",
      desc: "Switch across open tabs while keeping verified facts in working memory.",
      tag: "Workflows",
      tone: "slate",
      icon: Layers,
      image: "/browser/tasks/task-tabs.webp",
    },
    {
      title: "Pause at sign-in & checkout gates",
      desc: "Hand control back safely for passwords, CAPTCHAs, and approvals.",
      tag: "Safety",
      tone: "stone",
      icon: ShieldCheck,
      image: "/browser/tasks/task-safety.webp",
    },
    {
      title: "Track multi-phase task checklists",
      desc: "Break long goals into clear phases with live progress and citations.",
      tag: "Planning",
      tone: "sage",
      icon: ListChecks,
      image: "/browser/tasks/task-checklist.webp",
    },
  ],
];

function clamp01(v: number) {
  return Math.max(0, Math.min(1, v));
}

function easeInOutCubic(t: number) {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

const SHEET_WINDOWS = [
  { start: 0, end: 0 },
  { start: 0.08, end: 0.34 },
  { start: 0.41, end: 0.67 },
  { start: 0.74, end: 0.96 },
];

function getSheetPose(idx: number, progress: number) {
  const win = SHEET_WINDOWS[idx];
  let enterT = 1;
  if (idx > 0) {
    if (progress <= win.start) {
      return { visible: false, y: 68, scale: 0.96, opacity: 0, dim: 0 };
    }
    enterT = easeInOutCubic((progress - win.start) / (win.end - win.start));
  }

  let pushedBack = 0;
  for (let next = idx + 1; next < SHEET_WINDOWS.length; next++) {
    const nw = SHEET_WINDOWS[next];
    if (progress > nw.start) {
      pushedBack += easeInOutCubic((progress - nw.start) / (nw.end - nw.start));
    }
  }

  const baseY = (1 - enterT) * 68;
  const backY = -pushedBack * 13;
  const scale = (1 - (1 - enterT) * 0.04) * (1 - pushedBack * 0.036);
  const opacity = idx === 0 ? 1 : enterT;
  const dim = Math.min(0.62, pushedBack * 0.22);

  return {
    visible: opacity > 0.005,
    y: baseY + backY,
    scale,
    opacity,
    dim,
  };
}

export default function BrowserShowcaseClient() {
  preload("/browser/browser-hero-bg.webp", { as: "image", fetchPriority: "high" });
  preload("/browser/screenshot-home-dark.png", { as: "image", fetchPriority: "high" });

  const folderTrackRef = useRef<HTMLDivElement>(null);
  const sheetRefs = useRef<(HTMLDivElement | null)[]>([]);
  const frameRefs = useRef<(HTMLDivElement | null)[]>([]);
  const dimRefs = useRef<(HTMLDivElement | null)[]>([]);
  const targetProgressRef = useRef(0);
  const currentProgressRef = useRef(0);

  useEffect(() => {
    let rafId = 0;
    let running = false;

    const applyProgress = (p: number) => {
      const nextActive = p < 0.21 ? 0 : p < 0.54 ? 1 : p < 0.85 ? 2 : 3;
      for (let i = 0; i < FOLDER_SCREENS.length; i++) {
        const layer = sheetRefs.current[i];
        if (!layer) continue;
        const pose = getSheetPose(i, p);
        layer.style.visibility = pose.visible ? "visible" : "hidden";
        layer.style.opacity = pose.opacity.toFixed(4);
        layer.style.transform = `translate3d(0, ${pose.y.toFixed(2)}px, 0) scale(${pose.scale.toFixed(4)})`;

        const frameEl = frameRefs.current[i];
        if (frameEl) {
          frameEl.classList.toggle("is-front", i === nextActive);
          frameEl.style.pointerEvents = i === nextActive ? "auto" : "none";
        }

        const dimEl = dimRefs.current[i];
        if (dimEl) {
          dimEl.style.opacity = pose.dim > 0.005 ? pose.dim.toFixed(3) : "0";
        }
      }
    };

    const tick = () => {
      const target = targetProgressRef.current;
      const curr = currentProgressRef.current;
      const diff = target - curr;

      if (Math.abs(diff) < 0.0005) {
        currentProgressRef.current = target;
        applyProgress(target);
        running = false;
        rafId = 0;
        return;
      }

      const next = curr + diff * 0.14;
      currentProgressRef.current = next;
      applyProgress(next);
      rafId = window.requestAnimationFrame(tick);
    };

    const measureTarget = (immediate = false) => {
      const el = folderTrackRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const navHeight = 64;
      const stickyHeight = Math.max(320, window.innerHeight - navHeight);
      const maxTravel = Math.max(1, el.offsetHeight - stickyHeight);
      const nextTarget = clamp01((navHeight - rect.top) / maxTravel);
      targetProgressRef.current = nextTarget;

      if (immediate) {
        currentProgressRef.current = nextTarget;
        applyProgress(nextTarget);
        return;
      }

      if (!running) {
        running = true;
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const onScroll = () => measureTarget(false);
    const onResize = () => measureTarget(true);

    measureTarget(true);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  return (
    <div
      style={{
        width: "100%",
        minHeight: "100vh",
        background: "#000000",
        color: "#ededed",
        overflowX: "clip",
        fontFamily:
          "var(--font-geist-sans), 'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
      }}
    >
      <style>{`
        .br-wrap {
          width: 100%;
          max-width: 1120px;
          margin: 0 auto;
          padding: 0 24px;
          position: relative;
          z-index: 2;
        }
        .br-hero-stage {
          position: relative;
          overflow: hidden;
        }
        .br-hero-backdrop {
          position: absolute;
          inset: 0 0 auto 0;
          height: min(740px, 92vh);
          pointer-events: none;
          z-index: 0;
          mask-image: linear-gradient(180deg, rgba(0,0,0,1) 0%, rgba(0,0,0,0.85) 50%, rgba(0,0,0,0) 100%);
          -webkit-mask-image: linear-gradient(180deg, rgba(0,0,0,1) 0%, rgba(0,0,0,0.85) 50%, rgba(0,0,0,0) 100%);
        }
        .br-hero-backdrop img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          object-position: center 45%;
          opacity: 0.72;
          display: block;
        }
        .br-hero-backdrop::after {
          content: "";
          position: absolute;
          inset: 0;
          background:
            radial-gradient(ellipse 72% 62% at 50% 34%, rgba(0,0,0,0.35) 0%, rgba(0,0,0,0.18) 65%, rgba(0,0,0,0.72) 100%),
            linear-gradient(180deg, rgba(0,0,0,0.45) 0%, rgba(0,0,0,0.1) 34%, rgba(0,0,0,0.76) 78%, #000000 100%);
        }
        .br-hero {
          padding-top: calc(var(--nav-height) + 96px);
          padding-bottom: 72px;
          text-align: center;
        }
        .br-h1 {
          font-size: clamp(2.55rem, 5.4vw, 4.4rem);
          font-weight: 600;
          letter-spacing: -0.045em;
          line-height: 1.03;
          max-width: 760px;
          margin: 0 auto 22px;
          background: linear-gradient(180deg, #ffffff 38%, #b4b4be 100%);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
        }
        .br-lead {
          font-size: clamp(1rem, 1.4vw, 1.15rem);
          color: #a1a1aa;
          line-height: 1.62;
          max-width: 540px;
          margin: 0 auto 34px;
          font-weight: 400;
        }
        .br-hero-cta {
          display: inline-flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 12px;
        }
        .br-hero-subnote {
          font-size: 0.78rem;
          color: #71717a;
          letter-spacing: 0.01em;
        }

        /* ─── Large Scroll-Driven Screen Showcase ─── */
        .br-folder-track {
          position: relative;
          width: 100%;
          height: 310vh;
        }
        .br-folder-sticky {
          position: sticky;
          top: var(--nav-height);
          width: 100%;
          height: calc(100vh - var(--nav-height));
          min-height: 460px;
          display: flex;
          flex-direction: column;
          justify-content: center;
          padding: 24px 0;
        }
        .br-screens-wrap {
          width: 100%;
          max-width: 1400px;
          margin: 0 auto;
          padding: 0 40px;
          position: relative;
          z-index: 2;
        }
        .br-folder-stage {
          position: relative;
          width: 100%;
          max-width: 100%;
          margin: 0 auto;
        }
        .br-folder-back {
          position: relative;
          width: 100%;
          aspect-ratio: 16 / 9;
          max-height: calc(100vh - var(--nav-height) - 36px);
          border-radius: 16px;
        }
        .br-sheet-layer {
          position: absolute;
          inset: 0;
          transform-origin: center top;
          will-change: transform, opacity;
        }
        .br-sheet-frame {
          position: relative;
          width: 100%;
          height: 100%;
          overflow: hidden;
          border-radius: 16px;
          border: 1px solid rgba(255,255,255,0.12);
          background: #07080b;
          box-shadow: 0 36px 96px rgba(0,0,0,0.9);
          transition: border-color 0.25s ease;
        }
        .br-sheet-frame.is-front {
          border-color: rgba(255,255,255,0.2);
          box-shadow: 0 42px 110px rgba(0,0,0,0.94);
        }
        .br-sheet-frame img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          object-position: top center;
          display: block;
          background: #07080b;
        }
        .br-sheet-dim {
          position: absolute;
          inset: 0;
          background: #000000;
          pointer-events: none;
        }

        .br-section-label {
          font-size: 0.74rem;
          text-transform: uppercase;
          letter-spacing: 0.14em;
          color: #71717a;
          font-weight: 600;
          margin-bottom: 10px;
        }

        /* ─── Agent Task Marquee (3 alternating rows) ─── */
        .br-tasks-section {
          padding: 84px 0 64px;
          overflow: hidden;
        }
        .br-tasks-head {
          margin-bottom: 34px;
        }
        .br-tasks-title {
          font-size: clamp(1.65rem, 3vw, 2.35rem);
          font-weight: 600;
          letter-spacing: -0.035em;
          margin: 0 0 10px;
          color: #ffffff;
        }
        .br-tasks-sub {
          font-size: 0.96rem;
          color: #a1a1aa;
          line-height: 1.6;
          margin: 0;
          max-width: 560px;
        }
        .br-marquee-stack {
          display: flex;
          flex-direction: column;
          gap: 16px;
          width: 100%;
          mask-image: linear-gradient(90deg, rgba(0,0,0,0) 0%, #000 7%, #000 93%, rgba(0,0,0,0) 100%);
          -webkit-mask-image: linear-gradient(90deg, rgba(0,0,0,0) 0%, #000 7%, #000 93%, rgba(0,0,0,0) 100%);
        }
        .br-marquee-row {
          width: 100%;
          overflow: hidden;
        }
        .br-marquee-track {
          display: flex;
          align-items: stretch;
          gap: 16px;
          padding-right: 16px;
          width: max-content;
          will-change: transform;
        }
        .br-marquee-track--left {
          animation: brMarqueeLeft 92s linear infinite;
        }
        .br-marquee-track--right {
          animation: brMarqueeRight 98s linear infinite;
        }
        .br-marquee-track--left-slow {
          animation: brMarqueeLeft 106s linear infinite;
        }
        .br-marquee-row:hover .br-marquee-track {
          animation-play-state: paused;
        }
        @keyframes brMarqueeLeft {
          0% { transform: translate3d(0, 0, 0); }
          100% { transform: translate3d(-50%, 0, 0); }
        }
        @keyframes brMarqueeRight {
          0% { transform: translate3d(-50%, 0, 0); }
          100% { transform: translate3d(0, 0, 0); }
        }
        @media (prefers-reduced-motion: reduce) {
          .br-marquee-track--left,
          .br-marquee-track--right,
          .br-marquee-track--left-slow {
            animation: none;
          }
        }
        .br-task-card {
          width: clamp(280px, 23vw, 316px);
          flex-shrink: 0;
          overflow: hidden;
          border-radius: 18px;
          display: flex;
          flex-direction: column;
          box-shadow: none;
          transition: transform 0.22s ease;
        }
        .br-task-card:hover {
          transform: translateY(-2px);
          box-shadow: none;
        }
        .br-task-media {
          position: relative;
          width: 100%;
          height: 150px;
          overflow: hidden;
          background: #0b0c10;
        }
        .br-task-media img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          object-position: center;
          display: block;
          transition: transform 0.42s ease;
        }
        .br-task-card:hover .br-task-media img {
          transform: scale(1.03);
        }
        .br-task-scrim {
          position: absolute;
          inset: 0;
          pointer-events: none;
        }
        .br-task-tag {
          position: absolute;
          top: 11px;
          left: 11px;
          z-index: 2;
          display: inline-flex;
          align-items: center;
          gap: 5px;
          padding: 4px 10px;
          border-radius: 9999px;
          font-size: 0.7rem;
          font-weight: 600;
          letter-spacing: 0.02em;
          backdrop-filter: blur(8px);
        }
        .br-task-body {
          padding: 12px 18px 18px;
          flex: 1;
          display: flex;
          flex-direction: column;
          justify-content: flex-start;
        }
        .br-task-title {
          font-size: 0.98rem;
          font-weight: 600;
          letter-spacing: -0.02em;
          line-height: 1.32;
          color: #f4f4f5;
          margin: 0;
        }
        .br-task-desc {
          font-size: 0.84rem;
          line-height: 1.5;
          color: #a1a1aa;
          margin: 0;
        }

        /* ─── Install & Companion ─── */
        .br-install-section {
          padding: 76px 0 112px;
        }
        .br-install-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 28px;
          align-items: stretch;
        }
        .br-install-card {
          position: relative;
          overflow: hidden;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          gap: 28px;
          padding: 232px 32px 32px;
          border-radius: 24px;
          background: #090a0e;
          border: 1px solid rgba(255,255,255,0.1);
          box-shadow: inset 0 1px 0 rgba(255,255,255,0.05);
          transition: border-color 0.25s ease;
        }
        .br-install-card:hover {
          border-color: rgba(255,255,255,0.16);
        }
        .br-install-card--featured {
          border-color: rgba(255,255,255,0.13);
        }
        .br-install-art {
          position: absolute;
          inset: 0 0 auto 0;
          height: 276px;
          pointer-events: none;
          z-index: 0;
          overflow: hidden;
          mask-image: linear-gradient(180deg, rgba(0,0,0,1) 52%, rgba(0,0,0,0) 100%);
          -webkit-mask-image: linear-gradient(180deg, rgba(0,0,0,1) 52%, rgba(0,0,0,0) 100%);
        }
        .br-install-art img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          object-position: center 42%;
          opacity: 0.94;
          display: block;
          transition: transform 0.55s cubic-bezier(0.16, 1, 0.3, 1);
        }
        .br-install-card:hover .br-install-art img {
          transform: scale(1.03);
        }
        .br-install-art::after {
          content: "";
          position: absolute;
          inset: 0;
          background: linear-gradient(180deg, rgba(9,10,14,0.06) 0%, rgba(9,10,14,0.42) 64%, #090a0e 98%);
        }
        .br-install-inner {
          position: relative;
          z-index: 1;
        }
        .br-coworker-link {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          font-size: 0.88rem;
          font-weight: 500;
          color: #a1a1aa;
          text-decoration: none;
          transition: color 0.18s ease;
        }
        .br-coworker-link:hover {
          color: #ffffff;
        }

        @media (max-width: 860px) {
          .br-screens-wrap { padding: 0 24px; }
          .br-install-grid {
            grid-template-columns: 1fr;
            gap: 24px;
          }
        }
        @media (max-width: 640px) {
          .br-wrap { padding: 0 16px; }
          .br-screens-wrap { padding: 0 16px; }
          .br-hero { padding-top: calc(var(--nav-height) + 52px); padding-bottom: 52px; }
          .br-folder-track { height: 240vh; }
          .br-folder-sticky { min-height: 300px; padding: 20px 0; }
          .br-folder-stage { width: 100%; }
          .br-tasks-section { padding: 56px 0 44px; }
          .br-task-card { width: 258px; }
          .br-task-media { height: 136px; }
          .br-install-section { padding: 56px 0 76px; }
          .br-install-card { padding: 184px 20px 24px; }
          .br-install-art { height: 224px; }
        }
      `}</style>

      {/* ═══════════════ 01 HERO ═══════════════ */}
      <div className="br-hero-stage">
        <div className="br-hero-backdrop" aria-hidden="true">
          <img
            src="/browser/browser-hero-bg.webp"
            alt=""
            width={1376}
            height={768}
            loading="eager"
            fetchPriority="high"
            decoding="sync"
          />
        </div>

        <div className="br-wrap">
          <section className="br-hero">
            <h1 className="br-h1">
              A quiet browser, built around one assistant.
            </h1>

            <p className="br-lead">
              Chromium for Windows with an embedded side drawer, structured tables, and direct handoff to Palama Co-Worker.
            </p>

            <div className="br-hero-cta">
              <MicrosoftStoreBadge
                href={PALAMA_BROWSER_STORE_URL}
                ariaLabel="Get Palama Browser from Microsoft"
                size="lg"
              />
              <span className="br-hero-subnote">
                Free on Windows 10 &amp; 11 (x64)
              </span>
            </div>
          </section>
        </div>
      </div>

      {/* ═══════════════ 02 FULL-WIDTH SCREENSHOTS SHOWCASE ═══════════════ */}
      <section ref={folderTrackRef} className="br-folder-track" aria-label="Palama Browser screenshots showcase">
        <div className="br-folder-sticky">
          <div className="br-screens-wrap">
            <div className="br-folder-stage">
              <div className="br-folder-back">
                {FOLDER_SCREENS.map((screen, idx) => {
                  const initPose = getSheetPose(idx, 0);
                  return (
                    <div
                      key={screen.index}
                      ref={(el) => {
                        sheetRefs.current[idx] = el;
                      }}
                      className="br-sheet-layer"
                      style={{
                        zIndex: idx + 1,
                        visibility: initPose.visible ? "visible" : "hidden",
                        opacity: initPose.opacity,
                        transform: `translate3d(0, ${initPose.y}px, 0) scale(${initPose.scale})`,
                        pointerEvents: "none",
                      }}
                    >
                      <div
                        ref={(el) => {
                          frameRefs.current[idx] = el;
                        }}
                        className={`br-sheet-frame ${idx === 0 ? "is-front" : ""}`}
                        style={{
                          pointerEvents: idx === 0 ? "auto" : "none",
                        }}
                      >
                        <img
                          src={screen.src}
                          alt={screen.alt}
                          width={1920}
                          height={1080}
                          loading={idx === 0 ? "eager" : "lazy"}
                          decoding={idx === 0 ? "sync" : "async"}
                        />
                        <div
                          ref={(el) => {
                            dimRefs.current[idx] = el;
                          }}
                          className="br-sheet-dim"
                          style={{ opacity: 0 }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ═══════════════ 03 AGENT TASKS MARQUEE (3 ROWS) ═══════════════ */}
      <section className="br-tasks-section" aria-label="Tasks Palama Browser agent can perform">
        <div className="br-wrap br-tasks-head">
          <div className="br-section-label">Built-in agent</div>
          <h2 className="br-tasks-title">What Palama can handle for you</h2>
          <p className="br-tasks-sub">
            From multi-tab research and price comparisons to verified directory lookups and Co-Worker exports.
          </p>
        </div>

        <div className="br-marquee-stack">
          {AGENT_TASK_ROWS.map((rowItems, rowIdx) => {
            const trackClass =
              rowIdx === 0
                ? "br-marquee-track br-marquee-track--left"
                : rowIdx === 1
                  ? "br-marquee-track br-marquee-track--right"
                  : "br-marquee-track br-marquee-track--left-slow";
            const loopedItems = [...rowItems, ...rowItems, ...rowItems, ...rowItems];
            return (
              <div key={rowIdx} className="br-marquee-row">
                <div className={trackClass}>
                  {loopedItems.map((task, itemIdx) => {
                    const palette = TASK_TONE_STYLES[task.tone];
                    const Icon = task.icon;
                    return (
                      <div
                        key={`${rowIdx}-${task.title}-${itemIdx}`}
                        className="br-task-card"
                        style={{
                          background: palette.bg,
                          border: `1px solid ${palette.border}`,
                        }}
                      >
                        <div className="br-task-media">
                          <img
                            src={task.image}
                            alt={task.title}
                            width={640}
                            height={384}
                            loading="eager"
                            decoding="async"
                          />
                          <div
                            className="br-task-scrim"
                            style={{
                              background: `linear-gradient(180deg, rgba(0,0,0,0) 42%, ${palette.bg} 100%)`,
                            }}
                          />
                          <span
                            className="br-task-tag"
                            style={{
                              color: palette.accent,
                              background: palette.pillBg,
                              border: `1px solid ${palette.border}`,
                            }}
                          >
                            <Icon size={11} strokeWidth={2} />
                            <span>{task.tag}</span>
                          </span>
                        </div>
                        <div className="br-task-body">
                          <h3 className="br-task-title">{task.title}</h3>
                          <p className="br-task-desc" style={{ marginTop: 6 }}>
                            {task.desc}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <div className="br-wrap">
        {/* ═══════════════ 04 MICROSOFT STORE & COMPANION ═══════════════ */}
        <section className="br-install-section" id="get-browser">
          <div className="br-install-grid">
            <div className="br-install-card br-install-card--featured">
              <div className="br-install-art" aria-hidden="true">
                <img
                  src="/browser/browser-install-card.webp"
                  alt=""
                  width={1120}
                  height={630}
                  loading="lazy"
                  decoding="async"
                />
              </div>
              <div className="br-install-inner">
                <div className="br-section-label">Microsoft Store</div>
                <h2 style={{ fontSize: "clamp(1.55rem, 2.8vw, 2.05rem)", fontWeight: 600, letterSpacing: "-0.035em", margin: "0 0 12px", color: "#ffffff" }}>
                  Palama Browser
                </h2>
                <p style={{ fontSize: "0.95rem", color: "#a1a1aa", lineHeight: 1.62, margin: 0, maxWidth: 440 }}>
                  Available now on the Microsoft Store for Windows 10 &amp; 11 (x64). Fast Chromium browsing with an integrated AI side drawer.
                </p>
              </div>

              <div className="br-install-inner" style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 16 }}>
                <MicrosoftStoreBadge
                  href={PALAMA_BROWSER_STORE_URL}
                  ariaLabel="Get Palama Browser from Microsoft"
                  size="lg"
                />
              </div>
            </div>

            <div className="br-install-card">
              <div className="br-install-art" aria-hidden="true">
                <img
                  src="/browser/coworker-workspace-card.webp"
                  alt=""
                  width={1120}
                  height={630}
                  loading="eager"
                  decoding="async"
                />
              </div>
              <div className="br-install-inner">
                <div className="br-section-label">Companion app</div>
                <h3 style={{ fontSize: "clamp(1.55rem, 2.8vw, 2.05rem)", fontWeight: 600, letterSpacing: "-0.035em", margin: "0 0 12px", color: "#ffffff" }}>
                  Palama Co-Worker
                </h3>
                <p style={{ fontSize: "0.95rem", color: "#a1a1aa", lineHeight: 1.62, margin: 0, maxWidth: 440 }}>
                  Available now on the Microsoft Store for local execution, workspace connectors, and shared quota sync.
                </p>
              </div>

              <div className="br-install-inner" style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 18 }}>
                <MicrosoftStoreBadge size="lg" />
                <Link href="/download" className="br-coworker-link">
                  <span>Co-Worker details</span>
                  <ArrowUpRight size={14} />
                </Link>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
