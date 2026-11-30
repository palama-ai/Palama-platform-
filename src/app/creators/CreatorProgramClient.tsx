"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  Code2,
  Layers,
  Link2,
  MousePointerClick,
  Video,
} from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import CreatorStudioHero from "./CreatorStudioHero";

type CreatorCategory = "tech" | "productivity" | "ugc";

const TRACK_CHIPS: {
  id: CreatorCategory;
  name: string;
  tag: string;
  metric: string;
  icon: React.ReactNode;
}[] = [
  {
    id: "tech",
    name: "Tech Creators",
    tag: "Repos · Terminal · Web Builds",
    metric: "YouTube · X",
    icon: <Code2 size={14} />,
  },
  {
    id: "productivity",
    name: "Productivity",
    tag: "Research · Files · Gmail · Docs",
    metric: "LinkedIn · YT",
    icon: <Layers size={14} />,
  },
  {
    id: "ugc",
    name: "UGC Creators",
    tag: "45s Real Workflow Cuts",
    metric: "TikTok · Reels",
    icon: <Video size={14} />,
  },
];

const FAQS = [
  {
    q: "Who can join the Creator Program?",
    a: "Tech, Productivity, and UGC creators worldwide who showcase real Palama Co-Worker workflows on YouTube, TikTok, Reels, X, or LinkedIn.",
  },
  {
    q: "What do accepted creators receive?",
    a: "Full complimentary Palama Pro access with usage credits, a dedicated palama.app/?ref= handle, recurring affiliate commission on paid conversions, milestone bonuses, and early feature access.",
  },
  {
    q: "How is creator performance measured?",
    a: "We track real product outcomes rather than vanity impressions: Sign-ups, Activated Users (first successful task completed), Retention, Paid Conversions, and CAC.",
  },
  {
    q: "How can creators grow within the program?",
    a: "High-performing partners unlock milestone bonuses, early access to upcoming desktop releases, and direct collaboration with the Palama team.",
  },
];

export default function CreatorProgramClient() {
  const [activeTrack, setActiveTrack] = useState<CreatorCategory>("tech");
  const [openFaq, setOpenFaq] = useState<number>(1);

  // Application form state
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [category, setCategory] = useState<CreatorCategory>("tech");
  const [primaryPlatform, setPrimaryPlatform] = useState("YouTube");
  const [channelUrl, setChannelUrl] = useState("");
  const [audienceSize, setAudienceSize] = useState("5k-25k");
  const [contentPlan, setContentPlan] = useState("");
  const [submitState, setSubmitState] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [submitMsg, setSubmitMsg] = useState("");
  const [assignedSlug, setAssignedSlug] = useState("");

  useEffect(() => {
    let cancelled = false;
    try {
      const supabase = createClient();
      supabase.auth
        .getUser()
        .then(({ data }) => {
          if (!cancelled && data.user?.email) {
            setEmail((prev) => prev || data.user!.email!);
          }
        })
        .catch(() => {});
    } catch {}
    return () => {
      cancelled = true;
    };
  }, []);

  const handleTrackSelect = (cat: CreatorCategory) => {
    setActiveTrack(cat);
    setCategory(cat);
  };

  const scrollToApply = (selectedCat?: CreatorCategory) => {
    if (selectedCat) {
      setCategory(selectedCat);
      setActiveTrack(selectedCat);
    }
    document.getElementById("apply-creator")?.scrollIntoView({ behavior: "smooth" });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitMsg("");
    setSubmitState("sending");

    try {
      const res = await fetch("/api/creators/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          email,
          category,
          primaryPlatform,
          channelUrl,
          audienceSize,
          contentPlan,
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        message?: string;
        referralSlug?: string;
      };

      if (!res.ok || !json.ok) {
        setSubmitState("error");
        setSubmitMsg(json.error || "Please review your details and try again.");
        return;
      }

      setAssignedSlug(json.referralSlug || "creator");
      setSubmitMsg(json.message || "Application received. Our team will review your channel shortly.");
      setSubmitState("done");
    } catch {
      setSubmitState("error");
      setSubmitMsg("Network error submitting application. Please try again.");
    }
  };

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
        .cr-wrap {
          max-width: 1120px;
          margin: 0 auto;
          padding: 0 24px;
        }
        .cr-band {
          padding: 78px 0;
          border-top: 1px solid rgba(255,255,255,0.07);
        }
        .cr-title {
          font-size: clamp(1.9rem, 3.6vw, 2.85rem);
          font-weight: 600;
          letter-spacing: -0.04em;
          line-height: 1.08;
          color: #ffffff;
          margin: 0 0 12px;
        }
        .cr-lead {
          font-size: 0.96rem;
          color: #a1a1aa;
          line-height: 1.6;
          max-width: 520px;
          margin: 0;
        }

        /* Trusted Bar Strip matching reference */
        .cr-logos {
          margin-top: 22px;
          padding: 24px 32px;
          border-radius: 20px;
          background: #0b0b0e;
          border: 1px solid rgba(255,255,255,0.07);
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 20px 32px;
        }
        .cr-logos-list {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 22px 42px;
        }
        .cr-logo-item {
          display: inline-flex;
          align-items: center;
          gap: 10px;
          font-size: 0.96rem;
          font-weight: 600;
          letter-spacing: -0.02em;
          color: rgba(255,255,255,0.92);
        }

        /* 4-Card Bento Showcase matching reference */
        .cr-bento-grid {
          display: grid;
          grid-template-columns: repeat(12, minmax(0, 1fr));
          gap: 18px;
          margin-top: 38px;
        }
        .cr-bento-box {
          position: relative;
          overflow: hidden;
          border-radius: 20px;
          border: 1px solid rgba(255,255,255,0.08);
          background: linear-gradient(180deg, rgba(255,255,255,0.03) 0%, rgba(255,255,255,0.01) 100%);
          padding: 26px;
          min-height: 245px;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
        }
        .cr-span-6 { grid-column: span 6; }
        .cr-span-5 { grid-column: span 5; }
        .cr-span-7 { grid-column: span 7; }

        /* Slanted Results Band matching reference */
        .cr-results-band {
          position: relative;
          overflow: hidden;
          border-radius: 26px;
          border: 1px solid rgba(255,255,255,0.08);
          background: radial-gradient(ellipse 65% 80% at 86% 50%, rgba(255, 100, 34, 0.14) 0%, rgba(12, 12, 15, 0.95) 60%, #070709 100%);
          padding: 46px;
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 36px;
          align-items: center;
        }
        .cr-tiles-rack {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 14px;
          transform: rotate(-8deg);
        }
        .cr-metric-tile {
          border-radius: 16px;
          border: 1px solid rgba(255,255,255,0.1);
          background: rgba(18, 18, 22, 0.92);
          padding: 22px 20px;
          box-shadow: 0 18px 40px rgba(0,0,0,0.45);
        }

        /* Single Active Model Spotlight */
        .cr-model-spotlight {
          display: grid;
          grid-template-columns: 1fr 1.02fr;
          gap: 44px;
          align-items: center;
        }
        .cr-tier-featured {
          border-radius: 22px;
          border: 1px solid #ff7c45;
          background: linear-gradient(180deg, #ff7033 0%, #ff5719 100%);
          color: #09090b;
          padding: 30px 28px;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          gap: 24px;
          box-shadow: 0 24px 60px rgba(255, 92, 26, 0.24);
        }

        /* FAQ Accordion Split */
        .cr-faq-split {
          display: grid;
          grid-template-columns: 0.85fr 1.15fr;
          gap: 48px;
          align-items: start;
        }
        .cr-faq-btn {
          width: 100%;
          text-align: left;
          padding: 16px 18px;
          border-radius: 14px;
          border: 1px solid rgba(255,255,255,0.09);
          background: rgba(255,255,255,0.025);
          color: #ffffff;
          cursor: pointer;
          font-family: inherit;
          transition: all 0.16s ease;
        }
        .cr-faq-btn.open {
          background: #ffffff;
          color: #09090b;
          border-color: #ffffff;
        }

        /* Compact Application Form */
        .cr-apply-box {
          border-radius: 24px;
          border: 1px solid rgba(255, 107, 43, 0.25);
          background: radial-gradient(ellipse 70% 70% at 15% 15%, rgba(255, 92, 26, 0.16) 0%, #070709 65%);
          padding: 36px;
          display: grid;
          grid-template-columns: 0.85fr 1.15fr;
          gap: 36px;
          align-items: center;
        }
        .cr-apply-box > div {
          min-width: 0;
        }
        .cr-input, .cr-select, .cr-textarea {
          width: 100%;
          background: rgba(255,255,255,0.045);
          border: 1px solid rgba(255,255,255,0.14);
          border-radius: 11px;
          padding: 11px 14px;
          color: #ffffff;
          font-size: 0.9rem;
          font-family: inherit;
          outline: none;
          color-scheme: dark;
        }
        .cr-input:-webkit-autofill,
        .cr-input:-webkit-autofill:hover,
        .cr-input:-webkit-autofill:focus,
        .cr-select:-webkit-autofill,
        .cr-textarea:-webkit-autofill {
          -webkit-box-shadow: 0 0 0 1000px #121216 inset !important;
          -webkit-text-fill-color: #ffffff !important;
          caret-color: #ffffff;
          border-color: rgba(255,255,255,0.22);
          transition: background-color 5000s ease-in-out 0s;
        }
        .cr-input:focus, .cr-select:focus, .cr-textarea:focus {
          border-color: #ff6b2b;
        }
        .cr-select option {
          background: #111114;
          color: #ffffff;
        }
        .cr-form-row {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 10px;
        }

        @media (max-width: 960px) {
          .cr-span-6, .cr-span-5, .cr-span-7 { grid-column: span 12; }
          .cr-results-band, .cr-model-spotlight, .cr-faq-split, .cr-apply-box {
            grid-template-columns: 1fr;
            gap: 28px;
          }
          .cr-tiles-rack { transform: rotate(0deg); }
        }
        @media (max-width: 640px) {
          .cr-wrap { padding: 0 16px; }
          .cr-logos { padding: 20px; }
          .cr-logos-list { gap: 16px 24px; }
          .cr-band { padding: 52px 0; }
          .cr-results-band, .cr-apply-box { padding: 24px 18px; }
          .cr-form-row { grid-template-columns: 1fr; }
        }
      `}</style>

      {/* ═══════════════════════════════════════════════════════════════ */}
      {/* 00 HERO                                                         */}
      {/* ═══════════════════════════════════════════════════════════════ */}
      <CreatorStudioHero onApply={() => scrollToApply()} />

      <div className="cr-wrap">
        {/* ═════════════════════════════════════════════════════════════ */}
        {/* LOGO / PILLAR BAR MATCHING REFERENCE                          */}
        {/* ═════════════════════════════════════════════════════════════ */}
        <div className="cr-logos" aria-label="Palama Creator Program pillars">
          <div style={{ fontSize: "0.78rem", lineHeight: 1.4, color: "#71717a", maxWidth: 155 }}>
            Built for Creators
            <br />
            Who Show Real Work
          </div>

          <div className="cr-logos-list">
            <span className="cr-logo-item">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.9" />
              </svg>
              <span>Palama Pro</span>
            </span>

            <span className="cr-logo-item">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M5 4h14l-5.5 8L19 20H5l5.5-8L5 4Z" />
              </svg>
              <span>Early Access</span>
            </span>

            <span className="cr-logo-item">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.9" />
                <path d="M12 3.5a8.5 8.5 0 0 1 0 17V3.5Z" fill="currentColor" />
              </svg>
              <span>Live Execution</span>
            </span>

            <span className="cr-logo-item">
              <svg width="22" height="20" viewBox="0 0 26 24" fill="none" aria-hidden="true">
                <circle cx="9.5" cy="12" r="6.5" stroke="currentColor" strokeWidth="1.9" />
                <circle cx="16.5" cy="12" r="6.5" fill="currentColor" />
              </svg>
              <span>Affiliate Share</span>
            </span>
          </div>
        </div>

        {/* ═════════════════════════════════════════════════════════════ */}
        {/* 01 VISUAL BENTO SHOWCASE (LOW TEXT, VISUAL-FIRST)             */}
        {/* ═════════════════════════════════════════════════════════════ */}
        <section className="cr-band" id="creator-tracks">
          <h2 className="cr-title">A creator channel built on real work.</h2>
          <p className="cr-lead">
            Three creator tracks, instant referral attribution, and rewards aligned around real desktop usage.
          </p>

          <div className="cr-bento-grid">
            {/* Bento 1: Interactive Track Chips (Top Left) */}
            <div className="cr-bento-box cr-span-6">
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {TRACK_CHIPS.map((t) => {
                  const selected = activeTrack === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => handleTrackSelect(t.id)}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 12,
                        padding: "12px 14px",
                        borderRadius: 12,
                        background: selected ? "rgba(255, 100, 34, 0.12)" : "rgba(255,255,255,0.03)",
                        border: selected
                          ? "1px solid rgba(255, 107, 43, 0.55)"
                          : "1px solid rgba(255,255,255,0.07)",
                        color: "#ffffff",
                        cursor: "pointer",
                        fontFamily: "inherit",
                        textAlign: "left",
                      }}
                    >
                      <span style={{ display: "inline-flex", alignItems: "center", gap: 10 }}>
                        <span style={{ color: selected ? "#ff6b2b" : "#a1a1aa", display: "inline-flex" }}>
                          {t.icon}
                        </span>
                        <span style={{ fontSize: "0.9rem", fontWeight: 600 }}>{t.name}</span>
                      </span>
                      <span style={{ fontSize: "0.76rem", color: selected ? "#ff8c5a" : "#71717a" }}>
                        {t.tag}
                      </span>
                    </button>
                  );
                })}
              </div>
              <div style={{ fontSize: "0.82rem", color: "#71717a", marginTop: 18 }}>
                Selected track: <strong style={{ color: "#ffffff" }}>{TRACK_CHIPS.find((x) => x.id === activeTrack)?.name}</strong> ({TRACK_CHIPS.find((x) => x.id === activeTrack)?.metric})
              </div>
            </div>

            {/* Bento 2: Clean Activation Growth Visual (Top Right) */}
            <div className="cr-bento-box cr-span-6">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                <span style={{ fontSize: "0.82rem", color: "#a1a1aa" }}>Conversion Funnel</span>
                <span style={{ fontSize: "0.75rem", fontWeight: 600, color: "#ff6b2b" }}>
                  Outcome Tracked
                </span>
              </div>

              <div style={{ position: "relative", height: 135, display: "flex", alignItems: "flex-end" }}>
                <svg viewBox="0 0 360 110" width="100%" height="110" fill="none" aria-hidden="true">
                  <defs>
                    <linearGradient id="crCurveGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#ff6422" stopOpacity="0.32" />
                      <stop offset="100%" stopColor="#ff6422" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  <path
                    d="M 8 92 C 70 84, 110 66, 175 56 C 235 47, 285 26, 352 14 L 352 108 L 8 108 Z"
                    fill="url(#crCurveGrad)"
                  />
                  <path
                    d="M 8 92 C 70 84, 110 66, 175 56 C 235 47, 285 26, 352 14"
                    stroke="#ff6b2b"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                  />
                  <circle cx="175" cy="56" r="4.5" fill="#ffffff" />
                  <circle cx="352" cy="14" r="5" fill="#ff6b2b" />
                </svg>

                <div
                  style={{
                    position: "absolute",
                    left: "44%",
                    top: 14,
                    padding: "4px 9px",
                    borderRadius: 8,
                    background: "rgba(255,255,255,0.08)",
                    border: "1px solid rgba(255,255,255,0.14)",
                    fontSize: "0.72rem",
                    color: "#ffffff",
                  }}
                >
                  1st Task Activated
                </div>
              </div>

              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.78rem", color: "#71717a" }}>
                <span>Sign-up</span>
                <span>Retained</span>
                <span style={{ color: "#ffffff", fontWeight: 600 }}>Paid Conversion</span>
              </div>
            </div>

            {/* Bento 3: Dedicated Referral Link Visual (Bottom Left) */}
            <div
              className="cr-bento-box cr-span-5"
              style={{
                background:
                  "repeating-linear-gradient(90deg, rgba(255,255,255,0.018) 0px, rgba(255,255,255,0.018) 1px, transparent 1px, transparent 28px), #070709",
                alignItems: "center",
                justifyContent: "center",
                textAlign: "center",
                gap: 16,
              }}
            >
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 8,
                  padding: "10px 18px",
                  borderRadius: 9999,
                  background: "rgba(255, 100, 34, 0.16)",
                  border: "1px solid rgba(255, 107, 43, 0.45)",
                  color: "#ffffff",
                  fontSize: "0.86rem",
                  fontWeight: 600,
                }}
              >
                <Link2 size={14} color="#ff6b2b" />
                <span>palama.app/?ref=you</span>
                <MousePointerClick size={14} color="#ff8c5a" />
              </div>

              <div style={{ fontSize: "2rem", fontWeight: 700, letterSpacing: "-0.04em", color: "rgba(255,255,255,0.9)" }}>
                Palama Pro
              </div>
              <div style={{ fontSize: "0.8rem", color: "#71717a" }}>
                Full Pro license + automatic affiliate attribution
              </div>
            </div>

            {/* Bento 4: Tilted Floating Milestones (Bottom Right) */}
            <div className="cr-bento-box cr-span-7" style={{ justifyContent: "center", gap: 12 }}>
              {[
                { label: "Free Palama Pro & Monthly Credits", tag: "Instant Pro", tilt: "-1.5deg", hi: false },
                { label: "Recurring Affiliate Revenue Share", tag: "Per Paid User", tilt: "1deg", hi: true },
                { label: "Early Access & Direct Team Line", tag: "Partner Perks", tilt: "-1deg", hi: false },
              ].map((pill) => (
                <div
                  key={pill.label}
                  style={{
                    transform: `rotate(${pill.tilt})`,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 12,
                    padding: "13px 18px",
                    borderRadius: 12,
                    background: pill.hi ? "#ff6422" : "#f4f4f5",
                    color: "#09090b",
                    boxShadow: "0 12px 28px rgba(0,0,0,0.35)",
                  }}
                >
                  <span style={{ fontSize: "0.88rem", fontWeight: 700, letterSpacing: "-0.015em" }}>
                    {pill.label}
                  </span>
                  <span
                    style={{
                      fontSize: "0.72rem",
                      fontWeight: 700,
                      padding: "4px 9px",
                      borderRadius: 9999,
                      background: pill.hi ? "#09090b" : "rgba(9,9,11,0.08)",
                      color: pill.hi ? "#ffffff" : "#3f3f46",
                      flexShrink: 0,
                    }}
                  >
                    {pill.tag}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ═════════════════════════════════════════════════════════════ */}
        {/* 02 SLANTED OUTCOME METRICS BAND (NO WALL OF TEXT)             */}
        {/* ═════════════════════════════════════════════════════════════ */}
        <section className="cr-band" style={{ borderTop: "none", paddingTop: 12 }}>
          <div className="cr-results-band">
            <div>
              <h2 className="cr-title">Results over vanity views.</h2>
              <p className="cr-lead">
                We reward lasting product adoption across every stage — from desktop activation to retained paid subscribers and healthy CAC.
              </p>
            </div>

            <div className="cr-tiles-rack">
              {[
                { val: "Sign-ups", label: "Referral attribution" },
                { val: "Activated", label: "1st task completed", accent: true },
                { val: "Retention", label: "Repeat weekly usage" },
                { val: "Paid + CAC", label: "Sustainable growth" },
              ].map((tile) => (
                <div
                  key={tile.val}
                  className="cr-metric-tile"
                  style={
                    tile.accent
                      ? { borderColor: "rgba(255, 107, 43, 0.45)", background: "rgba(255, 100, 34, 0.08)" }
                      : undefined
                  }
                >
                  <div
                    style={{
                      fontSize: "1.35rem",
                      fontWeight: 700,
                      letterSpacing: "-0.03em",
                      color: tile.accent ? "#ff6b2b" : "#ffffff",
                      marginBottom: 4,
                    }}
                  >
                    {tile.val}
                  </div>
                  <div style={{ fontSize: "0.8rem", color: "#a1a1aa" }}>{tile.label}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ═════════════════════════════════════════════════════════════ */}
        {/* 03 ACTIVE COLLABORATION MODEL (PRO + AFFILIATE)               */}
        {/* ═════════════════════════════════════════════════════════════ */}
        <section className="cr-band" id="program-benefits">
          <div className="cr-model-spotlight">
            <div>
              <h2 className="cr-title">One model. Aligned around results.</h2>
              <p className="cr-lead">
                Complimentary Palama Pro access paired with recurring affiliate commissions and activation milestone rewards.
              </p>
            </div>

            <div className="cr-tier-featured">
              <div>
                <div
                  style={{
                    display: "inline-block",
                    fontSize: "0.7rem",
                    fontWeight: 700,
                    textTransform: "uppercase",
                    letterSpacing: "0.08em",
                    padding: "4px 10px",
                    borderRadius: 9999,
                    background: "#09090b",
                    color: "#ffffff",
                    marginBottom: 12,
                  }}
                >
                  Active Model
                </div>
                <div style={{ fontSize: "2rem", fontWeight: 700, letterSpacing: "-0.04em", color: "#09090b", marginBottom: 6 }}>
                  Pro + Affiliate
                </div>
                <div style={{ fontSize: "0.86rem", color: "rgba(9,9,11,0.78)", marginBottom: 22 }}>
                  Complimentary Palama Pro + recurring commissions
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 11 }}>
                  {[
                    "Free Palama Pro workstation & credits",
                    "Dedicated palama.app/?ref= attribution",
                    "Recurring commission on paid upgrades",
                    "Bonus unlocks on activation milestones",
                  ].map((pt) => (
                    <div key={pt} style={{ display: "flex", alignItems: "center", gap: 9, fontSize: "0.88rem", color: "#09090b", fontWeight: 600 }}>
                      <Check size={14} strokeWidth={2.6} />
                      <span>{pt}</span>
                    </div>
                  ))}
                </div>
              </div>
              <button
                type="button"
                onClick={() => scrollToApply()}
                style={{
                  height: 44,
                  borderRadius: 11,
                  border: "none",
                  background: "#09090b",
                  color: "#ffffff",
                  fontSize: "0.88rem",
                  fontWeight: 700,
                  cursor: "pointer",
                  fontFamily: "inherit",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 6,
                }}
              >
                <span>Apply for Pro + Affiliate</span>
                <ArrowRight size={14} />
              </button>
            </div>
          </div>
        </section>

        {/* ═════════════════════════════════════════════════════════════ */}
        {/* 04 FAQ ACCORDION                                              */}
        {/* ═════════════════════════════════════════════════════════════ */}
        <section className="cr-band">
          <div className="cr-faq-split">
            <div>
              <h2 className="cr-title">Your questions answered.</h2>
              <p className="cr-lead">
                Everything you need to know about joining the Palama Creator Program.
              </p>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {FAQS.map((item, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <button
                    key={item.q}
                    type="button"
                    className={`cr-faq-btn ${isOpen ? "open" : ""}`}
                    onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                      <span style={{ fontSize: "0.94rem", fontWeight: 600 }}>{item.q}</span>
                      <ChevronDown
                        size={16}
                        style={{
                          flexShrink: 0,
                          transform: isOpen ? "rotate(180deg)" : "rotate(0deg)",
                          transition: "transform 0.16s ease",
                        }}
                      />
                    </div>
                    {isOpen && (
                      <p style={{ fontSize: "0.86rem", color: "#3f3f46", lineHeight: 1.55, margin: "10px 0 0" }}>
                        {item.a}
                      </p>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* ═════════════════════════════════════════════════════════════ */}
        {/* 05 COMPACT CREATOR APPLICATION                                */}
        {/* ═════════════════════════════════════════════════════════════ */}
        <section className="cr-band" id="apply-creator" style={{ paddingBottom: 92 }}>
          <div className="cr-apply-box">
            <div>
              <h2 className="cr-title" style={{ fontSize: "clamp(1.65rem, 2.8vw, 2.25rem)" }}>
                Pitch your first workflow.
              </h2>
              <p className="cr-lead" style={{ marginBottom: 20 }}>
                Accepted creators receive Palama Pro and a custom referral link within 48 hours.
              </p>
              <Link
                href="/download"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  fontSize: "0.86rem",
                  color: "#ff6b2b",
                  fontWeight: 600,
                }}
              >
                <span>Test Palama Co-Worker on Windows first</span>
                <ArrowUpRight size={14} />
              </Link>
            </div>

            <div>
              {submitState === "done" ? (
                <div
                  style={{
                    borderRadius: 16,
                    border: "1px solid rgba(255, 107, 43, 0.35)",
                    background: "rgba(9,9,11,0.9)",
                    padding: 24,
                  }}
                >
                  <div style={{ fontSize: "1.2rem", fontWeight: 700, color: "#ffffff", marginBottom: 6 }}>
                    Application submitted
                  </div>
                  <p style={{ fontSize: "0.88rem", color: "#a1a1aa", margin: "0 0 14px" }}>{submitMsg}</p>
                  <div style={{ fontSize: "0.84rem", color: "#e4e4e7", marginBottom: 16 }}>
                    Reserved link preview:{" "}
                    <code style={{ color: "#ff6b2b", fontWeight: 600 }}>palama.app/?ref={assignedSlug}</code>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSubmitState("idle")}
                    style={{
                      padding: "8px 14px",
                      borderRadius: 9,
                      border: "1px solid rgba(255,255,255,0.16)",
                      background: "transparent",
                      color: "#a1a1aa",
                      fontSize: "0.82rem",
                      cursor: "pointer",
                      fontFamily: "inherit",
                    }}
                  >
                    Edit details
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                  <div className="cr-form-row">
                    <input
                      className="cr-input"
                      type="text"
                      required
                      placeholder="Full name"
                      aria-label="Full name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                    />
                    <input
                      className="cr-input"
                      type="email"
                      required
                      placeholder="Work email"
                      aria-label="Work email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8 }}>
                    {(
                      [
                        { id: "tech", label: "Tech" },
                        { id: "productivity", label: "Productivity" },
                        { id: "ugc", label: "UGC" },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleTrackSelect(opt.id)}
                        style={{
                          height: 38,
                          borderRadius: 10,
                          fontSize: "0.82rem",
                          fontWeight: 600,
                          fontFamily: "inherit",
                          cursor: "pointer",
                          border: category === opt.id ? "1px solid #ff6422" : "1px solid rgba(255,255,255,0.14)",
                          background: category === opt.id ? "#ff6422" : "rgba(255,255,255,0.03)",
                          color: category === opt.id ? "#09090b" : "#a1a1aa",
                        }}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <div className="cr-form-row">
                    <select
                      className="cr-select"
                      aria-label="Primary platform"
                      value={primaryPlatform}
                      onChange={(e) => setPrimaryPlatform(e.target.value)}
                    >
                      <option value="YouTube">YouTube</option>
                      <option value="TikTok">TikTok</option>
                      <option value="Instagram Reels">Instagram Reels</option>
                      <option value="X / Twitter">X / Twitter</option>
                      <option value="LinkedIn">LinkedIn</option>
                      <option value="GitHub / Newsletter">GitHub / Newsletter</option>
                      <option value="Other">Other</option>
                    </select>
                    <select
                      className="cr-select"
                      aria-label="Audience reach"
                      value={audienceSize}
                      onChange={(e) => setAudienceSize(e.target.value)}
                    >
                      <option value="under-5k">Under 5K (Micro)</option>
                      <option value="5k-25k">5K – 25K</option>
                      <option value="25k-100k">25K – 100K</option>
                      <option value="100k-plus">100K+</option>
                    </select>
                  </div>

                  <input
                    className="cr-input"
                    type="url"
                    required
                    placeholder="Channel URL (https://...)"
                    aria-label="Channel URL"
                    value={channelUrl}
                    onChange={(e) => setChannelUrl(e.target.value)}
                  />

                  <textarea
                    className="cr-textarea"
                    rows={2}
                    required
                    placeholder="First workflow video or post you want to make with Palama..."
                    aria-label="Content pitch"
                    value={contentPlan}
                    onChange={(e) => setContentPlan(e.target.value)}
                  />

                  {submitState === "error" && (
                    <p style={{ color: "#f87171", fontSize: "0.84rem", margin: 0 }}>{submitMsg}</p>
                  )}

                  <button
                    type="submit"
                    disabled={submitState === "sending"}
                    style={{
                      height: 46,
                      borderRadius: 11,
                      border: "none",
                      background: "#ff6422",
                      color: "#09090b",
                      fontSize: "0.92rem",
                      fontWeight: 700,
                      fontFamily: "inherit",
                      cursor: submitState === "sending" ? "not-allowed" : "pointer",
                      opacity: submitState === "sending" ? 0.6 : 1,
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 8,
                    }}
                  >
                    <span>{submitState === "sending" ? "Submitting..." : "Submit application"}</span>
                    <ArrowRight size={15} />
                  </button>
                </form>
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
