import CreatorProgramClient from "./CreatorProgramClient";
import { sitePageMetadata } from "@/lib/site-metadata";

export const metadata = sitePageMetadata({
  title: "Palama Creator Program — Share Real Workflows",
  description: "Join the Palama Creator Program and showcase real desktop and browser AI workflows.",
  path: "/creators",
});

export default function CreatorsPage() {
  return <CreatorProgramClient />;
}
