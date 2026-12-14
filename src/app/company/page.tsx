import Link from "next/link";
import { ArrowRight, ArrowUpRight, Layers, Lock, Monitor, Mic, Sparkles } from "lucide-react";
import { sitePageMetadata } from "@/lib/site-metadata";

export const metadata = sitePageMetadata({
  title: "Company Overview — PalamaLab & Palama",
  description:
    "PalamaLab builds action-first AI desktop and browser software under Palama, including Palama Co-Worker and Palama Browser.",
  path: "/company",
});

const ARCHITECTURE_PILLARS = [
  {
    icon: Sparkles,
    title: "Execution Beyond Chat",
    desc: "Rather than leaving answers trapped inside a text thread, Palama operates across live interfaces, terminals, files, and browser tabs.",
  },
  {
    icon: Lock,
    title: "Permission Boundaries",
    desc: "Sensitive commands and account integrations run within explicit user scopes and pause for approval when human review matters.",
  },
  {
    icon: Layers,
    title: "Unified Palama Account",
    desc: "One account synchronizes weekly usage limits, OAuth workspace connectors, and multi-model routing across Co-Worker and Browser.",
  },
  {
    icon: Mic,
    title: "Voice-First Advisory",
    desc: "Visitors and teams can speak directly with an AI voice advisor on our contact page or hand off directly to our team.",
  },
] as const;

export default function CompanyPage() {
  return (
    <div className="co-root">
      <style>{`
        .co-root {
          min-height: 100vh;
          background: #000000;
          color: #ffffff;
          position: relative;
          overflow-x: hidden;
          font-family: var(--font-geist-sans), 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
        }
        .co-backdrop {
          position: absolute;
          inset: 0 0 auto 0;
          height: 540px;
          pointer-events: none;
          z-index: 0;
          overflow: hidden;
          mask-image: linear-gradient(180deg, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.5) 55%, rgba(0,0,0,0) 100%);
          -webkit-mask-image: linear-gradient(180deg, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.5) 55%, rgba(0,0,0,0) 100%);
        }
        .co-backdrop img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          object-position: center top;
          opacity: 0.45;
          display: block;
        }
        .co-wrap {
          max-width: 1100px;
          margin: 0 auto;
          padding: 0 24px;
          position: relative;
          z-index: 2;
        }
        .co-hero {
          padding-top: calc(var(--nav-height) + 78px);
          padding-bottom: 64px;
          max-width: 820px;
        }
        .co-kicker {
          font-size: 0.72rem;
          letter-spacing: 0.16em;
          text-transform: uppercase;
          color: #71717a;
          font-weight: 600;
          margin-bottom: 14px;
        }
        .co-h1 {
          font-size: clamp(2.35rem, 5.2vw, 4.1rem);
          font-weight: 600;
          letter-spacing: -0.045em;
          line-height: 1.05;
          color: #ffffff;
          margin: 0 0 18px;
        }
        .co-lead {
          font-size: clamp(1rem, 1.45vw, 1.16rem);
          color: #a1a1aa;
          line-height: 1.65;
          max-width: 620px;
          margin: 0 0 28px;
        }
        .co-actions {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 12px;
        }
        .co-btn-solid {
          height: 44px;
          padding: 0 22px;
          border-radius: 9999px;
          background: #ffffff;
          color: #09090b;
          font-size: 0.88rem;
          font-weight: 600;
          display: inline-flex;
          align-items: center;
          gap: 8px;
          text-decoration: none;
        }
        .co-btn-ghost {
          height: 44px;
          padding: 0 20px;
          border-radius: 9999px;
          background: rgba(255,255,255,0.04);
          border: 1px solid rgba(255,255,255,0.14);
          color: #ffffff;
          font-size: 0.88rem;
          font-weight: 500;
          display: inline-flex;
          align-items: center;
          gap: 8px;
          text-decoration: none;
        }
        .co-section {
          border-top: 1px solid rgba(255,255,255,0.08);
          padding: 72px 0;
        }
        .co-section-head {
          display: flex;
          justify-content: space-between;
          align-items: flex-end;
          flex-wrap: wrap;
          gap: 16px;
          margin-bottom: 32px;
        }
        .co-h2 {
          font-size: clamp(1.65rem, 3.2vw, 2.35rem);
          font-weight: 600;
          letter-spacing: -0.035em;
          line-height: 1.12;
          color: #ffffff;
          margin: 0;
        }
        .co-products-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 20px;
        }
        .co-product-card {
          position: relative;
          overflow: hidden;
          border-radius: 22px;
          background: linear-gradient(180deg, rgba(255,255,255,0.05) 0%, rgba(255,255,255,0.01) 35%, #060608 100%);
          border: 1px solid rgba(255,255,255,0.1);
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          text-decoration: none;
          color: inherit;
          transition: border-color 0.2s ease, transform 0.2s ease;
        }
        .co-product-card:hover {
          border-color: rgba(255,255,255,0.24);
          transform: translateY(-2px);
        }
        .co-product-media {
          height: 210px;
          overflow: hidden;
          position: relative;
          mask-image: linear-gradient(180deg, rgba(0,0,0,0.95) 45%, transparent 100%);
          -webkit-mask-image: linear-gradient(180deg, rgba(0,0,0,0.95) 45%, transparent 100%);
        }
        .co-product-media img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          object-position: center top;
          display: block;
        }
        .co-product-body {
          padding: 0 24px 24px;
        }
        .co-pillars-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 18px;
        }
        .co-pillar-card {
          border-radius: 18px;
          background: rgba(255,255,255,0.03);
          border: 1px solid rgba(255,255,255,0.08);
          padding: 24px;
        }
        .co-pillar-icon {
          width: 34px;
          height: 34px;
          border-radius: 10px;
          background: rgba(255,255,255,0.07);
          border: 1px solid rgba(255,255,255,0.12);
          display: inline-flex;
          align-items: center;
          justify-content: center;
          color: #ffffff;
          margin-bottom: 14px;
        }
        .co-milestone-box {
          border-radius: 22px;
          background: #070709;
          border: 1px solid rgba(255,255,255,0.1);
          padding: 32px;
          display: grid;
          grid-template-columns: 1.25fr 0.75fr;
          gap: 32px;
          align-items: center;
        }
        .co-milestone-photo {
          border-radius: 14px;
          overflow: hidden;
          border: 1px solid rgba(255,255,255,0.1);
          aspect-ratio: 16 / 10;
        }
        .co-milestone-photo img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          display: block;
        }
        @media (max-width: 860px) {
          .co-products-grid,
          .co-pillars-grid,
          .co-milestone-box {
            grid-template-columns: 1fr;
          }
        }
        @media (max-width: 640px) {
          .co-wrap { padding: 0 16px; }
          .co-hero { padding-top: calc(var(--nav-height) + 46px); padding-bottom: 44px; }
          .co-section { padding: 48px 0; }
          .co-milestone-box { padding: 22px; }
        }
      `}</style>

      <div className="co-backdrop" aria-hidden="true">
        <img src="/download-hero-bg.webp" alt="" width={1280} height={714} />
      </div>

      <div className="co-wrap">
        {/* Hero */}
        <section className="co-hero">
          <div className="co-kicker">PalamaLab · Company Overview</div>
          <h1 className="co-h1">Applied AI built for direct execution.</h1>
          <p className="co-lead">
            PalamaLab researches and ships desktop and browser software under Palama — moving AI from passive conversation into real workspace action under user control.
          </p>
          <div className="co-actions">
            <Link href="/company/about" className="co-btn-solid">
              <span>About Palama</span>
              <ArrowRight size={15} />
            </Link>
            <Link href="/contact" className="co-btn-ghost">
              <span>Talk with Advisor</span>
              <ArrowUpRight size={15} />
            </Link>
          </div>
        </section>

        {/* Two Core Products */}
        <section className="co-section">
          <div className="co-section-head">
            <div>
              <div className="co-kicker">Product Surfaces</div>
              <h2 className="co-h2">Two focused surfaces, one PalamaLab stack.</h2>
            </div>
            <Link
              href="/products"
              style={{ display: "inline-flex", alignItems: "center", gap: 6, color: "#a1a1aa", fontSize: "0.88rem", textDecoration: "none" }}
            >
              <span>All products</span>
              <ArrowUpRight size={14} />
            </Link>
          </div>

          <div className="co-products-grid">
            <Link href="/download" className="co-product-card">
              <div className="co-product-media">
                <img src="/browser/coworker-workspace-card.webp" alt="Palama Co-Worker desktop workspace" />
              </div>
              <div className="co-product-body">
                <div className="co-kicker" style={{ marginBottom: 6 }}>Microsoft Store · Windows</div>
                <h3 style={{ fontSize: "1.4rem", fontWeight: 600, letterSpacing: "-0.03em", margin: "0 0 8px", color: "#ffffff" }}>
                  Palama Co-Worker
                </h3>
                <p style={{ fontSize: "0.9rem", color: "#a1a1aa", lineHeight: 1.55, margin: "0 0 14px" }}>
                  A quiet desktop workstation that executes multi-step tasks across your files, terminal, browser, and Windows applications from a compact bar or full workspace.
                </p>
                <span style={{ fontSize: "0.84rem", fontWeight: 500, color: "#ffffff", display: "inline-flex", alignItems: "center", gap: 6 }}>
                  <Monitor size={14} />
                  <span>Explore Co-Worker</span>
                  <ArrowRight size={13} />
                </span>
              </div>
            </Link>

            <Link href="/browser" className="co-product-card">
              <div className="co-product-media">
                <img src="/browser/browser-install-card.webp" alt="Palama Browser on Windows" />
              </div>
              <div className="co-product-body">
                <div className="co-kicker" style={{ marginBottom: 6 }}>Windows Preview · Chromium</div>
                <h3 style={{ fontSize: "1.4rem", fontWeight: 600, letterSpacing: "-0.03em", margin: "0 0 8px", color: "#ffffff" }}>
                  Palama Browser
                </h3>
                <p style={{ fontSize: "0.9rem", color: "#a1a1aa", lineHeight: 1.55, margin: "0 0 14px" }}>
                  Native Chromium browsing paired with an embedded AI assistant side drawer, structured comparison tables, Telegram phone channels, and shared Palama account sync.
                </p>
                <span style={{ fontSize: "0.84rem", fontWeight: 500, color: "#ffffff", display: "inline-flex", alignItems: "center", gap: 6 }}>
                  <span>Explore Palama Browser</span>
                  <ArrowRight size={13} />
                </span>
              </div>
            </Link>
          </div>
        </section>

        {/* Architecture Principles */}
        <section className="co-section">
          <div className="co-section-head">
            <div>
              <div className="co-kicker">How PalamaLab Builds</div>
              <h2 className="co-h2">Designed for real work and clear boundaries.</h2>
            </div>
          </div>

          <div className="co-pillars-grid">
            {ARCHITECTURE_PILLARS.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="co-pillar-card">
                  <span className="co-pillar-icon">
                    <Icon size={16} />
                  </span>
                  <h3 style={{ fontSize: "1.08rem", fontWeight: 600, margin: "0 0 8px", color: "#ffffff" }}>
                    {item.title}
                  </h3>
                  <p style={{ fontSize: "0.88rem", color: "#a1a1aa", lineHeight: 1.6, margin: 0 }}>
                    {item.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Origin Milestone */}
        <section className="co-section" style={{ paddingBottom: 96 }}>
          <div className="co-milestone-box">
            <div>
              <div className="co-kicker">Origins &amp; Recognition</div>
              <h2 style={{ fontSize: "clamp(1.45rem, 2.6vw, 1.95rem)", fontWeight: 600, letterSpacing: "-0.03em", margin: "0 0 12px", color: "#ffffff" }}>
                From Palama Persona at Ventures Adventure 2026 to PalamaLab.
              </h2>
              <p style={{ fontSize: "0.92rem", color: "#a1a1aa", lineHeight: 1.65, margin: "0 0 20px" }}>
                Originally introduced under the name Palama Persona in collaboration with NeuradeepAI, the project earned equity investment proposal recognition at Al Akhawayn University&apos;s 9th Ventures Adventure competition in Ifrane before maturing into PalamaLab&apos;s desktop and browser ecosystem.
              </p>
              <Link href="/news" className="co-btn-ghost">
                <span>Read milestones in Newsroom</span>
                <ArrowRight size={14} />
              </Link>
            </div>
            <div className="co-milestone-photo">
              <img
                src="/news/aui-ventures-2026.jpg"
                alt="Palama at Ventures Adventure 2026, Al Akhawayn University"
              />
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
