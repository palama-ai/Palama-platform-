import PlatformContent from "./PlatformContent";
import { sitePageMetadata } from "@/lib/site-metadata";

export const metadata = sitePageMetadata({ title: "Palama Platform Overview", description: "Learn about the Palama platform overview and the models, skills, tools, and memory sections described on the site.", path: "/platform" });

export default function PlatformPage() {
  return <PlatformContent />;
}
