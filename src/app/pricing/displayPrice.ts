import type { PublicPlan as PlanDto } from "./catalog";

export type Cycle = "monthly" | "annual";

const dollar = (amount: number) => "$" + (Number.isInteger(amount) ? amount : amount.toFixed(2));

// A comparison remains useful while a plan is paused. Only the exact selected
// price may start checkout, even if another cycle happens to be available.
export function displayPrice(plan: PlanDto, cycle: Cycle) {
  const monthly = plan.pricing.find(price => price.cycle === "monthly");
  const selected = plan.is_paid ? plan.pricing.find(price => price.cycle === cycle) : monthly;
  const annual = cycle === "annual" && plan.is_paid;
  const amount = selected?.amount_usd;
  if (amount == null || !Number.isFinite(amount) || amount < 0) {
    return { available: false, monthly: null, total: null, saved: null };
  }
  return {
    available: Boolean(selected?.available),
    monthly: dollar(annual ? amount / 12 : amount),
    total: annual ? dollar(amount) : null,
    saved: annual && monthly && Number.isFinite(monthly.amount_usd) && monthly.amount_usd * 12 > amount
      ? dollar(monthly.amount_usd * 12 - amount) : null,
  };
}
