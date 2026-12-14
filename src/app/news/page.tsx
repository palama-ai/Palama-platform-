import NewsClient from "./NewsClient";
import { sitePageMetadata } from "@/lib/site-metadata";

export const metadata = sitePageMetadata({ title: "PalamaLab News and Updates", description: "Company news, product updates, and press coverage from PalamaLab and Palama.", path: "/news" });

export default function NewsPage() {
  return <NewsClient />;
}
