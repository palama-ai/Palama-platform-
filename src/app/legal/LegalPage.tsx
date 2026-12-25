import Link from "next/link";

type Section = { title: string; paragraphs: string[]; bullets?: string[] };

export function LegalPage({
  eyebrow,
  title,
  intro,
  sections,
  direction = "ltr",
  effectiveDate = "Effective date: December 13, 2026",
}: {
  eyebrow: string;
  title: string;
  intro: string;
  sections: Section[];
  direction?: "ltr" | "rtl";
  effectiveDate?: string;
}) {
  return (
    <div dir={direction} lang={direction === "rtl" ? "ar" : "en"} style={{ minHeight: "100vh", paddingTop: "calc(var(--nav-height) + 64px)", paddingBottom: 96 }}>
      <header className="page-container" style={{ maxWidth: 900, marginBottom: 48 }}>
        <p style={{ color: "#8caeff", fontSize: 13, letterSpacing: ".12em", textTransform: "uppercase" }}>{eyebrow}</p>
        <h1 style={{ fontSize: "clamp(2.5rem, 6vw, 4.5rem)", margin: "16px 0" }}>{title}</h1>
        <p style={{ color: "#aaa", fontSize: 18, lineHeight: 1.7, maxWidth: 720 }}>{intro}</p>
        <p style={{ color: "#777", fontSize: 13, marginTop: 24 }}>{effectiveDate}</p>
        <nav aria-label="Legal documents" style={{ display: "flex", flexWrap: "wrap", gap: 20, marginTop: 20 }}>
          <Link href="/legal/terms" style={{ color: "#9db8ff" }}>{direction === "rtl" ? "شروط الاستخدام" : "Terms of Use"}</Link>
          <Link href="/legal/privacy" style={{ color: "#9db8ff" }}>{direction === "rtl" ? "سياسة الخصوصية" : "Privacy Policy"}</Link>
          <Link href="/legal/refund-policy" style={{ color: "#9db8ff" }}>{direction === "rtl" ? "سياسة الاسترجاع" : "Refund Policy"}</Link>
        </nav>
      </header>
      <main className="page-container" style={{ maxWidth: 900 }}>
        {sections.map((section, index) => (
          <section key={section.title} id={`section-${index + 1}`} style={{ padding: "28px 0", borderTop: "1px solid #242424", scrollMarginTop: 100 }}>
            <h2 style={{ fontSize: 22, margin: "0 0 14px" }}>{section.title}</h2>
            {section.paragraphs.map((paragraph, i) => <p key={i} style={{ color: "#b5b5b5", lineHeight: 1.8, margin: "10px 0" }}>{paragraph}</p>)}
            {section.bullets && <ul style={{ color: "#b5b5b5", lineHeight: 1.8, paddingInlineStart: 24 }}>{section.bullets.map(item => <li key={item}>{item}</li>)}</ul>}
          </section>
        ))}
        <p style={{ color: "#aaa", lineHeight: 1.8, borderTop: "1px solid #242424", paddingTop: 24 }}>
          {direction === "rtl" ? "للاستفسارات أو طلبات الاسترجاع، راسلونا على" : "Questions or requests? Contact"} <a href="mailto:office@palamalab.com" style={{ color: "#9db8ff" }}>office@palamalab.com</a>.
        </p>
      </main>
    </div>
  );
}
