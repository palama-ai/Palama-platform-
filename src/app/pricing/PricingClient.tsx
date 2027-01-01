"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import CancelSubscription from "./CancelSubscription";
import { NEW_PAID_SUBSCRIPTIONS_PAUSED } from "@/lib/subscription-pause";
import { localized, type Language } from "@/lib/locales";
import { ArrowRight, Check, Info, Loader2, LockKeyhole, Plus, ShieldCheck } from "lucide-react";
import type { PublicPlan as PlanDto } from "./catalog";
import { displayPrice, type Cycle } from "./displayPrice";
import { priceCopy } from "./prices";
import PlanArt from "./PlanArt";
import s from "./pricing.module.css";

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

type Purchase = {
  license?: { id?: string | number; license_key?: string; key?: string };
  subscription?: { id?: string | number };
};
type FreemiusSdk = {
  Checkout?: { configure: (config: Record<string, unknown>) => { open: (options: Record<string, unknown>) => void } };
};
declare global {
  interface Window { Paddle?: PaddleBrowser; FS?: FreemiusSdk }
}

let sdkPromise: Promise<boolean> | null = null;
let paddlePromise: Promise<boolean> | null = null;
let paddleInitializedToken: string | null = null;
let paddleCompleted: (() => void) | null = null;

function loadFreemiusSdk(): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  const existing = window.FS?.Checkout;
  if (existing) return Promise.resolve(true);
  if (sdkPromise) return sdkPromise;

  sdkPromise = new Promise<boolean>((resolve) => {
    const script = document.createElement("script");
    script.src = FREEMIUS_SDK_URL;
    script.async = true;
    script.onload = () => resolve(Boolean(window.FS?.Checkout));
    script.onerror = () => resolve(false);
    document.head.appendChild(script);
    setTimeout(() => resolve(Boolean(window.FS?.Checkout)), 8000);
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

export default function PricingClient({ initialPlans, lang = "en" }: { initialPlans: PlanDto[]; lang?: Language }) {
  const copy = priceCopy[lang];
  const [status, setStatus] = useState<StatusDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [signedIn, setSignedIn] = useState(false);
  const [busyPlan, setBusyPlan] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [activating, setActivating] = useState(false);
  const [cycle, setCycle] = useState<Cycle>("monthly");
  const [cancelRequested, setCancelRequested] = useState(false);
  const [fromDesktop, setFromDesktop] = useState(false);
  const pollRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const refresh = useCallback(async (): Promise<StatusDto | null> => {
    try {
      const res = await fetch("/api/billing/status", { cache: "no-store" });
      if (res.status === 401) {
        setSignedIn(false);
        setStatus(null);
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
      const params = new URLSearchParams(window.location.search);
      setCancelRequested(params.get("cancel") === "1");
      setFromDesktop(params.get("from") === "desktop");
      if (params.get("cycle") === "annual" || (!params.has("cycle") && data?.plan.cycle === "annual")) setCycle("annual");
      setLoading(false);
      if (!data) setStatus(null);
    })();
    return () => {
      window.removeEventListener("pageshow", onReturn);
      cancelled = true;
      if (pollRef.current) clearTimeout(pollRef.current);
    };
  }, [refresh]);

  const plans = status?.plans ?? initialPlans;
  const checkout = status?.checkout ?? null;
  const currentPlan = status?.plan ?? null;
  const paused = NEW_PAID_SUBSCRIPTIONS_PAUSED && !currentPlan?.active;
  const loginLink = useCallback((period: Cycle, cancel = false) => {
    const params = new URLSearchParams({ cycle: period });
    if (fromDesktop) params.set("from", "desktop");
    if (cancel) params.set("cancel", "1");
    if (lang === "en") params.set("lang", "en");
    return "/auth/login?next=" + encodeURIComponent(localized(lang, "/pricing") + "?" + params);
  }, [lang, fromDesktop]);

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
          setNotice({ kind: "ok", text: planName + " · " + copy.success });
          return;
        }
        if (attempts >= 12) {
          setActivating(false);
          setNotice({
            kind: "err",
            text: copy.unconfirmed,
          });
          return;
        }
        pollRef.current = setTimeout(tick, 7000);
      };
      void tick();
    },
    [refresh, copy]
  );

  const startCheckout = useCallback(
    async (plan: PlanDto, cycle: Cycle) => {
      if (paused) {
        setNotice({ kind: "err", text: copy.pause });
        return;
      }
      if (!signedIn) {
        setNotice({
          kind: "err",
          text: copy.login,
        });
        setTimeout(() => {
          window.location.href = loginLink(cycle);
        }, 900);
        return;
      }
      if (!checkout?.configured) {
        setNotice({ kind: "err", text: copy.checkoutError });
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
            ? copy.pause
            : res.status === 409
            ? copy.existing
            : copy.checkoutError;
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
            text: copy.paddle,
          });
          return;
        }

        // Preferred: embedded Freemius checkout inside this page.
        if (checkout.embedded) {
          const ready = await loadFreemiusSdk();
          const FS = window.FS;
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
              options.success = (data: Purchase & { purchase?: Purchase }) => {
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
            text: copy.hosted,
          });
          pollForActivation(plan.name, plan.key);
          return;
        }
        setNotice({ kind: "err", text: copy.checkoutError });
      } catch {
        setNotice({ kind: "err", text: copy.checkoutError });
      } finally {
        setBusyPlan(null);
      }
    },
    [checkout, signedIn, claimAfterPurchase, pollForActivation, loginLink, copy, paused]
  );

  return (
    <div className={s.page} id="pricing" lang={lang} dir={lang === "ar" ? "rtl" : "ltr"}>
      <div className={s.wrap}>
        <section className={s.intro} aria-labelledby="price-title">
          <h1 id="price-title">{copy.title}<span>{copy.accent}</span></h1>
          <p>{copy.intro}</p>
          <div className={s.toggle} role="group" aria-label={copy.cycle}>
            {(["monthly", "annual"] as const).map(period => (
              <button type="button" key={period} aria-pressed={cycle === period}
                disabled={!!busyPlan || activating} onClick={() => setCycle(period)}>
                {copy[period]}
              </button>
            ))}
          </div>
        </section>

        {!loading && !signedIn && cancelRequested && (
          <a className={s.signin} href={loginLink(cycle, true)}>{copy.signIn}</a>
        )}
        {currentPlan?.active && (
          <section className={s.account}>
            <div>
              <strong>{copy.yourPlan} · <bdi>{currentPlan.name}</bdi></strong>
              <p>
                {status?.quota && !status.quota.unknown &&
                  <span><bdi>{Math.round(status.quota.remaining_percent)}%</bdi> {copy.remaining}</span>}
                {currentPlan.current_period_end && (
                  <span>{currentPlan.auto_renew ? copy.renews : copy.ends} {new Date(currentPlan.current_period_end).toLocaleDateString(lang)}</span>
                )}
              </p>
            </div>
            <div className={s.manage}>
              <CancelSubscription lang={lang} key={currentPlan.subscription_id} plan={currentPlan} portal={checkout?.portalUrl} refresh={refresh} />
              <Link href="/dashboard">{copy.dashboard}</Link>
              {checkout?.portalUrl && <a href={checkout.portalUrl} target="_blank" rel="noopener noreferrer">{copy.manage}</a>}
            </div>
          </section>
        )}
        {fromDesktop && !paused && <p className={s.message}>{copy.desktop}</p>}
        {(notice || activating) && (
          <div role="status" className={s.notice} data-kind={notice?.kind}>
            {notice?.text}
            {activating && <span><Loader2 size={16} className={s.spin} aria-hidden="true" /> {copy.activating}</span>}
          </div>
        )}

        <section className={s.plans} aria-label={copy.title + copy.accent}>
          {plans.map(plan => {
            const price = displayPrice(plan, cycle);
            const shortName = plan.name.replace(/^Palama /, "");
            const selected = currentPlan?.key === plan.key;
            const switching = currentPlan?.active && plan.is_paid && !selected;
            const upgrade = switching && currentPlan.key === "flow" && plan.key === "prime" && checkout?.provider === "freemius";
            const manage = switching && !upgrade;
            const busy = busyPlan === plan.key;
            const blocked = paused && plan.is_paid;
            const canBuy = plan.is_paid && price.available && !blocked && (!signedIn || checkout?.configured);
            const disabled = loading || !!busyPlan || activating || selected ||
              (manage ? !checkout?.portalUrl : plan.is_paid ? !canBuy : signedIn);
            const label = selected ? copy.current
              : !plan.is_paid ? signedIn ? copy.included : copy.start
              : manage ? checkout?.portalUrl ? copy.manage : currentPlan?.key === "prime" ? copy.included : copy.unavailable
              : blocked ? copy.paused
              : !canBuy ? copy.unavailable
              : upgrade ? copy.upgrade : copy.choose + " " + shortName;

            function choosePlan() {
              if (disabled) return;
              if (manage) {
                if (checkout?.portalUrl) window.location.assign(checkout.portalUrl);
              } else if (canBuy) {
                void startCheckout(plan, cycle);
              }
            }

            return (
              <article className={s.plan} data-plan={plan.key} key={plan.key} aria-labelledby={"plan-" + plan.key}>
                {plan.key === "access" && <svg className={s.moroccanTrim} viewBox="0 0 500 24" preserveAspectRatio="none" aria-hidden="true">
                  <defs>
                    <pattern id="access-zellige" width="36" height="24" patternUnits="userSpaceOnUse">
                      <path d="M18 1 21.5 8.5 35 12 21.5 15.5 18 23 14.5 15.5 1 12 14.5 8.5Z" fill="none" stroke="#13735f" strokeWidth="1.15" />
                      <path d="M18 5 20 10 25 12 20 14 18 19 16 14 11 12 16 10Z" fill="none" stroke="#4c63f5" strokeWidth=".8" />
                      <circle cx="18" cy="12" r="1.35" fill="#ff955c" />
                    </pattern>
                  </defs>
                  <rect width="500" height="24" fill="url(#access-zellige)" />
                </svg>}
                <div className={s.heading}>
                  <div>
                    {plan.badge && <span className={s.popular}>{copy.popular}</span>}
                    <h2 id={"plan-" + plan.key} lang="en">{plan.name}</h2>
                    <p>{copy[plan.key]}</p>
                  </div>
                  <PlanArt plan={plan.key} />
                </div>
                <div className={s.cost} aria-live="polite" aria-atomic="true">
                  <div>
                    <strong>{plan.is_paid ? <bdi dir="ltr">{price.monthly ?? "—"}</bdi> : copy.free}</strong>
                    {plan.is_paid && price.monthly && <span>{copy.month}</span>}
                  </div>
                  <p>
                    {!plan.is_paid ? copy.freeNote : !price.monthly ? copy.unavailable
                      : price.total ? <>{copy.annualNote} <bdi dir="ltr">{price.total}</bdi>
                        {price.saved && <span className={s.saving}>{copy.saving} <bdi dir="ltr">{price.saved}</bdi></span>}</>
                      : copy.monthNote}
                  </p>
                </div>
                <ul>
                  <li><Check aria-hidden="true"/><span>{plan.is_paid ? <><bdi dir="ltr">{plan.usage_multiplier}×</bdi> {copy.capacity}</> : copy.base}</span></li>
                  <li><Check aria-hidden="true"/><a href={localized(lang, "/download")}>Palama Co-Worker</a></li>
                  <li><Check aria-hidden="true"/><a href={localized(lang, "/browser")}>Palama Browser</a></li>
                  <li><Check aria-hidden="true"/><span>{plan.key === "access" ? copy.basic : plan.key === "flow" ? copy.daily : copy.intensive}</span></li>
                </ul>
                {!plan.is_paid && !signedIn && !busyPlan && !activating ? (
                  <Link className={s.action} href="/auth/signup">{label}<ArrowRight size={18} aria-hidden="true" /></Link>
                ) : (
                  <button className={s.action} type="button" disabled={disabled}
                    aria-describedby={blocked ? "subscription-pause" : undefined} onClick={choosePlan}>
                    {busy && <Loader2 className={s.spin} size={17} aria-hidden="true" />}
                    {blocked && <LockKeyhole size={16} aria-hidden="true" />}
                    {label}
                    {!disabled && <ArrowRight size={18} aria-hidden="true" />}
                  </button>
                )}
                {canBuy && !selected && !manage &&
                  <small>{cycle === "annual" ? copy.renewYear : copy.renewMonth}{upgrade && " " + copy.review}</small>}
              </article>
            );
          })}
        </section>
        <div className={s.notes}>
          {paused && <p role="status" id="subscription-pause"><Info size={17} aria-hidden="true"/>{copy.pause}</p>}
          <p>{copy.currency}
            {!paused && checkout?.configured && <span><ShieldCheck size={16} aria-hidden="true"/>{copy.payBy} {checkout.provider === "paddle" ? "Paddle" : "Freemius"}</span>}
          </p>
        </div>
        <section className={s.faq}>
          <h2>{copy.faq}</h2>
          <div>
            {copy.questions.map(([question, answer]) => (
              <details key={question}>
                <summary>{question}<Plus size={20} aria-hidden="true" /></summary>
                <p>{answer}</p>
              </details>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
