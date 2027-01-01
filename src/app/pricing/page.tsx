import PricingClient from "./PricingClient";
import { pricingCatalog } from "./catalog";
import { sitePageMetadata } from "@/lib/site-metadata";

export const metadata = sitePageMetadata({
  title: "Palama Pricing and Plans",
  description:
    "Compare free Palama Access with Flow and Prime for Windows desktop automation and AI browsing. See prices, billing options and weekly usage limits.",
  path: "/pricing",
});

/**
 * The catalog is rendered on the server so the page is complete for visitors
 * who are not signed in; the client replaces it with live availability once
 * /api/billing/status answers.
 */
export default function PricingPage() {
  return <PricingClient initialPlans={pricingCatalog()} />;
}
