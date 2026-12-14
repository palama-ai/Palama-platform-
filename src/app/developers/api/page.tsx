import Content from "./Content";
import { sitePageMetadata } from "@/lib/site-metadata";

export const metadata = sitePageMetadata({ title: "Palama API Reference", description: "View the Palama Platform API reference page and its endpoint documentation overview.", path: "/developers/api" });

export default function ApiReferencePage() {
  return <Content />;
}
