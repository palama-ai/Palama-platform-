import Content from "./Content";
import { sitePageMetadata } from "@/lib/site-metadata";

export const metadata = sitePageMetadata({ title: "AI Agent Skills and Tools", description: "See how AI agent skills work with tools such as GitHub, databases and the terminal, with an example of a code review workflow.", path: "/platform/skills" });

export default function SkillsPage() {
  return <Content />;
}
