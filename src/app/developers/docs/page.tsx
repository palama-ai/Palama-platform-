import Content from "./Content";
import { sitePageMetadata } from "@/lib/site-metadata";

export const metadata = sitePageMetadata({ title: "Palama Developer Documentation", description: "Read the Palama developer documentation overview for the platform, API, and SDK resources.", path: "/developers/docs" });

export default function DeveloperDocsPage() {
  return <Content />;
}
