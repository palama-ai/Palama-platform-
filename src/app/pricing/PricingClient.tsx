"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import CancelSubscription from "./CancelSubscription";
import { NEW_PAID_SUBSCRIPTIONS_PAUSED, SUBSCRIPTION_PAUSE_MESSAGE } from "@/lib/subscription-pause";
import Answer from "../components/ui/Answer";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Check, Loader2, ShieldCheck, Sparkles } from "lucide-react";

type Cycle = "monthly" | "quarterly" | "annual" | "lifetime";

type PlanPricingDto = {
  cycle: Cycle;
  amount_usd: number;
  period_label: string;
  note: string | null;
  available: boolean;
};

type PlanDto = {
  key: string;
  name: string;
  tagline: string;
  is_paid: boolean;
  badge: string | null;
  features: string[];
  pricing: PlanPricingDto[];
  usage_multiplier: number;
};

type CheckoutPlanDto = Partial<Record<Cycle, { planId: string; hostedUrl: string | null }>>;

type CheckoutConfig = {
  provider?: "freemius" | "paddle";
  configured: boolean;
  embedded: boolean;
  productId: string | null;
  publicKey: string | null;
  clientToken?: string | null;
  environment?: "sandbox" | "production" | null;
  portalUrl: string | null;
  plans: Record<string, CheckoutPlanDto>;
};

type StatusDto = {
  plan: {
    key: string;
    name: string;
    is_paid: boolean;
    active: boolean;
    status: string;
    current_period_end: string | null;
    account_email: string | null;
    subscription_id: string | null;
    auto_renew: boolean | null;
    cancel_at_period_end: boolean;
    cycle: string | null;
    usage_multiplier: number;
  };
  quota: {
    used_percent: number;
    remaining_percent: number;
    is_exceeded: boolean;
    unknown: boolean;
    resets_at: string;
  };
  plans: PlanDto[];
  checkout: CheckoutConfig;
};

type CheckoutDto = {
  provider?: "freemius" | "paddle";
  upgrade?: boolean;
  plan: string;
  cycle: Cycle;
  plan_id: string;
  hosted_url: string | null;
  email: string | null;
  claim_token: string | null;
};

const FREEMIUS_SDK_URL = "https://checkout.freemius.com/js/v1/";
const PADDLE_SDK_URL = "https://cdn.paddle.com/paddle/v2/paddle.js";

type PaddleEvent = { name?: string };
type PaddleBrowser = {
  Environment?: { set: (environment: "sandbox") => void };
  Initialize: (options: { token: string; eventCallback?: (event: PaddleEvent) => void }) => void;
  Checkout: {
    open: (options: {
      items: Array<{ priceId: string; quantity: number }>;
      customer?: { email: string };
      customData: Record<string, string>;
      settings: { displayMode: "overlay"; theme: "dark"; locale: "en" };
    }) => void;
  };
};

declare global {
  interface Window { Paddle?: PaddleBrowser }
}

let sdkPromise: Promise<boolean> | null = null;
let paddlePromise: Promise<boolean> | null = null;
let paddleInitializedToken: string | null = null;
let paddleCompleted: (() => void) | null = null;

function loadFreemiusSdk(): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  const existing = (window as any).FS?.Checkout;
  if (existing) return Promise.resolve(true);
  if (sdkPromise) return sdkPromise;

  sdkPromise = new Promise<boolean>((resolve) => {
    const script = document.createElement("script");
    script.src = FREEMIUS_SDK_URL;
    script.async = true;
    script.onload = () => resolve(Boolean((window as any).FS?.Checkout));
    script.onerror = () => resolve(false);
    document.head.appendChild(script);
    setTimeout(() => resolve(Boolean((window as any).FS?.Checkout)), 8000);
  });
  return sdkPromise;
}

function loadPaddleSdk(
  token: string,
  environment: "sandbox" | "production" | null | undefined,
  onCompleted: () => void
): Promise<boolean> {
  if (typeof window === "undefined" || !token) return Promise.resolve(false);
  paddleCompleted = onCompleted;
  if (window.Paddle && paddleInitializedToken === token) return Promise.resolve(true);
  if (paddlePromise) return paddlePromise;

  paddlePromise = new Promise<boolean>((resolve) => {
    const initialize = () => {
      if (!window.Paddle) return false;
      try {
        if (environment === "sandbox") window.Paddle.Environment?.set("sandbox");
        window.Paddle.Initialize({
          token,
          eventCallback: (event) => {
            if (event?.name === "checkout.completed") paddleCompleted?.();
          },
        });
        paddleInitializedToken = token;
        return true;
      } catch {
        return false;
      }
    };

    if (window.Paddle) {
      resolve(initialize());
      return;
    }
    let script = document.querySelector<HTMLScriptElement>(`script[src="${PADDLE_SDK_URL}"]`);
    if (!script) {
      script = document.createElement("script");
      script.src = PADDLE_SDK_URL;
      script.async = true;
      document.head.appendChild(script);
    }
    script.addEventListener("load", () => resolve(initialize()), { once: true });
    script.addEventListener("error", () => resolve(false), { once: true });
    setTimeout(() => resolve(initialize()), 8000);
  }).finally(() => {
    paddlePromise = null;
  });
  return paddlePromise;
}

/** Billing cycles the user may pick for this plan (unavailable ones are hidden). */
export function cycleOptionsFor(plan: PlanDto): PlanPricingDto[] {
  return plan.pricing.filter((p) => p.available || !plan.is_paid);
}

export function activeCycleFor(plan: PlanDto, selected?: Cycle | null): Cycle {
  const options = cycleOptionsFor(plan);
  if (selected && options.some((p) => p.cycle === selected)) return selected;
  return options[0]?.cycle ?? "monthly";
}

/**
 * Pricing shown for the selected cycle.
 *
 * NEVER undefined: when billing price ids are not configured yet, every
 * cycle comes back `available: false` and the option list is empty — falling
 * back to the first display price keeps the card rendering while the buy
 * button stays disabled. (This was a crash: `priceLabel(plan, undefined)`.)
 */
export function resolveActivePricing(
  plan: PlanDto,
  selected?: Cycle | null
): PlanPricingDto | null {
  const activeCycle = activeCycleFor(plan, selected);
  const options = cycleOptionsFor(plan);
  return (
    options.find((p) => p.cycle === activeCycle) || options[0] || plan.pricing[0] || null
  );
}

export function priceLabel(plan: PlanDto, pricing: PlanPricingDto | null | undefined): string {
  const shown = pricing ?? plan.pricing[0];
  if (!plan.is_paid) return "Free";
  if (!shown) return "$—";
  return `$${shown.amount_usd}`;
}

export default function PricingClient({ initialPlans }: { initialPlans: PlanDto[] }) {
  const router = useRouter();
  const [status, setStatus] = useState<StatusDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [signedIn, setSignedIn] = useState(false);
  const [busyPlan, setBusyPlan] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [activating, setActivating] = useState(false);
  const [planCycle, setPlanCycle] = useState<Record<string, Cycle>>({});
  const [cancelRequested, setCancelRequested] = useState(false);
  const [fromDesktop, setFromDesktop] = useState(false);
  const pollRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const refresh = useCallback(async (): Promise<StatusDto | null> => {
    try {
      const res = await fetch("/api/billing/status", { cache: "no-store" });
      if (res.status === 401) {
        setSignedIn(false);
        return null;
      }
      if (!res.ok) return null;
      const data = (await res.json()) as StatusDto;
      setSignedIn(true);
      setStatus(data);
      return data;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    const onReturn = (event: PageTransitionEvent) => {
      if (event.persisted) void refresh();
    };
    window.addEventListener("pageshow", onReturn);
    let cancelled = false;
    (async () => {
      const data = await refresh();
      if (cancelled) return;
      setLoading(false);
      if (!data) setStatus(null);
    })();
    return () => {
      window.removeEventListener("pageshow", onReturn);
      cancelled = true;
      if (pollRef.current) clearTimeout(pollRef.current);
    };
  }, [refresh]);

  useEffect(() => {
    setCancelRequested(new URLSearchParams(window.location.search).get("cancel") === "1");
    setFromDesktop(new URLSearchParams(window.location.search).get("from") === "desktop");
  }, []);

  const plans = status?.plans ?? initialPlans;
  const checkout = status?.checkout ?? null;
  const currentPlan = status?.plan ?? null;
  const paused = NEW_PAID_SUBSCRIPTIONS_PAUSED && !currentPlan?.active;

  const claimAfterPurchase = useCallback(
    async (payload: {
      subscription_id?: string | null;
      license_id?: string | number | null;
      license_key?: string | null;
      claim_token?: string | null;
    }) => {
      try {
        const res = await fetch("/api/billing/claim", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        return res.ok;
      } catch {
        return false;
      }
    },
    []
  );

  const pollForActivation = useCallback(
    (planName: string, planKey: string) => {
      setActivating(true);
      let attempts = 0;
      const tick = async () => {
        attempts += 1;
        const data = await refresh();
        if (data?.plan?.active && data.plan.key === planKey) {
          setActivating(false);
          setNotice({ kind: "ok", text: `${planName} is active. Enjoy your new capacity!` });
          return;
        }
        if (attempts >= 12) {
          setActivating(false);
          setNotice({
            kind: "err",
            text: "Your plan change has not been confirmed yet. If you completed payment, refresh this page shortly.",
          });
          return;
        }
        pollRef.current = setTimeout(tick, 7000);
      };
      void tick();
    },
    [refresh]
  );

  const startCheckout = useCallback(
    async (plan: PlanDto, cycle: Cycle) => {
      if (paused) {
        setNotice({ kind: "err", text: SUBSCRIPTION_PAUSE_MESSAGE });
        return;
      }
      if (!signedIn) {
        setNotice({
          kind: "err",
          text: "Sign in first — your plan is linked to your Palama account.",
        });
        setTimeout(() => {
          const next = `/pricing${fromDesktop ? "?from=desktop" : ""}`;
          window.location.href = `/auth/login?next=${encodeURIComponent(next)}`;
        }, 900);
        return;
      }
      if (!checkout?.configured) {
        setNotice({ kind: "err", text: "Online checkout is not configured yet." });
        return;
      }

      setBusyPlan(plan.key);
      setNotice(null);

      try {
        const res = await fetch("/api/billing/checkout", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ plan: plan.key, cycle }),
        });
        const payload = res.ok ? ((await res.json()) as CheckoutDto) : null;
        if (!res.ok || !payload) {
          const reason = await res.json().catch(() => null);
          const message = reason?.code === "new_subscriptions_paused"
            ? SUBSCRIPTION_PAUSE_MESSAGE
            : res.status === 409
            ? "You already have an active subscription. Use Manage billing to change it."
            : "We couldn’t start checkout. Please try again later or contact office@palamalab.com.";
          setNotice({ kind: "err", text: message });
          return;
        }

        // An upgrade must use the authorized URL, never the public purchase link.
        if (payload.upgrade) {
          if (!payload.hosted_url) throw new Error("Upgrade unavailable");
          window.location.assign(payload.hosted_url);
          return;
        }

        const planEntry = checkout.plans?.[plan.key]?.[cycle];
        const claimToken = payload.claim_token || null;

        if ((checkout.provider || payload.provider) === "paddle") {
          const token = checkout.clientToken;
          const priceId = payload.plan_id || planEntry?.planId;
          if (!token || !priceId) throw new Error("Paddle checkout is not configured");
          const ready = await loadPaddleSdk(token, checkout.environment, () => {
            pollForActivation(plan.name, plan.key);
          });
          if (!ready || !window.Paddle) throw new Error("Paddle checkout did not load");
          window.Paddle.Checkout.open({
            items: [{ priceId, quantity: 1 }],
            ...(payload.email ? { customer: { email: payload.email } } : {}),
            customData: {
              palama_claim_token: claimToken || "",
              palama_plan_key: plan.key,
            },
            settings: { displayMode: "overlay", theme: "dark", locale: "en" },
          });
          setNotice({
            kind: "ok",
            text: `Complete the secure Paddle checkout. Your ${plan.name} access activates after Paddle confirms the subscription.`,
          });
          return;
        }

        // Preferred: embedded Freemius checkout inside this page.
        if (checkout.embedded) {
          const ready = await loadFreemiusSdk();
          const FS = (window as any).FS;
          if (ready && FS?.Checkout?.configure) {
            try {
              const instance = FS.Checkout.configure({
                plugin_id: checkout.productId,
                public_key: checkout.publicKey,
                plan_id: payload.plan_id,
              });
              const options: Record<string, unknown> = {
                user_email: payload.email || undefined,
                currency: "USD",
                billing_cycle: cycle,
                always_show_renewals_amount: true,
              };
              // `success` is the documented completion callback; every other
              // key is harmless if the SDK ignores it.
              options.success = (data: any) => {
                const license = data?.license || data?.purchase?.license || {};
                const subscription = data?.subscription || data?.purchase?.subscription || {};
                void claimAfterPurchase({
                  subscription_id: subscription?.id ? String(subscription.id) : null,
                  license_id: license?.id ?? null,
                  license_key: license?.license_key ?? license?.key ?? null,
                  claim_token: claimToken,
                }).finally(() => pollForActivation(plan.name, plan.key));
              };
              instance.open(options);
              return;
            } catch {
              // Fall through to the hosted page below.
            }
          }
        }

        // Fallback: hosted Freemius checkout (also the desktop path).
        const url = planEntry?.hostedUrl || payload.hosted_url;
        if (url) {
          window.open(url, "_blank", "noopener,noreferrer");
          setNotice({
            kind: "ok",
            text: `Complete your ${plan.name} purchase in the new tab. We activate your plan automatically once the payment is confirmed.`,
          });
          pollForActivation(plan.name, plan.key);
          return;
        }
        setNotice({ kind: "err", text: "Checkout link unavailable. Please try again later." });
      } catch {
        setNotice({ kind: "err", text: "Checkout could not be started. Please try again." });
      } finally {
        setBusyPlan(null);
      }
    },
    [checkout, signedIn, claimAfterPurchase, pollForActivation, fromDesktop, paused]
  );

  return (
    <div style={{ minHeight: "100vh", background: "#000", color: "#ededed", fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" }}>
      <section style={{ padding: "calc(var(--nav-height) + 80px) 24px 24px", textAlign: "center", maxWidth: 780, margin: "0 auto" }}>
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
          <div style={{ color: "#a1a1aa", fontWeight: 600, letterSpacing: "0.12em", textTransform: "uppercase", fontSize: "0.8rem", marginBottom: 18 }}>
            Pricing
          </div>
          <h1 style={{ fontSize: "clamp(2.2rem, 5vw, 3.2rem)", fontWeight: 700, letterSpacing: "-0.03em", margin: "0 0 14px", color: "#fff" }}>
            Palama pricing and plans
          </h1>
          <p style={{ fontSize: "1.05rem", color: "#a1a1aa", margin: 0, lineHeight: 1.65 }}>
            Compare the weekly AI usage included with Access, Flow and Prime.
          </p>
          {paused && !loading && (
            <p role="status" id="subscription-pause" style={{
              margin: "20px auto 0", maxWidth: 600, padding: "14px 20px",
              background: "#211c13", border: "1px solid #49371e", borderRadius: 14,
              color: "#f6d9a7", fontSize: "0.94rem", lineHeight: 1.6,
            }}>
              {SUBSCRIPTION_PAUSE_MESSAGE}
            </p>
          )}
          {fromDesktop && !paused && (
            <p style={{ fontSize: "0.9rem", color: "#71717a", marginTop: 14 }}>
              Your Palama Desktop account is linked — plans purchased here apply to the desktop app automatically.
            </p>
          )}
        </motion.div>
      </section>

      {notice && (
        <div style={{ maxWidth: 1080, margin: "0 auto 8px", padding: "0 20px" }}>
          <div
            role="status"
            style={{
              background: notice.kind === "ok" ? "rgba(34,197,94,0.10)" : "rgba(239,68,68,0.10)",
              border: `1px solid ${notice.kind === "ok" ? "rgba(34,197,94,0.35)" : "rgba(239,68,68,0.35)"}`,
              color: notice.kind === "ok" ? "#86efac" : "#fca5a5",
              borderRadius: 12,
              padding: "12px 16px",
              fontSize: "0.92rem",
              lineHeight: 1.5,
            }}
          >
            {notice.text}
            {activating && (
              <span style={{ display: "inline-flex", alignItems: "center", gap: 8, marginLeft: 10 }}>
                <Loader2 size={14} style={{ animation: "spin 1s linear infinite" }} /> Activating…
              </span>
            )}
          </div>
        </div>
      )}

      {!loading && !signedIn && cancelRequested && (
        <p style={{ textAlign: "center", padding: 16 }}>
          <Link style={{textDecoration:"underline"}} href="/auth/login?next=%2Fpricing%3Ffrom%3Ddesktop%26cancel%3D1">Sign in to manage your subscription</Link>
        </p>
      )}
      {currentPlan?.active && (
        <div style={{ maxWidth: 1080, margin: "0 auto 18px", padding: "0 20px" }}>
          <div
            style={{
              background: "#111",
              border: "1px solid rgba(255,255,255,0.12)",
              borderRadius: 14,
              padding: "14px 18px",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 14,
              flexWrap: "wrap",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <Sparkles size={16} style={{ color: "#38bdf8" }} />
              <div>
                <div style={{ fontSize: "0.95rem", fontWeight: 600, color: "#fff" }}>
                  Your plan: {currentPlan.name}
                </div>
                <div style={{ fontSize: "0.8rem", color: "#a1a1aa" }}>
                  {Math.round(status?.quota?.remaining_percent ?? 0)}% of this week&apos;s allowance remaining
                  {currentPlan.current_period_end
                    ? ` · ${currentPlan.auto_renew ? "renews" : "ends"} ${new Date(currentPlan.current_period_end).toLocaleDateString()}`
                    : ""}

                </div>
              </div>
            </div>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
              <CancelSubscription key={currentPlan.subscription_id} plan={currentPlan} portal={checkout?.portalUrl} refresh={refresh} />
              <Link
                href="/dashboard"
                style={{
                  fontSize: "0.85rem",
                  fontWeight: 600,
                  color: "#ededed",
                  border: "1px solid rgba(255,255,255,0.2)",
                  borderRadius: 999,
                  padding: "8px 16px",
                  textDecoration: "none",
                }}
              >
                Open dashboard
              </Link>
              {checkout?.portalUrl && (
                <a
                  href={checkout.portalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    fontSize: "0.85rem",
                    fontWeight: 600,
                    color: "#000",
                    background: "#fff",
                    borderRadius: 999,
                    padding: "8px 16px",
                    textDecoration: "none",
                  }}
                >
                  Manage billing
                </a>
              )}
            </div>
          </div>
        </div>
      )}

      <section style={{ maxWidth: 1080, margin: "0 auto", padding: "0 20px 40px" }}>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
            gap: 20,
            alignItems: "stretch",
          }}
        >
          {loading && !status
            ? [0, 1, 2].map((i) => (
                <div
                  key={i}
                  style={{
                    background: "#111",
                    border: "1px solid rgba(255,255,255,0.09)",
                    borderRadius: 18,
                    minHeight: 420,
                  }}
                />
              ))
            : plans.map((plan, index) => {
                const options = cycleOptionsFor(plan);
                const activeCycle = activeCycleFor(plan, planCycle[plan.key]);
                const activePricing = resolveActivePricing(plan, planCycle[plan.key]);
                const isCurrent = currentPlan?.key === plan.key;
                const upgrade = currentPlan?.active && currentPlan.key === "flow" && plan.key === "prime";
                const downgrade = currentPlan?.active && currentPlan.key === "prime" && plan.key === "flow";
                const busy = busyPlan === plan.key;
                const blocked = paused && plan.is_paid;
                const buttonLabel = blocked ? "Temporarily unavailable"
                  : upgrade ? "Upgrade to Prime"
                  : downgrade ? (checkout?.portalUrl ? "Manage billing" : "Included in Prime")
                  : isCurrent
                  ? "Current plan"
                  : !plan.is_paid
                    ? signedIn ? "Free plan" : "Start for free"
                    : !signedIn
                      ? "Get started"
                      : `Choose ${plan.name.replace("Palama ", "")}`;

                return (
                  <motion.div
                    key={plan.key}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.5, delay: 0.08 * index }}
                    style={{
                      background: "#111",
                      border: plan.badge
                        ? "1px solid rgba(56,189,248,0.45)"
                        : "1px solid rgba(255,255,255,0.09)",
                      borderRadius: 18,
                      padding: "30px 26px",
                      display: "flex",
                      flexDirection: "column",
                      gap: 14,
                      position: "relative",
                      boxShadow: plan.badge ? "0 0 40px rgba(56,189,248,0.08)" : "none",
                    }}
                  >
                    {plan.badge && (
                      <span
                        style={{
                          position: "absolute",
                          top: -12,
                          left: 26,
                          background: "#38bdf8",
                          color: "#04141f",
                          fontSize: "0.68rem",
                          fontWeight: 800,
                          letterSpacing: "0.08em",
                          textTransform: "uppercase",
                          borderRadius: 999,
                          padding: "5px 12px",
                        }}
                      >
                        {plan.badge}
                      </span>
                    )}

                    <h2 style={{ fontSize: "1.45rem", fontWeight: 700, margin: 0, color: "#fff" }}>
                      {plan.name}
                    </h2>
                    <p style={{ fontSize: "0.92rem", color: "#a1a1aa", margin: 0, lineHeight: 1.6, minHeight: 44 }}>
                      {plan.tagline}
                    </p>

                    <div style={{ display: "flex", alignItems: "baseline", gap: 8, minHeight: 54 }}>
                      <span style={{ fontSize: "2.3rem", fontWeight: 700, letterSpacing: "-0.04em", color: "#fff" }}>
                        {priceLabel(plan, activePricing)}
                      </span>
                      {plan.is_paid && (
                        <span style={{ fontSize: "0.9rem", color: "#a1a1aa" }}>{activePricing?.period_label}</span>
                      )}
                    </div>
                    {plan.is_paid && activePricing?.note && (
                      <div style={{ fontSize: "0.8rem", color: "#71717a", marginTop: -8 }}>
                        {activePricing.note}
                      </div>
                    )}

                    {plan.is_paid && options.length > 1 && (
                      <div style={{ display: "flex", gap: 8 }}>
                        {options.map((option) => (
                          <button
                            key={option.cycle}
                            type="button"
                            onClick={() => setPlanCycle((prev) => ({ ...prev, [plan.key]: option.cycle }))}
                            style={{
                              flex: 1,
                              fontSize: "0.78rem",
                              fontWeight: 600,
                              padding: "7px 10px",
                              borderRadius: 9,
                              cursor: "pointer",
                              color: option.cycle === activeCycle ? "#000" : "#a1a1aa",
                              background: option.cycle === activeCycle ? "#fff" : "transparent",
                              border: `1px solid ${option.cycle === activeCycle ? "#fff" : "rgba(255,255,255,0.18)"}`,
                            }}
                          >
                            {option.cycle === "quarterly" ? "Quarterly" : option.cycle === "annual" ? "Yearly" : "Monthly"}
                          </button>
                        ))}
                      </div>
                    )}

                    <ul style={{ listStyle: "none", margin: "6px 0 0", padding: 0, display: "flex", flexDirection: "column", gap: 10, flex: 1 }}>
                      {plan.features.map((feature) => (
                        <li key={feature} style={{ display: "flex", gap: 10, fontSize: "0.9rem", color: "#d4d4d8", lineHeight: 1.5 }}>
                          <Check size={15} style={{ color: "#22c55e", flexShrink: 0, marginTop: 3 }} />
                          <span>{feature}</span>
                        </li>
                      ))}
                    </ul>

                    <button
                      type="button"
                      aria-describedby={blocked ? "subscription-pause" : undefined}
                      disabled={blocked || busy || isCurrent || (downgrade && !checkout?.portalUrl) || (plan.is_paid ? !activePricing?.available : signedIn)}
                      onClick={() => {
                        if (downgrade) {
                          if (checkout?.portalUrl) window.location.assign(checkout.portalUrl);
                          return;
                        }
                        if (!plan.is_paid) {
                          router.push("/auth/signup");
                          return;
                        }
                        void startCheckout(plan, activePricing?.cycle ?? "monthly");
                      }}
                      style={{
                        marginTop: 8,
                        width: "100%",
                        padding: "13px 18px",
                        borderRadius: 999,
                        fontSize: "0.95rem",
                        fontWeight: 700,
                        cursor: blocked ? "not-allowed" : busy || isCurrent || (!plan.is_paid && signedIn) ? "default" : "pointer",
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: 8,
                        color: plan.badge || !plan.is_paid ? "#000" : "#fff",
                        background: plan.badge || !plan.is_paid ? "#fff" : "transparent",
                        border: plan.badge || !plan.is_paid ? "none" : "1px solid rgba(255,255,255,0.28)",
                        opacity: blocked || isCurrent ? 0.65 : 1,
                      }}
                    >
                      {busy && <Loader2 size={15} style={{ animation: "spin 1s linear infinite" }} />}
                      {buttonLabel}
                    </button>
                    {plan.is_paid && !blocked && !isCurrent && !downgrade && activePricing && (
                      <small style={{color:"#a1a1aa",lineHeight:1.45,textAlign:"center"}}>
                        Renews automatically {activeCycle === "annual" ? "every year" : "each month"} until cancelled.
                      </small>
                    )}
                    {upgrade && (
                      <small style={{ color: "#a1a1aa", lineHeight: 1.45 }}>
                        Review your credit for unused Flow time and the amount due before confirming.
                      </small>
                    )}
                    {plan.is_paid && !blocked && status && !checkout?.configured && (
                      <div style={{ fontSize: "0.78rem", color: "#71717a", textAlign: "center", marginTop: -6 }}>
                        Online checkout is not configured yet.
                      </div>
                    )}
                    {plan.is_paid && status && checkout?.configured && options.length === 0 && (
                      <div style={{ fontSize: "0.78rem", color: "#71717a", textAlign: "center", marginTop: -6 }}>
                        This billing cycle is not available yet.
                      </div>
                    )}
                  </motion.div>
                );
              })}
        </div>

        <div
          style={{
            marginTop: 34,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 10,
            color: "#71717a",
            fontSize: "0.85rem",
          }}
        >
          <ShieldCheck size={15} />
          <span>
            {checkout?.provider === "paddle"
              ? "Payments are securely processed by Paddle. Palama never sees or stores your card details."
              : "Payments are processed by Freemius. Palama never sees or stores your card details."}
          </span>
        </div>
        <Answer question="Is there a free AI assistant for Windows?">
          Yes, Palama Access includes <Link className="underline" href="/download">Palama Co-Worker for Windows</Link> and <Link className="underline" href="/browser">Palama Browser</Link> with a free weekly usage allowance. Flow and Prime offer higher weekly limits for more frequent use.
        </Answer>
      </section>

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}
