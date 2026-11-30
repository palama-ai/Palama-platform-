import type { Metadata } from "next";
import CreatorProgramClient from "./CreatorProgramClient";

export const metadata: Metadata = {
  title: "Palama Creator Program | Show Real Desktop Execution",
  description:
    "Join the Palama Creator Program. Get full Palama Pro access, personal referral attribution, and recurring affiliate commissions by showing real AI workflows.",
};

export default function CreatorsPage() {
  return <CreatorProgramClient />;
}
