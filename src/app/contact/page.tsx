import type { Metadata } from "next";
import VoiceAdvisorClient from "./_components/VoiceAdvisorClient";

export const metadata: Metadata = {
  title: "Contact Advisor — Voice AI Consultation | Palama",
  description:
    "Speak directly with Palama's live AI voice advisor about architecture, Palama Co-Worker, Palama Browser, and team deployments.",
};

export default function ContactPage() {
  return <VoiceAdvisorClient variant="contact" />;
}
