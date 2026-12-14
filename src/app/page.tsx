import PalamaHero from "./components/ui/PalamaHero";
import HomeShowcaseSections from "./components/ui/HomeShowcaseSections";
import { sitePageMetadata } from "@/lib/site-metadata";

export const metadata = {
  ...sitePageMetadata({
    title: "Palama — AI desktop assistant and browser automation for Windows",
    description: "PalamaLab builds AI software for desktop and browser workflows. Palama brings browser, app, terminal, and file tasks into one Windows workspace.",
    path: "/",
  }),
  verification: {
    other: {
      "business-profile-verification": "E75kioD0Gp9iLkjh-P5ikyKhrTVc6_2Xea7N17m7S9k",
    },
  },
};

export default function Home() {
  return (
    <div style={{ position: "relative", width: "100%", overflowX: "hidden" }}>
      <PalamaHero />
      <HomeShowcaseSections />
    </div>
  );
}
