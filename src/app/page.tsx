import LabHome, { homeCopy } from "@/lib/LabHome";
import { sitePageMetadata } from "@/lib/site-metadata";

export const metadata = {
  ...sitePageMetadata({
    title: homeCopy.en.title,
    description: homeCopy.en.intro,
    image: "/brand/marrakech.webp",
    path: "/",
  }),
  verification: {
    other: {
      "business-profile-verification": "E75kioD0Gp9iLkjh-P5ikyKhrTVc6_2Xea7N17m7S9k",
    },
  },
};

export default function Home() {
  return <LabHome lang="en" />;
}
