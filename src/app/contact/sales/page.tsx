import type { Metadata } from "next";
import VoiceAdvisorClient from "../_components/VoiceAdvisorClient";

export const metadata: Metadata = {
  title: "Contact Sales & AI Advisor | Palama",
  description:
    "Live AI voice consultant for Palama enterprise rollouts, security architecture, Palama Co-Worker, and Palama Browser.",
};

export default function ContactSalesPage() {
  return <VoiceAdvisorClient variant="sales" />;
}
