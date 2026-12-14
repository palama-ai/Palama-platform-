import type { Metadata } from "next";
import Content from "./Content";
import { sitePageMetadata } from "@/lib/site-metadata";

export const metadata: Metadata = sitePageMetadata({ title: "Palama Brand Guidelines", description: "Guidance for using the Palama name, logo, and brand assets.", path: "/legal/brand" });

export default function BrandGuidelinesPage() {
  return <Content />;
}
