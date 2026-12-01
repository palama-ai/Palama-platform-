"use client";

import React from "react";
import Link from "next/link";

export function GoogleMark({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style={{ flexShrink: 0, display: "block" }}>
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.1.74-2.51 1.18-4.22 1.18-3.24 0-5.99-2.19-6.97-5.14H1.02v3.14C3.03 21.18 7.21 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.03 14.03c-.25-.74-.39-1.53-.39-2.34s.14-1.6.39-2.34V6.21H1.02A11.98 11.98 0 0 0 0 11.69c0 1.94.46 3.77 1.02 5.48l4.01-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.8 0 3.41.62 4.68 1.84l3.51-3.51C18.07 1.19 15.3 0 12 0 7.21 0 3.03 2.82 1.02 6.21l4.01 3.14c.98-2.95 3.73-5.14 6.97-5.14Z"
      />
    </svg>
  );
}

export function AuthSplitShell({
  children,
  quote = "One quiet co-worker for everything you build.",
  caption = "Operate your browser, terminal, files, and Windows apps from a single calm workspace.",
  backgroundImage = "/download-hero-bg.webp",
}: {
  children: React.ReactNode;
  quote?: string;
  caption?: string;
  backgroundImage?: string;
}) {
  return (
    <div className="pa-shell">
      <style>{`
        .pa-shell {
          position: relative;
          min-height: 100vh;
          width: 100%;
          background: #000000;
          color: #ededed;
          overflow: hidden;
          display: grid;
          grid-template-columns: minmax(480px, 590px) 1fr;
          font-family: var(--font-geist-sans), 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
        }
        .pa-bg {
          position: fixed;
          inset: 0;
          pointer-events: none;
          z-index: 0;
          overflow: hidden;
        }
        .pa-bg img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          object-position: center center;
          opacity: 0.92;
          display: block;
        }
        .pa-bg::after {
          content: "";
          position: absolute;
          inset: 0;
          background:
            linear-gradient(90deg, rgba(0,0,0,0.88) 0%, rgba(0,0,0,0.72) 40%, rgba(0,0,0,0.18) 76%, rgba(0,0,0,0.34) 100%),
            linear-gradient(180deg, rgba(0,0,0,0.38) 0%, transparent 28%, transparent 72%, rgba(0,0,0,0.68) 100%);
        }
        .pa-left-col {
          position: relative;
          z-index: 2;
          display: flex;
          flex-direction: column;
          justify-content: center;
          padding: 76px 40px 48px clamp(68px, 7.5vw, 132px);
          min-height: 100vh;
        }
        .pa-brand {
          position: absolute;
          top: 24px;
          left: 28px;
          z-index: 20;
          display: inline-flex;
          align-items: center;
          gap: 10px;
          text-decoration: none;
          color: #ffffff;
          font-weight: 600;
          font-size: 0.96rem;
          letter-spacing: 0.04em;
          width: fit-content;
          opacity: 0.92;
          transition: opacity 0.2s ease;
        }
        .pa-brand:hover {
          opacity: 1;
        }
        .pa-card-wrap {
          display: flex;
          align-items: center;
        }
        .pa-card {
          width: 100%;
          max-width: 390px;
          display: flex;
          flex-direction: column;
          gap: 22px;
        }
        .pa-right-col {
          position: relative;
          z-index: 2;
          display: flex;
          align-items: flex-end;
          justify-content: flex-end;
          padding: 44px 52px;
          pointer-events: none;
        }
        .pa-visual-copy {
          max-width: 400px;
          text-align: right;
        }
        .pa-rule {
          width: 24px;
          height: 1px;
          background: rgba(255, 255, 255, 0.38);
          margin: 0 0 16px auto;
        }
        .pa-quote {
          font-size: clamp(1.35rem, 2vw, 1.75rem);
          font-weight: 600;
          line-height: 1.18;
          letter-spacing: -0.03em;
          color: #ffffff;
          margin: 0 0 10px;
          text-shadow: 0 4px 20px rgba(0, 0, 0, 0.7);
        }
        .pa-caption {
          font-size: 0.86rem;
          line-height: 1.55;
          color: #d4d4d8;
          margin: 0;
          text-shadow: 0 2px 12px rgba(0, 0, 0, 0.8);
        }
        .pa-title {
          font-size: clamp(1.75rem, 2.8vw, 2.15rem);
          font-weight: 600;
          letter-spacing: -0.035em;
          line-height: 1.12;
          color: #ffffff;
          margin: 0 0 8px;
        }
        .pa-sub {
          font-size: 0.94rem;
          line-height: 1.55;
          color: #a1a1aa;
          margin: 0;
        }
        .pa-oauth {
          width: 100%;
          height: 46px;
          border-radius: 9999px;
          border: 1px solid rgba(255, 255, 255, 0.18);
          background: rgba(255, 255, 255, 0.05);
          backdrop-filter: blur(10px);
          -webkit-backdrop-filter: blur(10px);
          color: #ffffff;
          font-size: 0.92rem;
          font-weight: 500;
          font-family: inherit;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 10px;
          transition: background 0.18s ease, border-color 0.18s ease, transform 0.18s ease;
        }
        .pa-oauth:hover:not(:disabled) {
          background: rgba(255, 255, 255, 0.1);
          border-color: rgba(255, 255, 255, 0.34);
          transform: translateY(-1px);
        }
        .pa-oauth:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }
        .pa-form {
          display: flex;
          flex-direction: column;
          gap: 15px;
        }
        .pa-field {
          display: flex;
          flex-direction: column;
          gap: 7px;
        }
        .pa-label-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          font-size: 0.85rem;
          font-weight: 500;
          color: #d4d4d8;
        }
        .pa-input-wrap {
          position: relative;
          display: flex;
          align-items: center;
        }
        .pa-input {
          width: 100%;
          height: 46px;
          background: rgba(12, 12, 15, 0.68);
          backdrop-filter: blur(10px);
          -webkit-backdrop-filter: blur(10px);
          border: 1px solid rgba(255, 255, 255, 0.14);
          border-radius: 12px;
          padding: 0 15px;
          color: #ffffff;
          font-size: 0.94rem;
          font-family: inherit;
          outline: none;
          transition: border-color 0.18s ease, background 0.18s ease, box-shadow 0.18s ease;
        }
        .pa-input.with-toggle {
          padding-right: 44px;
        }
        .pa-input::placeholder {
          color: #63636b;
        }
        .pa-input:focus {
          border-color: rgba(255, 255, 255, 0.45);
          background: rgba(18, 18, 22, 0.84);
          box-shadow: 0 0 0 3px rgba(255, 255, 255, 0.07);
        }
        .pa-eye {
          position: absolute;
          right: 10px;
          width: 30px;
          height: 30px;
          border-radius: 8px;
          border: none;
          background: transparent;
          color: #71717a;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          transition: color 0.15s ease;
        }
        .pa-eye:hover {
          color: #ffffff;
        }
        .pa-submit {
          width: 100%;
          height: 46px;
          margin-top: 4px;
          border-radius: 9999px;
          border: none;
          background: #ffffff;
          color: #09090b;
          font-size: 0.93rem;
          font-weight: 600;
          font-family: inherit;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          transition: background 0.18s ease, transform 0.18s ease;
        }
        .pa-submit:hover:not(:disabled) {
          background: #e4e4e7;
          transform: translateY(-1px);
        }
        .pa-submit:disabled {
          opacity: 0.65;
          cursor: not-allowed;
        }
        .pa-ghost {
          width: 100%;
          height: 44px;
          border-radius: 9999px;
          border: 1px solid rgba(255, 255, 255, 0.16);
          background: transparent;
          color: #e4e4e7;
          font-size: 0.9rem;
          font-weight: 500;
          font-family: inherit;
          cursor: pointer;
          transition: border-color 0.18s ease, color 0.18s ease;
        }
        .pa-ghost:hover:not(:disabled) {
          border-color: rgba(255, 255, 255, 0.34);
          color: #ffffff;
        }
        .pa-link {
          color: #a1a1aa;
          text-decoration: none;
          font-size: 0.84rem;
          transition: color 0.15s ease;
        }
        .pa-link:hover {
          color: #ffffff;
        }
        .pa-error {
          padding: 11px 14px;
          border-radius: 12px;
          background: rgba(248, 113, 113, 0.1);
          border: 1px solid rgba(248, 113, 113, 0.28);
          color: #fca5a5;
          font-size: 0.86rem;
          line-height: 1.45;
        }
        .pa-foot {
          text-align: center;
          font-size: 0.88rem;
          color: #8b8b93;
          margin: 2px 0 0;
        }
        .pa-foot a {
          color: #ffffff;
          font-weight: 500;
          text-decoration: none;
        }
        .pa-foot a:hover {
          text-decoration: underline;
        }

        @media (max-width: 960px) {
          .pa-shell {
            grid-template-columns: 1fr;
          }
          .pa-bg::after {
            background: linear-gradient(180deg, rgba(0,0,0,0.72) 0%, rgba(0,0,0,0.82) 100%);
          }
          .pa-left-col {
            padding: 84px 20px 44px;
            align-items: center;
            justify-content: flex-start;
          }
          .pa-card-wrap {
            width: 100%;
            justify-content: center;
          }
          .pa-right-col {
            display: none;
          }
        }
      `}</style>

      <div className="pa-bg" aria-hidden="true">
        <img src={backgroundImage} alt="" loading="eager" fetchPriority="high" />
      </div>

      <Link href="/" className="pa-brand">
        <img src="/logo.png" alt="Palama" width={24} height={24} style={{ objectFit: "contain" }} />
        <span>PALAMA</span>
      </Link>

      <div className="pa-left-col">
        <div className="pa-card-wrap">
          <main className="pa-card">
            {children}
          </main>
        </div>
      </div>

      <aside className="pa-right-col" aria-hidden="true">
        <div className="pa-visual-copy">
          <div className="pa-rule" />
          <h2 className="pa-quote">
            {quote}
          </h2>
          <p className="pa-caption">
            {caption}
          </p>
        </div>
      </aside>
    </div>
  );
}
