import Content from "./Content";
import { sitePageMetadata } from "@/lib/site-metadata";

export const metadata = sitePageMetadata({ title: "Palama Agent Framework", description: "Explore the Palama agent framework page and its tools and capabilities for developers.", path: "/developers/agents" });

export default function AgentFrameworkPage() {
  return <Content />;
}
