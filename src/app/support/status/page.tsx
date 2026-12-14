import type { Metadata } from "next";
import Content from "./Content";
import { sitePageMetadata } from "@/lib/site-metadata";

export const metadata: Metadata = sitePageMetadata({ title: "Palama System Status", description: "View the Palama API status page and service availability information.", path: "/support/status" });

export default function SystemStatusPage() {
  return <Content />;
}
