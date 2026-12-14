import VoiceAdvisorClient from "../_components/VoiceAdvisorClient";
import { sitePageMetadata } from "@/lib/site-metadata";

export const metadata = sitePageMetadata({
  title: "Contact Sales — PalamaLab",
  description:
    "Live AI voice consultant for Palama enterprise rollouts, security architecture, Palama Co-Worker, and Palama Browser.",
  path: "/contact/sales",
});

export default function ContactSalesPage() {
  return <VoiceAdvisorClient variant="sales" />;
}
