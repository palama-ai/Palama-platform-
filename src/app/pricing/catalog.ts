import { ACCESS_WEEKLY_BUDGET_USD, PLANS } from "@/lib/plans";
import { NEW_PAID_SUBSCRIPTIONS_PAUSED } from "@/lib/subscription-pause";

// Serialize only the public plan details for both the App Router and translated static pages.
export function pricingCatalog() {
  return PLANS.map(plan => ({
    key: plan.key,
    name: plan.name,
    is_paid: plan.isPaid,
    badge: plan.badge ?? null,
    usage_multiplier: Math.round((plan.weeklyBudgetUSD / ACCESS_WEEKLY_BUDGET_USD) * 100) / 100,
    pricing: plan.pricing.map(price => ({
      cycle: price.cycle,
      amount_usd: price.amountUSD,
      available: !plan.isPaid || !NEW_PAID_SUBSCRIPTIONS_PAUSED,
    })),
  }));
}

export type PublicPlan = ReturnType<typeof pricingCatalog>[number];
