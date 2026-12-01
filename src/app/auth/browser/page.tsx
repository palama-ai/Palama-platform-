"use client";

import Link from "next/link";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import type { Session } from "@supabase/supabase-js";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  KeyRound,
  LogOut,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import { GoogleMark } from "../_components/AuthSplitShell";

const STATE_RE = /^[a-zA-Z0-9._-]{8,128}$/;

interface WaitlistResponse {
  authenticated?: boolean;
  email?: string | null;
  emailVerified?: boolean;
  onboardingCompleted?: boolean;
  status?: "pending" | "approved" | "rejected";
  approved?: boolean;
  profile?: {
    full_name?: string | null;
  } | null;
}

interface QuotaResponse {
  total_quota?: number;
  used_tokens?: number | null;
  used_percent?: number | null;
  remaining_percent?: number | null;
  is_exceeded?: boolean;
  unknown?: boolean;
}

function resolveBrowserCallbackBase(raw: string | null): string {
  const value = String(raw || "").trim();
  if (!value) return "palama-browser://auth";
  try {
    const parsed = new URL(value);
    if (
      parsed.protocol === "palama-browser:" &&
      (parsed.hostname === "auth" ||
        parsed.hostname === "oauth" ||
        parsed.hostname === "callback")
    ) {
      const path = parsed.pathname && parsed.pathname !== "/" ? parsed.pathname : "";
      return `palama-browser://${parsed.hostname}${path}`;
    }
  } catch {
    // Fall back to default scheme
  }
  return "palama-browser://auth";
}

function BrowserEmblem() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <rect
        x="2.75"
        y="3.75"
        width="18.5"
        height="16.5"
        rx="4.25"
        stroke="rgba(255,255,255,0.9)"
        strokeWidth="1.65"
      />
      <path
        d="M3 8.75H21"
        stroke="rgba(255,255,255,0.28)"
        strokeWidth="1.4"
      />
      <circle cx="6.25" cy="6.25" r="0.95" fill="#38bdf8" />
      <circle cx="9.25" cy="6.25" r="0.95" fill="rgba(255,255,255,0.38)" />
      <path
        d="M14.7 11.45L10.35 13.4L12.1 14.3L12.95 16.05L14.7 11.45Z"
        fill="#38bdf8"
        stroke="#38bdf8"
        strokeWidth="0.9"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function BrowserAuthPage() {
  return (
    <Suspense fallback={<div style={{ minHeight: "100vh", background: "#050608" }} />}>
      <BrowserAuthContent />
    </Suspense>
  );
}

function BrowserAuthContent() {
  const searchParams = useSearchParams();
  const supabase = useMemo(() => createClient(), []);

  const rawState = searchParams.get("state") || "";
  const validState = STATE_RE.test(rawState) ? rawState : "";
  const rawRedirect = searchParams.get("redirect_uri");
  const callbackBase = useMemo(() => resolveBrowserCallbackBase(rawRedirect), [rawRedirect]);

  const currentAuthPath = useMemo(() => {
    const params = new URLSearchParams();
    if (validState) params.set("state", validState);
    if (rawRedirect && callbackBase !== "palama-browser://auth") {
      params.set("redirect_uri", callbackBase);
    }
    const qs = params.toString();
    return qs ? `/auth/browser?${qs}` : "/auth/browser";
  }, [validState, rawRedirect, callbackBase]);

  const [booting, setBooting] = useState(true);
  const [session, setSession] = useState<Session | null>(null);
  const [waitlist, setWaitlist] = useState<WaitlistResponse | null>(null);
  const [quota, setQuota] = useState<QuotaResponse | null>(null);
  const [statusLoading, setStatusLoading] = useState(false);
  const [oauthBusy, setOauthBusy] = useState(false);
  const [authorizing, setAuthorizing] = useState(false);
  const [handoffUrl, setHandoffUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadAccountState = useCallback(async (activeSession: Session | null) => {
    if (!activeSession?.access_token) {
      setWaitlist(null);
      setQuota(null);
      return;
    }

    setStatusLoading(true);
    setError(null);
    const headers: Record<string, string> = {
      Authorization: `Bearer ${activeSession.access_token}`,
    };

    try {
      const [statusRes, quotaRes] = await Promise.all([
        fetch("/api/waitlist/status", {
          cache: "no-store",
          credentials: "include",
          headers,
        }),
        fetch("/api/usage/quota", {
          cache: "no-store",
          credentials: "include",
          headers,
        }).catch(() => null),
      ]);

      if (!statusRes.ok) {
        throw new Error("Could not verify your Palama account status.");
      }
      const statusData = (await statusRes.json()) as WaitlistResponse;
      setWaitlist(statusData);

      if (quotaRes && quotaRes.ok) {
        const quotaData = (await quotaRes.json()) as QuotaResponse;
        setQuota(quotaData);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load account details.");
    } finally {
      setStatusLoading(false);
    }
  }, []);

  useEffect(() => {
    let mounted = true;

    const init = async () => {
      try {
        const {
          data: { session: currentSession },
        } = await supabase.auth.getSession();
        if (!mounted) return;
        setSession(currentSession);
        await loadAccountState(currentSession);
      } finally {
        if (mounted) setBooting(false);
      }
    };

    void init();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession);
      setHandoffUrl(null);
      void loadAccountState(nextSession);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [supabase, loadAccountState]);

  const handleGoogleSignIn = async () => {
    setOauthBusy(true);
    setError(null);
    try {
      const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(currentAuthPath)}`;
      const { error: oauthErr } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo },
      });
      if (oauthErr) {
        setError(oauthErr.message);
        setOauthBusy(false);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to start Google sign-in.");
      setOauthBusy(false);
    }
  };

  const handleSwitchAccount = async () => {
    setError(null);
    setHandoffUrl(null);
    await supabase.auth.signOut();
    setSession(null);
    setWaitlist(null);
    setQuota(null);
  };

  const handleAuthorizeBrowser = async () => {
    setAuthorizing(true);
    setError(null);
    try {
      const {
        data: { session: freshSession },
        error: sessErr,
      } = await supabase.auth.getSession();

      if (sessErr || !freshSession?.access_token) {
        setError("Your web session expired. Please sign in again.");
        setSession(null);
        setWaitlist(null);
        return;
      }

      const params = new URLSearchParams();
      params.set("access_token", freshSession.access_token);
      if (freshSession.refresh_token) {
        params.set("refresh_token", freshSession.refresh_token);
      }
      if (typeof freshSession.expires_at === "number") {
        params.set("expires_at", String(freshSession.expires_at));
      }
      if (validState) {
        params.set("state", validState);
      }

      const deepLink = `${callbackBase}?${params.toString()}`;
      setHandoffUrl(deepLink);
      window.location.href = deepLink;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to hand off session.");
    } finally {
      setAuthorizing(false);
    }
  };

  const loginHref = `/auth/login?next=${encodeURIComponent(currentAuthPath)}`;
  const signupHref = `/auth/signup?next=${encodeURIComponent(currentAuthPath)}`;
  const userEmail = waitlist?.email || session?.user?.email || "";
  const fullName = waitlist?.profile?.full_name?.trim() || "";
  const initialsSource = (fullName || userEmail || "P").trim();
  const avatarLetter = initialsSource.charAt(0).toUpperCase();

  const verifyHref = `/auth/verify?email=${encodeURIComponent(userEmail)}&next=${encodeURIComponent(currentAuthPath)}`;
  const onboardingHref = `/onboarding?next=${encodeURIComponent(currentAuthPath)}`;

  const usedPercent =
    quota && typeof quota.used_percent === "number" && !quota.unknown
      ? Math.max(0, Math.min(100, Math.round(quota.used_percent)))
      : null;

  return (
    <div className="pb-auth-root">
      <div className="pb-auth-glow" aria-hidden="true" />
      <div className="pb-auth-grid" aria-hidden="true" />

      <header className="pb-auth-header">
        <Link href="/" className="pb-auth-brand">
          <span className="pb-auth-brand-icon">
            <BrowserEmblem />
          </span>
          <span className="pb-auth-brand-text">
            <strong>Palama Browser</strong>
            <span>Account Connect</span>
          </span>
        </Link>

        <div className="pb-auth-header-right">
          <span className="pb-auth-pill">
            <span className="pb-auth-pill-dot" />
            Shared Palama ID
          </span>
          {session && (
            <Link href="/dashboard" className="pb-auth-top-link">
              Dashboard
            </Link>
          )}
        </div>
      </header>

      <main className="pb-auth-main">
        <section className="pb-auth-card" aria-live="polite">
          {booting ? (
            <div className="pb-auth-center">
              <div className="pb-spinner" />
              <p className="pb-muted">Checking your Palama session…</p>
            </div>
          ) : !session ? (
            <>
              <div className="pb-eyebrow">
                <span className="pb-eyebrow-dot" />
                PALAMA BROWSER SIGN IN
              </div>

              <h1 className="pb-title">Connect your Palama account</h1>
              <p className="pb-subtitle">
                Sign in once to power both Palama Browser and Palama Co-Worker with one shared
                account, model access, and weekly quota.
              </p>

              {error && (
                <div className="pb-alert pb-alert-error" role="alert">
                  <AlertCircle size={16} />
                  <span>{error}</span>
                </div>
              )}

              <div className="pb-actions">
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={oauthBusy}
                  className="pb-btn pb-btn-google"
                >
                  <GoogleMark />
                  <span>{oauthBusy ? "Redirecting to Google…" : "Continue with Google"}</span>
                </button>

                <div className="pb-divider">
                  <span>or continue with email</span>
                </div>

                <Link href={loginHref} className="pb-btn pb-btn-primary">
                  <span>Sign in with email &amp; password</span>
                  <ArrowRight size={16} />
                </Link>

                <Link href={signupHref} className="pb-btn pb-btn-ghost">
                  <span>Create a Palama account</span>
                </Link>
              </div>

              <div className="pb-footnote">
                <KeyRound size={14} />
                <span>
                  Prefer an API key? Paste <code>sk-palama-...</code> in Palama Browser Settings.
                </span>
              </div>
            </>
          ) : statusLoading && !waitlist ? (
            <div className="pb-auth-center">
              <div className="pb-spinner" />
              <p className="pb-muted">Verifying account access for Palama Browser…</p>
            </div>
          ) : (
            <>
              <div className="pb-identity-row">
                <div className="pb-avatar">{avatarLetter}</div>
                <div className="pb-identity-meta">
                  <div className="pb-identity-name">{fullName || userEmail || "Palama User"}</div>
                  {fullName && userEmail && <div className="pb-identity-email">{userEmail}</div>}
                </div>
                <span className="pb-status-tag">
                  {waitlist?.approved ? "Ready" : waitlist?.status === "rejected" ? "Restricted" : "Pending"}
                </span>
              </div>

              {error && (
                <div className="pb-alert pb-alert-error" role="alert">
                  <AlertCircle size={16} />
                  <span>{error}</span>
                </div>
              )}

              {waitlist && waitlist.emailVerified === false ? (
                <div className="pb-state-box">
                  <h2 className="pb-state-title">Verify your email to connect</h2>
                  <p className="pb-state-copy">
                    Confirm <strong>{userEmail}</strong> before authorizing Palama Browser.
                  </p>
                  <div className="pb-actions">
                    <Link href={verifyHref} className="pb-btn pb-btn-primary">
                      <span>Verify email address</span>
                      <ArrowRight size={16} />
                    </Link>
                    <button
                      type="button"
                      onClick={handleSwitchAccount}
                      className="pb-btn pb-btn-ghost"
                    >
                      <LogOut size={15} />
                      <span>Use another account</span>
                    </button>
                  </div>
                </div>
              ) : waitlist && waitlist.onboardingCompleted === false ? (
                <div className="pb-state-box">
                  <h2 className="pb-state-title">Finish quick account setup</h2>
                  <p className="pb-state-copy">
                    Complete your 1-step Palama onboarding profile, then we will bring you right back
                    to connect Palama Browser.
                  </p>
                  <div className="pb-actions">
                    <Link href={onboardingHref} className="pb-btn pb-btn-primary">
                      <span>Complete onboarding</span>
                      <ArrowRight size={16} />
                    </Link>
                    <button
                      type="button"
                      onClick={handleSwitchAccount}
                      className="pb-btn pb-btn-ghost"
                    >
                      <LogOut size={15} />
                      <span>Switch account</span>
                    </button>
                  </div>
                </div>
              ) : waitlist && !waitlist.approved ? (
                <div className="pb-state-box">
                  <h2 className="pb-state-title">
                    {waitlist.status === "rejected"
                      ? "Early access is currently unavailable"
                      : "Your account is on the waitlist"}
                  </h2>
                  <p className="pb-state-copy">
                    {waitlist.status === "rejected"
                      ? "This Palama account does not currently have model gateway access enabled."
                      : "Once approved, this single account unlocks both Palama Browser and Palama Co-Worker automatically."}
                  </p>
                  <div className="pb-actions">
                    <button
                      type="button"
                      onClick={() => void loadAccountState(session)}
                      disabled={statusLoading}
                      className="pb-btn pb-btn-primary"
                    >
                      <RefreshCw size={15} className={statusLoading ? "pb-spin" : ""} />
                      <span>{statusLoading ? "Checking status…" : "Refresh approval status"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleSwitchAccount}
                      className="pb-btn pb-btn-ghost"
                    >
                      <LogOut size={15} />
                      <span>Switch account</span>
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="pb-eyebrow">
                    <ShieldCheck size={14} color="#38bdf8" />
                    <span>AUTHORIZE PALAMA BROWSER</span>
                  </div>

                  <h1 className="pb-title">Ready to connect Palama Browser</h1>
                  <p className="pb-subtitle">
                    Authorize this browser session to run AI agent tasks under your shared Palama
                    account.
                  </p>

                  {usedPercent !== null && (
                    <div className="pb-quota-card">
                      <div className="pb-quota-top">
                        <span>Weekly Shared Quota</span>
                        <strong>{usedPercent}% used</strong>
                      </div>
                      <div className="pb-quota-track">
                        <div
                          className="pb-quota-fill"
                          style={{ width: `${usedPercent}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {handoffUrl ? (
                    <div className="pb-handoff-ok">
                      <CheckCircle2 size={18} color="#38bdf8" />
                      <div>
                        <strong>Returning to Palama Browser…</strong>
                        <p>
                          If the app did not catch the redirect automatically, launch it below or
                          allow the <code>palama-browser://</code> prompt.
                        </p>
                      </div>
                    </div>
                  ) : null}

                  <div className="pb-actions">
                    {!handoffUrl ? (
                      <button
                        type="button"
                        onClick={() => void handleAuthorizeBrowser()}
                        disabled={authorizing}
                        className="pb-btn pb-btn-primary"
                      >
                        <span>
                          {authorizing
                            ? "Connecting Palama Browser…"
                            : "Authorize & Open Palama Browser"}
                        </span>
                        <ArrowRight size={16} />
                      </button>
                    ) : (
                      <a href={handoffUrl} className="pb-btn pb-btn-primary">
                        <span>Open Palama Browser again</span>
                        <ExternalLink size={15} />
                      </a>
                    )}

                    <button
                      type="button"
                      onClick={handleSwitchAccount}
                      className="pb-btn pb-btn-ghost"
                    >
                      <LogOut size={15} />
                      <span>Switch account</span>
                    </button>
                  </div>
                </>
              )}
            </>
          )}
        </section>
      </main>

      <style jsx>{`
        .pb-auth-root {
          position: relative;
          min-height: 100vh;
          display: flex;
          flex-direction: column;
          background: #050608;
          color: #f4f6fb;
          overflow: hidden;
          font-family: var(--font-geist-sans), -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        }

        .pb-auth-glow {
          position: fixed;
          inset: -20% auto auto 50%;
          transform: translateX(-50%);
          width: 720px;
          height: 440px;
          background: radial-gradient(
            ellipse at center,
            rgba(56, 189, 248, 0.14) 0%,
            rgba(56, 189, 248, 0.04) 45%,
            transparent 72%
          );
          pointer-events: none;
          z-index: 0;
        }

        .pb-auth-grid {
          position: fixed;
          inset: 0;
          background-image:
            linear-gradient(rgba(255, 255, 255, 0.025) 1px, transparent 1px),
            linear-gradient(90deg, rgba(255, 255, 255, 0.025) 1px, transparent 1px);
          background-size: 48px 48px;
          mask-image: radial-gradient(circle at 50% 35%, rgba(0, 0, 0, 0.9), transparent 78%);
          pointer-events: none;
          z-index: 0;
        }

        .pb-auth-header {
          position: relative;
          z-index: 2;
          max-width: 1120px;
          width: 100%;
          margin: 0 auto;
          padding: 22px 24px 0;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
        }

        .pb-auth-brand {
          display: inline-flex;
          align-items: center;
          gap: 11px;
          text-decoration: none;
          color: inherit;
        }

        .pb-auth-brand-icon {
          width: 38px;
          height: 38px;
          border-radius: 11px;
          background: rgba(255, 255, 255, 0.04);
          border: 1px solid rgba(255, 255, 255, 0.1);
          display: inline-flex;
          align-items: center;
          justify-content: center;
        }

        .pb-auth-brand-text {
          display: flex;
          flex-direction: column;
          line-height: 1.2;
        }

        .pb-auth-brand-text strong {
          font-size: 14px;
          font-weight: 600;
          letter-spacing: -0.01em;
          color: #ffffff;
        }

        .pb-auth-brand-text span {
          font-size: 11.5px;
          color: rgba(255, 255, 255, 0.5);
        }

        .pb-auth-header-right {
          display: inline-flex;
          align-items: center;
          gap: 12px;
        }

        .pb-auth-pill {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          padding: 6px 12px;
          border-radius: 999px;
          background: rgba(56, 189, 248, 0.08);
          border: 1px solid rgba(56, 189, 248, 0.22);
          font-size: 12px;
          font-weight: 500;
          color: #bae6fd;
        }

        .pb-auth-pill-dot {
          width: 6px;
          height: 6px;
          border-radius: 999px;
          background: #38bdf8;
        }

        .pb-auth-top-link {
          font-size: 13px;
          color: rgba(255, 255, 255, 0.65);
          text-decoration: none;
          padding: 6px 10px;
          border-radius: 8px;
          transition: color 0.15s ease, background 0.15s ease;
        }

        .pb-auth-top-link:hover {
          color: #ffffff;
          background: rgba(255, 255, 255, 0.06);
        }

        .pb-auth-main {
          position: relative;
          z-index: 2;
          flex: 1;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 32px 20px 56px;
        }

        .pb-auth-card {
          width: 100%;
          max-width: 456px;
          background: linear-gradient(180deg, rgba(16, 19, 27, 0.94) 0%, rgba(10, 12, 17, 0.98) 100%);
          border: 1px solid rgba(255, 255, 255, 0.1);
          border-radius: 20px;
          padding: 30px 28px;
          box-shadow: 0 24px 64px rgba(0, 0, 0, 0.6);
          backdrop-filter: blur(18px);
        }

        .pb-auth-center {
          min-height: 220px;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 14px;
          text-align: center;
        }

        .pb-spinner {
          width: 26px;
          height: 26px;
          border-radius: 999px;
          border: 2px solid rgba(255, 255, 255, 0.14);
          border-top-color: #38bdf8;
          animation: pbSpin 0.8s linear infinite;
        }

        .pb-spin {
          animation: pbSpin 0.8s linear infinite;
        }

        @keyframes pbSpin {
          to {
            transform: rotate(360deg);
          }
        }

        .pb-muted {
          margin: 0;
          font-size: 13.5px;
          color: rgba(255, 255, 255, 0.62);
        }

        .pb-eyebrow {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          font-size: 11px;
          font-weight: 600;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          color: #7dd3fc;
          margin-bottom: 12px;
        }

        .pb-eyebrow-dot {
          width: 6px;
          height: 6px;
          border-radius: 999px;
          background: #38bdf8;
        }

        .pb-title {
          margin: 0 0 10px;
          font-size: 24px;
          font-weight: 650;
          letter-spacing: -0.025em;
          line-height: 1.22;
          color: #ffffff;
        }

        .pb-subtitle {
          margin: 0 0 22px;
          font-size: 13.75px;
          line-height: 1.55;
          color: rgba(255, 255, 255, 0.64);
        }

        .pb-identity-row {
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 12px 14px;
          border-radius: 14px;
          background: rgba(255, 255, 255, 0.035);
          border: 1px solid rgba(255, 255, 255, 0.08);
          margin-bottom: 20px;
        }

        .pb-avatar {
          width: 36px;
          height: 36px;
          border-radius: 999px;
          background: rgba(56, 189, 248, 0.16);
          border: 1px solid rgba(56, 189, 248, 0.35);
          color: #e0f2fe;
          font-size: 14px;
          font-weight: 650;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }

        .pb-identity-meta {
          min-width: 0;
          flex: 1;
        }

        .pb-identity-name {
          font-size: 13.5px;
          font-weight: 600;
          color: #ffffff;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .pb-identity-email {
          font-size: 12px;
          color: rgba(255, 255, 255, 0.55);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .pb-status-tag {
          padding: 3px 9px;
          border-radius: 999px;
          font-size: 11px;
          font-weight: 600;
          background: rgba(56, 189, 248, 0.14);
          color: #bae6fd;
          border: 1px solid rgba(56, 189, 248, 0.25);
          flex-shrink: 0;
        }

        .pb-quota-card {
          padding: 12px 14px;
          border-radius: 12px;
          background: rgba(255, 255, 255, 0.03);
          border: 1px solid rgba(255, 255, 255, 0.08);
          margin-bottom: 20px;
        }

        .pb-quota-top {
          display: flex;
          align-items: center;
          justify-content: space-between;
          font-size: 12px;
          color: rgba(255, 255, 255, 0.65);
          margin-bottom: 8px;
        }

        .pb-quota-top strong {
          color: #e0f2fe;
          font-weight: 600;
        }

        .pb-quota-track {
          height: 5px;
          border-radius: 999px;
          background: rgba(255, 255, 255, 0.09);
          overflow: hidden;
        }

        .pb-quota-fill {
          height: 100%;
          border-radius: 999px;
          background: linear-gradient(90deg, #0284c7, #38bdf8);
          transition: width 0.25s ease;
        }

        .pb-state-box {
          padding-top: 2px;
        }

        .pb-state-title {
          margin: 0 0 8px;
          font-size: 19px;
          font-weight: 650;
          color: #ffffff;
        }

        .pb-state-copy {
          margin: 0 0 20px;
          font-size: 13.5px;
          line-height: 1.55;
          color: rgba(255, 255, 255, 0.65);
        }

        .pb-alert {
          display: flex;
          align-items: flex-start;
          gap: 9px;
          padding: 11px 13px;
          border-radius: 11px;
          font-size: 13px;
          line-height: 1.45;
          margin-bottom: 16px;
        }

        .pb-alert-error {
          background: rgba(239, 68, 68, 0.12);
          border: 1px solid rgba(239, 68, 68, 0.28);
          color: #fca5a5;
        }

        .pb-handoff-ok {
          display: flex;
          align-items: flex-start;
          gap: 11px;
          padding: 12px 14px;
          border-radius: 12px;
          background: rgba(56, 189, 248, 0.08);
          border: 1px solid rgba(56, 189, 248, 0.25);
          margin-bottom: 16px;
        }

        .pb-handoff-ok strong {
          display: block;
          font-size: 13.5px;
          color: #ffffff;
          margin-bottom: 3px;
        }

        .pb-handoff-ok p {
          margin: 0;
          font-size: 12.2px;
          line-height: 1.45;
          color: rgba(255, 255, 255, 0.68);
        }

        .pb-handoff-ok code,
        .pb-footnote code {
          font-size: 11.5px;
          padding: 1px 5px;
          border-radius: 5px;
          background: rgba(255, 255, 255, 0.08);
          color: #bae6fd;
        }

        .pb-actions {
          display: flex;
          flex-direction: column;
          gap: 10px;
        }

        .pb-btn {
          width: 100%;
          height: 44px;
          border-radius: 11px;
          padding: 0 16px;
          font-size: 14px;
          font-weight: 600;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 9px;
          text-decoration: none;
          cursor: pointer;
          border: 1px solid transparent;
          transition: transform 0.12s ease, background 0.15s ease, border-color 0.15s ease, opacity 0.15s ease;
        }

        .pb-btn:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        .pb-btn-google {
          background: #ffffff;
          color: #090b0f;
          border-color: rgba(255, 255, 255, 0.9);
        }

        .pb-btn-google:hover:not(:disabled) {
          background: #eef3fb;
        }

        .pb-btn-primary {
          background: #38bdf8;
          color: #04101a;
          border-color: #7dd3fc;
        }

        .pb-btn-primary:hover:not(:disabled) {
          background: #7dd3fc;
        }

        .pb-btn-ghost {
          background: rgba(255, 255, 255, 0.04);
          color: rgba(255, 255, 255, 0.86);
          border-color: rgba(255, 255, 255, 0.11);
        }

        .pb-btn-ghost:hover:not(:disabled) {
          background: rgba(255, 255, 255, 0.08);
          border-color: rgba(255, 255, 255, 0.2);
          color: #ffffff;
        }

        .pb-divider {
          display: flex;
          align-items: center;
          gap: 12px;
          margin: 4px 0;
          font-size: 11.5px;
          color: rgba(255, 255, 255, 0.4);
        }

        .pb-divider::before,
        .pb-divider::after {
          content: "";
          flex: 1;
          height: 1px;
          background: rgba(255, 255, 255, 0.08);
        }

        .pb-footnote {
          margin-top: 20px;
          padding-top: 16px;
          border-top: 1px solid rgba(255, 255, 255, 0.08);
          display: flex;
          align-items: center;
          gap: 8px;
          font-size: 12px;
          color: rgba(255, 255, 255, 0.52);
        }

        @media (max-width: 520px) {
          .pb-auth-header {
            padding: 18px 16px 0;
          }

          .pb-auth-card {
            padding: 24px 20px;
          }
        }
      `}</style>
    </div>
  );
}
