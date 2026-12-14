import type { Metadata } from "next";
import Content from "./Content";
import { sitePageMetadata } from "@/lib/site-metadata";

export const metadata: Metadata = sitePageMetadata({ title: "Palama Developer Community", description: "Explore community information and developer discussion resources for the Palama platform.", path: "/developers/forum" });

export default function DeveloperCommunityPage() {
  return <Content />;
}
