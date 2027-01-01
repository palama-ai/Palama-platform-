import { sitePageMetadata } from "@/lib/site-metadata";
import Preview from "./Preview";

export const metadata = {
  ...sitePageMetadata({
    title: "Milo — Your personal AI assistant",
    path: "/milo",
    image: "/brand/milo-darna-tea.webp",
    description: "Meet Milo, a personal assistant from PalamaLab. Explore how Milo helps you find important emails and plan your day.",
  }),
  robots: { index: false, follow: false },
};

export default function MiloPage() {
  return <Preview />;
}
