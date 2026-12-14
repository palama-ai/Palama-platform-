import BrowserShowcaseClient from "./BrowserShowcaseClient";
import { sitePageMetadata } from "@/lib/site-metadata";

export const metadata = sitePageMetadata({
  title: "Palama Browser — Built-in AI Browser for Windows",
  description:
    "Chromium-based desktop browser with an embedded AI Assistant side panel, structured Markdown tables, inline Co-Worker connectors, and unified Palama quota.",
  path: "/browser",
  image: "/browser/browser-hero-bg.webp",
  openGraphTitle: "Palama Browser — Browse less. Finish the work.",
});

export default function BrowserPage() {
  return <BrowserShowcaseClient />;
}
