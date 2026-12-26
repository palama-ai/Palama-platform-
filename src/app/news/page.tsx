import NewsClient from "./NewsClient";
import { sitePageMetadata } from "@/lib/site-metadata";

export const metadata = sitePageMetadata({
  title: "Newsroom | Product Updates and Press Coverage",
  description: "Read the story behind Palama Co-Worker, follow product announcements and find press coverage of PalamaLab in Morocco.",
  image: "/news/aui-ventures-2026.jpg",
  path: "/news",
});

export default function NewsPage() {
  return <NewsClient />;
}
