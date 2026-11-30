"use client";

import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";

export default function CreatorStudioHero({
  onApply,
}: {
  onApply: () => void;
}) {
  return (
    <section
      className="cr-ref-hero"
      style={{
        position: "relative",
        width: "100%",
        minHeight: "clamp(500px, 68vh, 620px)",
        background:
          "radial-gradient(ellipse 72% 88% at 15% 24%, #ff5400 0%, #d83f04 28%, rgba(112, 28, 5, 0.68) 54%, rgba(10, 7, 6, 0.96) 80%, #050506 100%)",
        color: "#ffffff",
        overflow: "hidden",
        borderRadius: "0 0 36px 36px",
        boxShadow: "0 24px 80px rgba(0, 0, 0, 0.65)",
        display: "flex",
        alignItems: "center",
      }}
    >
      {/* Centered Backlit Portrait Constrained Inside Middle Third */}
      <div
        className="cr-ref-portrait-layer"
        aria-hidden="true"
        style={{
          position: "absolute",
          left: "50%",
          bottom: 0,
          transform: "translateX(-50%)",
          width: "clamp(420px, 44vw, 660px)",
          height: "100%",
          pointerEvents: "none",
          zIndex: 1,
          maskImage:
            "radial-gradient(ellipse 58% 92% at 50% 56%, rgba(0,0,0,1) 34%, rgba(0,0,0,0.72) 58%, rgba(0,0,0,0) 86%)",
          WebkitMaskImage:
            "radial-gradient(ellipse 58% 92% at 50% 56%, rgba(0,0,0,1) 34%, rgba(0,0,0,0.72) 58%, rgba(0,0,0,0) 86%)",
        }}
      >
        <img
          src="/creator-hero-bg.jpg"
          alt=""
          loading="eager"
          fetchPriority="high"
          decoding="sync"
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover",
            objectPosition: "center 16%",
            display: "block",
            filter: "contrast(1.08) saturate(1.14)",
          }}
        />
      </div>

      {/* Warm Burnt-Orange Ambient Rim Overlay + Subtle Edge Readability Scrim */}
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: 0,
          pointerEvents: "none",
          zIndex: 2,
          background:
            "radial-gradient(ellipse 46% 62% at 22% 46%, rgba(255, 92, 24, 0.3) 0%, transparent 72%)",
          mixBlendMode: "screen",
        }}
      />
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: 0,
          pointerEvents: "none",
          zIndex: 2,
          background:
            "linear-gradient(90deg, rgba(0,0,0,0.16) 0%, rgba(0,0,0,0) 32%, rgba(0,0,0,0) 68%, rgba(5,5,7,0.72) 100%)",
        }}
      />

      <style>{`
        .cr-ref-inner {
          position: relative;
          z-index: 5;
          width: 100%;
          max-width: 1220px;
          margin: 0 auto;
          padding: calc(var(--nav-height) + 40px) 28px 56px;
        }
        .cr-ref-stage {
          display: grid;
          grid-template-columns: minmax(0, 1fr) minmax(260px, 0.85fr) minmax(0, 0.9fr);
          align-items: center;
          gap: 24px;
        }
        .cr-ref-right {
          justify-self: end;
          text-align: left;
          max-width: 295px;
        }
        @media (max-width: 1060px) {
          .cr-ref-stage {
            grid-template-columns: minmax(0, 1fr) minmax(0, 0.9fr);
          }
          .cr-ref-spacer {
            display: none;
          }
          .cr-ref-portrait-layer {
            opacity: 0.42;
          }
          .cr-ref-right {
            justify-self: end;
          }
        }
        @media (max-width: 780px) {
          .cr-ref-hero {
            border-radius: 0 0 24px 24px !important;
            min-height: auto !important;
          }
          .cr-ref-inner {
            padding: calc(var(--nav-height) + 28px) 18px 40px;
          }
          .cr-ref-stage {
            grid-template-columns: 1fr;
            gap: 24px;
          }
          .cr-ref-right {
            justify-self: start;
            max-width: 100%;
          }
          .cr-ref-portrait-layer {
            width: 100% !important;
            opacity: 0.38;
          }
        }
      `}</style>

      <div className="cr-ref-inner">
        <div className="cr-ref-stage">
          {/* Left Headline Zone */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
            style={{ textAlign: "left", maxWidth: 420 }}
          >
            <div
              style={{
                fontSize: "0.95rem",
                fontWeight: 500,
                color: "rgba(255, 255, 255, 0.92)",
                letterSpacing: "-0.01em",
                marginBottom: 10,
              }}
            >
              Palama Creator Program
            </div>

            <h1
              style={{
                fontFamily: "var(--font-geist-sans), 'Inter', system-ui, sans-serif",
                fontSize: "clamp(2.65rem, 5.1vw, 4.45rem)",
                fontWeight: 700,
                lineHeight: 0.96,
                letterSpacing: "-0.045em",
                color: "#ffffff",
                margin: 0,
                textShadow: "0 14px 40px rgba(0, 0, 0, 0.25)",
              }}
            >
              Create
              <br />
              Real Work.
            </h1>
          </motion.div>

          {/* Center Safe Breathing Zone Over Portrait */}
          <div className="cr-ref-spacer" aria-hidden="true" />

          {/* Right Editorial Statement & Single Clean CTA */}
          <motion.div
            className="cr-ref-right"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
          >
            <h2
              style={{
                fontSize: "clamp(1.25rem, 2.05vw, 1.72rem)",
                fontWeight: 600,
                lineHeight: 1.2,
                letterSpacing: "-0.028em",
                color: "#ffffff",
                margin: "0 0 10px",
              }}
            >
              Great AI content should
              <br />
              show real execution.
            </h2>

            <p
              style={{
                fontSize: "0.88rem",
                lineHeight: 1.55,
                color: "rgba(255, 255, 255, 0.72)",
                margin: "0 0 20px",
              }}
            >
              Get full Palama Pro access, custom referral attribution, and recurring affiliate rewards across your channels.
            </p>

            <button
              type="button"
              onClick={onApply}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                height: 44,
                padding: "0 22px",
                borderRadius: 9999,
                background: "#ff6422",
                color: "#09090b",
                border: "none",
                fontSize: "0.86rem",
                fontWeight: 700,
                letterSpacing: "-0.01em",
                cursor: "pointer",
                fontFamily: "inherit",
                boxShadow: "0 10px 28px rgba(255, 92, 26, 0.34)",
              }}
            >
              <span>Apply to join</span>
              <ArrowRight size={14} />
            </button>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
