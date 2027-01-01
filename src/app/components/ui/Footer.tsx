"use client";
import { isDarnaPage as usesDarna } from "@/lib/darna-pages";
import Link from "next/link";
import { usePathname } from "next/navigation";

const footerColumns: {
  title: string;
  links: { label: string; href: string; external?: boolean }[];
}[] = [
  {
    title: "Products",
    links: [
      { label: "Download Palama Co-Worker", href: "/download" },
      { label: "Palama Browser", href: "/browser" },
      { label: "Pricing", href: "/pricing" },
      { label: "Products Overview", href: "/products" },
    ]
  },
  {
    title: "Use Cases",
    links: [
      { label: "Overview", href: "/use-cases" },
      { label: "For Business", href: "/use-cases#business" },
      { label: "For Developers", href: "/use-cases#developers" },
      { label: "For Personal Use", href: "/use-cases#personal" },
      { label: "AI Agent Skills", href: "/platform/skills" },
      { label: "For Teams", href: "/use-cases#teams" },
      { label: "At Home with Milo", href: "/use-cases#home" },
      { label: "Contact Sales", href: "/contact/sales" },
    ]
  },
  {
    title: "Company",
    links: [
      { label: "About Palama", href: "/company/about" },
      { label: "Creator Program", href: "/creators" },
      { label: "Company Overview", href: "/company" },
      { label: "Contact PalamaLab", href: "/contact" },
      { label: "Newsroom", href: "/news" },
    ]
  },
  {
    title: "More",
    links: [
      { label: "Terms of Use", href: "/legal/terms" },
      { label: "Privacy Policy", href: "/legal/privacy" },
      { label: "Refund Policy", href: "/legal/refund-policy" },
    ]
  }
];

export default function Footer() {
  const pathname = usePathname();
  const light = usesDarna(pathname);
  const ink = light ? "#141827" : "#fff";
  const linkColor = light ? "#51545b" : "rgba(255,255,255,0.62)";
  const divider = light ? "1px solid rgba(20,24,39,0.10)" : "1px solid rgba(255,255,255,0.1)";
  const legalColor = light ? "#61646c" : "rgba(255,255,255,0.55)";

  if (pathname && (pathname.startsWith("/dashboard") || pathname.startsWith("/onboarding") || pathname.startsWith("/auth") || pathname.startsWith("/admin"))) {
    return null;
  }

  return (
      <footer className="palama-footer" style={{ fontFamily: light ? '"Darna Nunito", "Darna Alexandria", sans-serif' : undefined, position: "relative", zIndex: 10, background: light ? "#F7F4EF" : "#000", color: ink, borderTop: divider, paddingTop: 64, paddingBottom: 36, marginTop: "auto" }}>
      <div className="page-container">

        <div className="palama-footer-grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 40, marginBottom: 56 }}>
          {/* Navigation Columns */}
          {footerColumns.map((col) => (
            <div key={col.title}>
              <h4 style={{ fontSize: light ? "1.1rem" : "0.95rem", fontWeight: light ? 850 : 600, marginBottom: 18 }}>{col.title}</h4>
              <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 12 }}>
                {col.links.map((link) => (
                  <li key={link.label}>
                    {link.external ? (
                      <a
                        href={link.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ color: linkColor, fontSize: "0.9rem", textDecoration: "none", transition: "color 0.2s", display: "inline-block", padding: "2px 0" }}
                        onMouseEnter={(e) => (e.currentTarget.style.color = ink)}
                        onMouseLeave={(e) => (e.currentTarget.style.color = linkColor)}
                      >
                        {link.label}
                      </a>
                    ) : (
                      <Link
                        href={link.href}
                        style={{ color: linkColor, fontSize: "0.9rem", textDecoration: "none", transition: "color 0.2s", display: "inline-block", padding: "2px 0" }}
                        onMouseEnter={(e) => (e.currentTarget.style.color = ink)}
                        onMouseLeave={(e) => (e.currentTarget.style.color = linkColor)}
                      >
                        {link.href === "/creators" && link.label === "Creator Program" ? (
                          <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                            <span>Creator</span>
                            <span style={{ color: light ? "#b63e0a" : "#ff6b2b", fontWeight: 600 }}>Program</span>
                          </span>
                        ) : (
                          link.label
                        )}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Bottom Legal Bar */}
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", borderTop: divider, paddingTop: 28, gap: 16 }}>
          <div style={{ fontSize: "0.84rem", color: light ? legalColor : "rgba(255,255,255,0.5)" }}>
            © {new Date().getFullYear()} Palama. All rights reserved.
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 20 }}>
            <Link href="/legal/privacy" style={{ fontSize: "0.84rem", color: legalColor, textDecoration: "none" }}>
              Privacy Policy
            </Link>
            <Link href="/legal/terms" style={{ fontSize: "0.84rem", color: legalColor, textDecoration: "none" }}>
              Terms of Use
            </Link>
            <Link href="/legal/refund-policy" style={{ fontSize: "0.84rem", color: legalColor, textDecoration: "none" }}>
              Refund Policy
            </Link>
            <Link href="/support/status" style={{ fontSize: "0.84rem", color: legalColor, textDecoration: "none" }}>
              Status
            </Link>
          </div>
        </div>

        <div className="palama-footer-wordmark" style={{ width: "100%", display: "flex", justifyContent: "center", overflow: "hidden", borderTop: light ? divider : "1px solid rgba(255,255,255,0.08)", marginTop: 30, paddingTop: 36 }}>
          <Link href="/" aria-label="Palama home" style={{ textDecoration: "none", display: "inline-block", width: "100%", textAlign: "center" }}>
            {light ? <img src="/brand/darna.svg" alt="PalamaLab" style={{ width: "100%", height: "auto" }} /> :
            <span style={{ fontFamily: "'Trebuchet MS', 'Inter', sans-serif", fontSize: "clamp(54px, 21vw, 340px)", fontWeight: 900, letterSpacing: "-0.07em", backgroundImage: light ? "none" : "linear-gradient(to bottom, #4a4a50 0%, #1a1a20 100%)", backgroundClip: "text", WebkitBackgroundClip: "text", WebkitTextFillColor: light ? "initial" : "transparent", color: light ? "#141827" : "#fff", lineHeight: 0.85, display: "block", width: "100%" }}>
              Palama
            </span>}
          </Link>
        </div>

      </div>

      <style jsx>{`
        @media (max-width: 640px) {
          .palama-footer {
            padding-top: 48px !important;
            padding-bottom: 28px !important;
          }
          .palama-footer-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
            gap: 28px 18px !important;
            margin-bottom: 40px !important;
          }
        }
      `}</style>
    </footer>
  );
}
