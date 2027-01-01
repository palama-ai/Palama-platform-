"use client";
import { isDarnaPage as usesDarna } from "@/lib/darna-pages";

import Link from "next/link";
import { usePathname } from "next/navigation";

const labels: Record<string, string> = {
  "/company": "Company",
  "/company/about": "About",
  "/contact": "Contact",
  "/contact/sales": "Sales",
  "/news": "News",
  "/developers": "Developers",
  "/developers/agents": "Agent Framework",
  "/developers/api": "API Reference",
  "/developers/docs": "Documentation",
  "/developers/forum": "Community Forum",
  "/developers/open-source": "Open Source",
  "/developers/sdk": "SDKs",
  "/legal": "Legal",
  "/legal/terms": "Terms of Use",
  "/legal/refund-policy": "Refund Policy",
  "/legal/privacy": "Privacy Policy",
  "/legal/brand": "Brand Guidelines",
  "/support": "Support",
  "/support/status": "System Status",
  "/platform": "Platform",
  "/platform/dashboard": "API Dashboard",
  "/platform/memory": "Memory & Context",
  "/platform/models": "Models",
  "/platform/skills": "Skills",
  "/platform/tools": "Tools",
  "/platform/profile": "Profile",
};

function labelFor(path: string) {
  if (labels[path]) return labels[path];
  if (path.startsWith("/news/")) return "News article";
  return path.split("/").filter(Boolean).at(-1)?.replace(/-/g, " ") ?? "";
}

export default function RouteBreadcrumbs() {
  const pathname = usePathname();
  const routePath = pathname ?? "/";
  const light = usesDarna(routePath);
  const segments = routePath.split("/").filter(Boolean);

  if (segments.length < 2 || ["/admin", "/auth", "/dashboard", "/onboarding", "/report", "/platform/profile"].some((prefix) => routePath.startsWith(prefix))) {
    return null;
  }

  const pathSegments = routePath.startsWith("/legal/") || routePath === "/support/status"
    ? [routePath]
    : segments.map((segment, index) => `/${segments.slice(0, index + 1).join("/")}`);
  const crumbs = [{ label: "PalamaLab", href: "/" }];
  for (const currentPath of pathSegments) {
    crumbs.push({ label: labelFor(currentPath), href: currentPath });
  }

  const structuredData = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map((crumb, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: crumb.label,
      item: crumb.href === "/" ? "https://www.palamalab.com" : `https://www.palamalab.com${crumb.href}`,
    })),
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }} />
      <nav
        aria-label="Breadcrumb"
        style={{
          position: "absolute",
          top: "calc(var(--nav-height) + 8px)",
          left: 0,
          right: 0,
          zIndex: 20,
          width: "100%",
          maxWidth: 1280,
          margin: "0 auto",
          padding: "0 24px",
          boxSizing: "border-box",
          pointerEvents: "none",
        }}
      >
        <ol style={{ display: "flex", alignItems: "center", gap: 8, listStyle: "none", padding: 0, margin: 0, color: light ? "#53586b" : "rgba(255,255,255,.48)", fontSize: 12, lineHeight: 1.4 }}>
          {crumbs.map((crumb, index) => {
            const isCurrent = index === crumbs.length - 1;
            return (
              <li key={crumb.href} style={{ display: "inline-flex", alignItems: "center", gap: 8, minWidth: 0 }}>
                {index > 0 && <span aria-hidden="true">/</span>}
                {isCurrent ? (
                  <span aria-current="page" style={{ color: light ? "#141827" : "rgba(255,255,255,.72)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: "min(52vw, 340px)" }}>{crumb.label}</span>
                ) : (
                  <Link href={crumb.href} style={{ color: "inherit", textDecoration: "none", pointerEvents: "auto" }}>{crumb.label}</Link>
                )}
              </li>
            );
          })}
        </ol>
      </nav>
    </>
  );
}
