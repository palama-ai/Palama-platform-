"use client";
import Link from "next/link";
import { motion } from "framer-motion";
import { MicrosoftStoreBadge, MICROSOFT_STORE_URL } from "../components/ui/MicrosoftStoreBadge";

const products = [
  {
    name: "Palama Co-Worker",
    href: MICROSOFT_STORE_URL,
    external: true,
    accent: "default",
    desc: "Your AI desktop assistant for Windows. It operates your computer directly across files, terminal, browser, and apps from one prompt.",
    tag: "Microsoft Store",
    cta: "Download from Microsoft Store",
  },
  {
    name: "Palama Browser",
    href: "/browser",
    external: false,
    accent: "sky",
    desc: "Native Chromium browser with an embedded AI Assistant drawer, structured comparison tables, inline Co-Worker connectors, and shared quota.",
    tag: "Windows Preview",
    cta: "Explore Palama Browser",
  },
  {
    name: "Workspace & Account",
    href: "/dashboard",
    external: false,
    accent: "default",
    desc: "Verify your account, link desktop devices, track weekly usage, and configure your early access profile.",
    tag: "Account Console",
    cta: "Open Dashboard",
  },
];

export default function ProductsPage() {
  return (
    <div style={{ minHeight: "100vh", background: "#000", color: "#ededed", fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" }}>
      <section style={{ padding: "calc(var(--nav-height) + 90px) 24px 40px", textAlign: "center", maxWidth: 760, margin: "0 auto" }}>
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7 }}>
          <div style={{ color: "#a1a1aa", fontWeight: 600, letterSpacing: "0.12em", textTransform: "uppercase", fontSize: "0.8rem", marginBottom: 20 }}>
            Products
          </div>
          <h1 style={{ fontSize: "clamp(2.2rem, 5vw, 3.4rem)", fontWeight: 700, letterSpacing: "-0.03em", margin: "0 0 16px", color: "#fff" }}>
            Palama for your desktop
          </h1>
          <p style={{ fontSize: "1.05rem", color: "#a1a1aa", margin: 0, lineHeight: 1.65 }}>
            Built for direct execution on your Windows machine. Fast, private, and ready via the Microsoft Store.
          </p>
        </motion.div>
      </section>

      <section style={{ maxWidth: 1080, margin: "0 auto", padding: "0 20px 96px" }}>
        <div className="r-grid-3">
        {products.map((p, i) => (
          <motion.div
            key={p.name}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.08 * i }}
            style={{
              background: "#111",
              border: "1px solid rgba(255,255,255,0.09)",
              borderRadius: 18,
              padding: "32px 26px",
              display: "flex",
              flexDirection: "column",
              gap: 12,
            }}
          >
            <span style={{ fontSize: "0.72rem", fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: p.accent === "sky" ? "#38bdf8" : "#a1a1aa" }}>
              {p.tag}
            </span>
            <h2 style={{ fontSize: "1.5rem", fontWeight: 700, margin: 0, color: "#fff" }}>{p.name}</h2>
            <p style={{ fontSize: "0.95rem", color: "#a1a1aa", margin: 0, lineHeight: 1.65, flex: 1 }}>{p.desc}</p>
            {p.external ? (
              <div style={{ marginTop: 10 }}>
                <MicrosoftStoreBadge size="md" />
              </div>
            ) : (
              <Link
                href={p.href}
                style={{ display: "inline-block", marginTop: 10, padding: "11px 26px", borderRadius: 999, background: "transparent", border: "1px solid rgba(255,255,255,0.18)", color: "#fff", fontSize: "0.92rem", fontWeight: 600, textDecoration: "none", width: "fit-content" }}
              >
                {p.cta}
              </Link>
            )}
          </motion.div>
        ))}
        </div>
      </section>
    </div>
  );
}
