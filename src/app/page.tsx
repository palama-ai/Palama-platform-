"use client";
import PalamaHero from "./components/ui/PalamaHero";
import HomeShowcaseSections from "./components/ui/HomeShowcaseSections";

export default function Home() {
  return (
    <div style={{ position: "relative", width: "100%", overflowX: "hidden" }}>
      {/* 01 — HERO (Unchanged) */}
      <PalamaHero />

      {/* 02 — OBSIDIAN CORE & BENTO SHOWCASE (UseCaseVideos removed) */}
      <HomeShowcaseSections />
    </div>
  );
}
