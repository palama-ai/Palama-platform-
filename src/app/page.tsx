import type { Metadata } from "next";
import PalamaHero from "./components/ui/PalamaHero";
import HomeShowcaseSections from "./components/ui/HomeShowcaseSections";

export const metadata: Metadata = {
  title: "Palama | AI desktop assistant and browser automation for Windows",
  description: "Palamalab creates AI software for desktop and browser workflow automation. Palama brings browser, app, terminal, and file tasks into one workspace on Windows.",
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
