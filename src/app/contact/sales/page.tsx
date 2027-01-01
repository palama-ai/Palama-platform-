import VoiceAdvisorClient from "../_components/VoiceAdvisorClient";
import { sitePageMetadata } from "@/lib/site-metadata";

export const metadata = sitePageMetadata({
  title: "Contact Sales — PalamaLab",
  description:
    "Contact the PalamaLab sales team about using Palama Co-Worker and Palama Browser across your organization.",
  path: "/contact/sales",
});

export default function ContactSalesPage() {
  return <VoiceAdvisorClient variant="sales" voiceAvailable={Boolean(process.env.DEEPGRAM_API_KEY?.trim())} />;
}
