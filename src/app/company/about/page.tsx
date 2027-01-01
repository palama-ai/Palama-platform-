import Company from "../Company";
import { sitePageMetadata } from "@/lib/site-metadata";

export const metadata = sitePageMetadata({
  title: "About Palama — The Story Behind PalamaLab",
  description:
    "How PalamaLab evolved from Palama Persona at Ventures Adventure 2026 into Palama Co-Worker and Palama Browser.",
  path: "/company/about",
  image: "/news/aui-ventures-2026.jpg",
});

export default function AboutPalamaPage() {
  return <Company about />;
}
