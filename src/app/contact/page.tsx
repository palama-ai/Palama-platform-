import VoiceAdvisorClient from "./_components/VoiceAdvisorClient";
import { sitePageMetadata } from "@/lib/site-metadata";

export const metadata = sitePageMetadata({
  title: "Contact PalamaLab",
  description:
    "Write to the PalamaLab team or speak with our AI voice advisor about products, support and partnerships.",
  path: "/contact",
});

export default function ContactPage() {
  return <VoiceAdvisorClient variant="contact" voiceAvailable={Boolean(process.env.DEEPGRAM_API_KEY?.trim())} />;
}
