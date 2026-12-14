import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { sitePageMetadata } from "@/lib/site-metadata";

export const metadata = sitePageMetadata({
  title: "About Palama — The Story Behind PalamaLab",
  description:
    "How PalamaLab evolved from Palama Persona at Ventures Adventure 2026 into Palama Co-Worker and Palama Browser.",
  path: "/company/about",
});

const MILESTONE_FACTS = [
  { label: "Lab & Studio", value: "PalamaLab" },
  { label: "Origin Milestone", value: "Ventures Adventure 2026 · AUI Ifrane" },
  { label: "Initiators", value: "Ayoub Alioui, Nouhaila Lakhchaf, Rolando Soto" },
  { label: "Mentorship", value: "Mahmoud Tatari & Touria Benlafqih" },
] as const;

const COMMITMENTS = [
  {
    title: "Explicit Permission Boundaries",
    desc: "Palama products operate only inside the files, apps, and service integrations you authorize — without hidden background scope escalation.",
  },
  {
    title: "Approval Gates Before Impact",
    desc: "Sensitive actions pause cleanly so you can inspect and approve changes before they affect files, accounts, or outbound messages.",
  },
  {
    title: "Local-First Windows Execution",
    desc: "Palama Co-Worker runs natively on Windows 10 and 11 via the Microsoft Store, paired with compact command access when focus matters.",
  },
  {
    title: "Unified Cross-App Identity",
    desc: "A single Palama account bridges Palama Co-Worker, Palama Browser, and Telegram remote channels under shared weekly quota governance.",
  },
  {
    title: "Human & Voice Advisory Access",
    desc: "Visitors can speak live with our voice advisor at /contact or leave direct contact details whenever human follow-up is needed.",
  },
] as const;

export default function AboutPalamaPage() {
  return (
    <div className="ab-root">
      <style>{`
        .ab-root {
          min-height: 100vh;
          background: #000000;
          color: #ffffff;
          position: relative;
          overflow-x: hidden;
          font-family: var(--font-geist-sans), 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
        }
        .ab-glow {
          position: absolute;
          inset: 0 0 auto 0;
          height: 440px;
          background: radial-gradient(ellipse 70% 60% at 50% 0%, rgba(255,255,255,0.065) 0%, rgba(0,0,0,0) 75%);
          pointer-events: none;
          z-index: 0;
        }
        .ab-wrap {
          max-width: 1060px;
          margin: 0 auto;
          padding: 0 24px;
          position: relative;
          z-index: 2;
        }
        .ab-hero {
          padding-top: calc(var(--nav-height) + 78px);
          padding-bottom: 56px;
          max-width: 820px;
        }
        .ab-kicker {
          font-size: 0.72rem;
          letter-spacing: 0.16em;
          text-transform: uppercase;
          color: #71717a;
          font-weight: 600;
          margin-bottom: 14px;
        }
        .ab-h1 {
          font-size: clamp(2.35rem, 5vw, 3.9rem);
          font-weight: 600;
          letter-spacing: -0.045em;
          line-height: 1.06;
          color: #ffffff;
          margin: 0 0 18px;
        }
        .ab-lead {
          font-size: clamp(1rem, 1.45vw, 1.15rem);
          color: #a1a1aa;
          line-height: 1.65;
          max-width: 630px;
          margin: 0;
        }
        .ab-story-grid {
          display: grid;
          grid-template-columns: 1.05fr 0.95fr;
          gap: 36px;
          align-items: center;
          padding: 56px 0;
          border-top: 1px solid rgba(255,255,255,0.08);
        }
        .ab-story-photo {
          border-radius: 18px;
          overflow: hidden;
          border: 1px solid rgba(255,255,255,0.1);
          background: #0a0a0c;
          aspect-ratio: 16 / 9;
        }
        .ab-story-photo img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          object-position: center center;
          display: block;
        }
        .ab-h2 {
          font-size: clamp(1.55rem, 3vw, 2.15rem);
          font-weight: 600;
          letter-spacing: -0.03em;
          line-height: 1.15;
          color: #ffffff;
          margin: 0 0 14px;
        }
        .ab-p {
          font-size: 0.96rem;
          color: #a1a1aa;
          line-height: 1.7;
          margin: 0 0 16px;
        }
        .ab-facts-grid {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 14px;
          padding: 36px 0;
          border-top: 1px solid rgba(255,255,255,0.08);
        }
        .ab-fact-card {
          padding: 18px;
          border-radius: 16px;
          background: rgba(255,255,255,0.03);
          border: 1px solid rgba(255,255,255,0.08);
        }
        .ab-split {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 28px;
          padding: 64px 0;
          border-top: 1px solid rgba(255,255,255,0.08);
        }
        .ab-panel {
          padding: 28px;
          border-radius: 20px;
          background: linear-gradient(180deg, rgba(255,255,255,0.045) 0%, #060608 100%);
          border: 1px solid rgba(255,255,255,0.09);
        }
        .ab-commit-section {
          padding: 64px 0 72px;
          border-top: 1px solid rgba(255,255,255,0.08);
        }
        .ab-commit-row {
          display: grid;
          grid-template-columns: 0.85fr 1.15fr;
          gap: 24px;
          padding: 20px 0;
          border-bottom: 1px solid rgba(255,255,255,0.08);
          align-items: baseline;
        }
        .ab-commit-row:last-child {
          border-bottom: none;
        }
        .ab-footer-cta {
          margin: 12px 0 92px;
          padding: 32px;
          border-radius: 22px;
          background: rgba(255,255,255,0.03);
          border: 1px solid rgba(255,255,255,0.1);
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 20px;
        }
        .ab-btn-solid {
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
        .ab-btn-ghost {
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
        @media (max-width: 900px) {
          .ab-story-grid,
          .ab-split,
          .ab-commit-row {
            grid-template-columns: 1fr;
          }
          .ab-facts-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }
        @media (max-width: 640px) {
          .ab-wrap { padding: 0 16px; }
          .ab-hero { padding-top: calc(var(--nav-height) + 46px); padding-bottom: 36px; }
          .ab-facts-grid { grid-template-columns: 1fr; }
          .ab-panel, .ab-footer-cta { padding: 20px; }
        }
      `}</style>

      <div className="ab-glow" aria-hidden="true" />

      <div className="ab-wrap">
        {/* Hero */}
        <section className="ab-hero">
          <div className="ab-kicker">About Palama</div>
          <h1 className="ab-h1">Turning AI from chat into finished work.</h1>
          <p className="ab-lead">
            PalamaLab is an applied AI lab building calm, execution-first software under Palama — operating browsers, local workspaces, terminals, and remote channels on your behalf.
          </p>
        </section>

        {/* Story Split */}
        <section className="ab-story-grid">
          <div>
            <div className="ab-kicker">Our Story</div>
            <h2 className="ab-h2">Born from a simple question: what if your computer worked beside you?</h2>
            <p className="ab-p">
              Palama began as <strong>Palama Persona</strong> in collaboration with NeuradeepAI — an effort to move software beyond text boxes toward Large Action Model planning, real-time visual interface understanding, and native desktop control.
            </p>
            <p className="ab-p">
              In April 2026, the project presented at Al Akhawayn University&apos;s 9th <strong>Ventures Adventure</strong> competition in Ifrane, earning recognition among 40 student-led startups with an equity investment proposal. By May 2026, that foundation matured into <strong>PalamaLab</strong> and our flagship products: <strong>Palama Co-Worker</strong> and <strong>Palama Browser</strong>.
            </p>
            <Link
              href="/news/from-palama-persona-to-palama-co-worker"
              style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: "0.86rem", color: "#ffffff", textDecoration: "none", fontWeight: 500 }}
            >
              <span>Read the evolution story</span>
              <ArrowUpRight size={14} />
            </Link>
          </div>

          <div className="ab-story-photo">
            <img
              src="/palama-app-showcase.webp"
              alt="Palama Co-Worker desktop application evolved from Palama Persona"
            />
          </div>
        </section>

        {/* Verified Milestones Grid */}
        <section className="ab-facts-grid" aria-label="Verified PalamaLab milestones">
          {MILESTONE_FACTS.map((fact) => (
            <div key={fact.label} className="ab-fact-card">
              <div className="ab-kicker" style={{ marginBottom: 8 }}>{fact.label}</div>
              <div style={{ fontSize: "0.94rem", fontWeight: 500, color: "#f4f4f5", lineHeight: 1.4 }}>
                {fact.value}
              </div>
            </div>
          ))}
        </section>

        {/* PalamaLab vs Palama Mission */}
        <section className="ab-split">
          <div className="ab-panel">
            <div className="ab-kicker">PalamaLab</div>
            <h2 className="ab-h2" style={{ fontSize: "1.55rem" }}>Where the systems are engineered.</h2>
            <p className="ab-p" style={{ marginBottom: 0 }}>
              Inside PalamaLab, we research reliable multi-step computer use, cross-model orchestration, structured web synthesis, and human-supervised automation loops built to handle real everyday workflows.
            </p>
          </div>

          <div className="ab-panel">
            <div className="ab-kicker">Palama</div>
            <h2 className="ab-h2" style={{ fontSize: "1.55rem" }}>Where the work gets shipped.</h2>
            <p className="ab-p" style={{ marginBottom: 0 }}>
              Across Palama Co-Worker and Palama Browser, those capabilities reach individuals, developers, and teams directly on Windows — with macOS Co-Worker development underway via our waitlist.
            </p>
          </div>
        </section>

        {/* Engineering & Trust Commitments */}
        <section className="ab-commit-section">
          <div style={{ maxWidth: 620, marginBottom: 32 }}>
            <div className="ab-kicker">Engineering Principles</div>
            <h2 className="ab-h2">Built around clarity, boundaries, and control.</h2>
          </div>

          <div>
            {COMMITMENTS.map((item) => (
              <div key={item.title} className="ab-commit-row">
                <h3 style={{ fontSize: "1.02rem", fontWeight: 600, color: "#ffffff", margin: 0 }}>
                  {item.title}
                </h3>
                <p style={{ fontSize: "0.9rem", color: "#a1a1aa", lineHeight: 1.65, margin: 0 }}>
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Bottom CTA */}
        <section className="ab-footer-cta">
          <div>
            <h2 style={{ fontSize: "1.35rem", fontWeight: 600, letterSpacing: "-0.025em", color: "#ffffff", margin: "0 0 6px" }}>
              Explore the workspace or speak with us.
            </h2>
            <p style={{ fontSize: "0.88rem", color: "#8a8a93", margin: 0 }}>
              Install Palama Co-Worker on Windows, preview Palama Browser, or start a voice consultation.
            </p>
          </div>
          <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
            <Link href="/download" className="ab-btn-solid">
              <span>Get Co-Worker</span>
              <ArrowRight size={14} />
            </Link>
            <Link href="/contact" className="ab-btn-ghost">
              <span>Talk with Advisor</span>
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
