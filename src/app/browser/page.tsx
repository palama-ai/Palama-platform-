import type { Metadata } from "next";
import BrowserShowcaseClient from "./BrowserShowcaseClient";

export const metadata: Metadata = {
  title: "Palama Browser — Built-in AI Browser for Windows",
  description:
    "Chromium-based desktop browser with an embedded AI Assistant side panel, structured Markdown tables, inline Co-Worker connectors, and unified Palama quota.",
  openGraph: {
    title: "Palama Browser — Browse less. Finish the work.",
    description:
      "Search the web or delegate tasks in the side drawer with live Co-Worker handoff, structured answers, and unified account sync.",
    images: ["/browser/browser-hero-bg.webp"],
  },
};

export default function BrowserPage() {
  return <BrowserShowcaseClient />;
}
