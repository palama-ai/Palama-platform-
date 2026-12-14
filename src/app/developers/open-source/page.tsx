import Content from "./Content";
import { sitePageMetadata } from "@/lib/site-metadata";

export const metadata = sitePageMetadata({ title: "Palama Open Source", description: "Explore the Palama open-source page for community tools and extensions in the Palama ecosystem.", path: "/developers/open-source" });

export default function OpenSourcePage() {
  return <Content />;
}
