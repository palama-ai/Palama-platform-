import Content from "./Content";
import { sitePageMetadata } from "@/lib/site-metadata";

export const metadata = sitePageMetadata({ title: "Skills and Capabilities on Palama", description: "Explore the skills and capabilities described for Palama, including tools for interacting with software and services.", path: "/platform/skills" });

export default function SkillsPage() {
  return <Content />;
}
