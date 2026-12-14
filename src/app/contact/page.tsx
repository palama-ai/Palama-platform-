import VoiceAdvisorClient from "./_components/VoiceAdvisorClient";
import { sitePageMetadata } from "@/lib/site-metadata";

export const metadata = sitePageMetadata({
  title: "Contact PalamaLab — AI Voice Consultation",
  description:
    "Speak directly with Palama's live AI voice advisor about architecture, Palama Co-Worker, Palama Browser, and team deployments.",
  path: "/contact",
});

/** Dedicated pure-voice AI advisor contact experience. */
export default function ContactPage() {
  return <VoiceAdvisorClient variant="contact" />;
}
