import Content from "./Content";
import { sitePageMetadata } from "@/lib/site-metadata";

export const metadata = sitePageMetadata({ title: "Tools and Integrations on Palama", description: "Learn how the Palama platform page presents connections to software, services, and local applications.", path: "/platform/tools" });

export default function ToolsPage() {
  return <Content />;
}
