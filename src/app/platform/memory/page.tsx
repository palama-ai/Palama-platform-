import Content from "./Content";
import { sitePageMetadata } from "@/lib/site-metadata";

export const metadata = sitePageMetadata({ title: "Palama Memory and Context", description: "Explore the Palama page about memory and context across agent sessions.", path: "/platform/memory" });

export default function MemoryPage() {
  return <Content />;
}
