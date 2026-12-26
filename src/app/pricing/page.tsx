import PricingClient from "./PricingClient";
import { PLANS } from "@/lib/plans";
import { NEW_PAID_SUBSCRIPTIONS_PAUSED } from "@/lib/subscription-pause";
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
  const initialPlans = PLANS.map((plan) => ({
    key: plan.key,
    name: plan.name,
    tagline: plan.tagline,
    is_paid: plan.isPaid,
    badge: plan.badge || null,
    features: plan.features,
    usage_multiplier: Math.round((plan.weeklyBudgetUSD / PLANS[0].weeklyBudgetUSD) * 100) / 100,
    pricing: plan.pricing.map((pricing) => ({
      cycle: pricing.cycle,
      amount_usd: pricing.amountUSD,
      period_label: pricing.periodLabel,
      note: pricing.note || null,
      available: !plan.isPaid || !NEW_PAID_SUBSCRIPTIONS_PAUSED,
    })),
  }));

  return <PricingClient initialPlans={initialPlans} />;
}
