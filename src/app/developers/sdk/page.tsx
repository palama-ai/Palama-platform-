import Content from "./Content";
import { sitePageMetadata } from "@/lib/site-metadata";

export const metadata = sitePageMetadata({ title: "Palama SDKs", description: "Explore the Palama SDK page and the listed client libraries for Python, Node.js, Go, and Rust.", path: "/developers/sdk" });

export default function SdkPage() {
  return <Content />;
}
