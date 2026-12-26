import type { Metadata } from "next";
import Content from "./Content";
import { sitePageMetadata } from "@/lib/site-metadata";

export const metadata: Metadata = sitePageMetadata({ title: "Developer Forum | Debugging AI Desktop Automation", description: "Troubleshoot misplaced clicks, repeated actions and missing exports in Palama Co-Worker. Use the example bug report to share reproducible steps.", path: "/developers/forum" });

export default function DeveloperCommunityPage() {
  return <Content />;
}
