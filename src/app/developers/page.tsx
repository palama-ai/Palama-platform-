import DevelopersContent from "./DevelopersContent";
import { sitePageMetadata } from "@/lib/site-metadata";

export const metadata = sitePageMetadata({ title: "Palama for Developers", description: "Explore Palama developer resources, including documentation, API references, SDKs, and agent framework pages.", path: "/developers" });

export default function DevelopersPage() {
  return <DevelopersContent />;
}
