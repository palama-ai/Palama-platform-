import CreatorProgramClient from "./CreatorProgramClient";
import { sitePageMetadata } from "@/lib/site-metadata";

export const metadata = sitePageMetadata({
  title: "Palama Creator Program — Share Real Workflows",
  description: "Apply to the Palama Creator Program to share AI desktop and browser tutorials. Learn who can join, how to apply and how creator performance is measured.",
  path: "/creators",
});

export default function CreatorsPage() {
  return <CreatorProgramClient />;
}
