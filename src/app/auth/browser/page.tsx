"use client";

import Link from "next/link";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, ArrowUpRight, Check, Compass, Loader2, LogOut } from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import { AuthSplitShell, GoogleMark } from "../_components/AuthSplitShell";

const STATE_RE = /^[a-zA-Z0-9._-]{8,128}$/;

interface WaitlistStatusPayload {
  email?: string | null;
  emailVerified?: boolean;
  onboardingCompleted?: boolean;
  status?: "pending" | "approved" | "rejected";
  approved?: boolean;
  isAdmin?: boolean;
}

interface QuotaPayload {
  used_percent?: number | null;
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
    // Fall back to default protocol target
  }
  return "palama-browser://auth";
}

/**
 * Palama Browser authorize page (OAuth handoff).
 * Uses the same Palama account identity as Palama Co-Worker, enforces
 * email verification and onboarding, and returns tokens via palama-browser://auth.
 */
export default function BrowserAuthPage() {
  return (
    <Suspense fallback={<div style={{ minHeight: "100vh", background: "#000000" }} />}>
      <BrowserAuthContent />
    </Suspense>
  );
}

function BrowserAuthContent() {
  const [status, setStatus] = useState<"checking" | "ready" | "sent" | "login">("checking");
  const [email, setEmail] = useState<string | null>(null);
  const [isApproved, setIsApproved] = useState<boolean>(false);
  const [usedPercent, setUsedPercent] = useState<number | null>(null);
  const [handoffUrl, setHandoffUrl] = useState<string | null>(null);
  const [oauthBusy, setOauthBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const router = useRouter();
  const searchParams = useSearchParams() ?? new URLSearchParams();
  const supabase = useMemo(() => createClient(), []);

  const rawState = searchParams.get("state") || "";
  const validState = STATE_RE.test(rawState) ? rawState : "";
  const rawRedirect = searchParams.get("redirect_uri");
  const callbackBase = useMemo(() => resolveBrowserCallbackBase(rawRedirect), [rawRedirect]);

  const selfNext = useMemo(() => {
    const params = new URLSearchParams();
    if (validState) params.set("state", validState);
    if (rawRedirect && callbackBase !== "palama-browser://auth") {
      params.set("redirect_uri", callbackBase);
    }
    const qs = params.toString();
    return qs ? `/auth/browser?${qs}` : "/auth/browser";
  }, [validState, rawRedirect, callbackBase]);

  const syncSessionState = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    const session = data.session;
    if (!session?.user) {
      setEmail(null);
      setUsedPercent(null);
      setStatus("login");
      return;
    }

    const headers: Record<string, string> = {
      Authorization: `Bearer ${session.access_token}`,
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

      if (statusRes.ok) {
        const st = (await statusRes.json()) as WaitlistStatusPayload;
        if (st.emailVerified === false) {
          const qs = new URLSearchParams({
            email: st.email || session.user.email || "",
            next: selfNext,
          });
          router.replace(`/auth/verify?${qs.toString()}`);
          return;
        }
        if (st.onboardingCompleted === false && !st.isAdmin) {
          router.replace(`/onboarding?next=${encodeURIComponent(selfNext)}`);
          return;
        }
        setIsApproved(Boolean(st.approved || st.isAdmin));
        setEmail(st.email || session.user.email || null);
      } else {
        setEmail(session.user.email || null);
      }

      if (quotaRes && quotaRes.ok) {
        const q = (await quotaRes.json()) as QuotaPayload;
        if (typeof q.used_percent === "number" && !q.unknown) {
          setUsedPercent(Math.max(0, Math.min(100, Math.round(q.used_percent))));
        }
      }
      setStatus("ready");
    } catch {
      setEmail(session.user.email || null);
      setStatus("ready");
    }
  }, [router, selfNext, supabase]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      if (!cancelled) {
        await syncSessionState();
      }
    })();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (cancelled) return;
      if (!nextSession?.user) {
        setEmail(null);
        setUsedPercent(null);
        setHandoffUrl(null);
        setStatus("login");
        return;
      }
      void syncSessionState();
    });

    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, [supabase, syncSessionState]);

  const handleGoogleConnect = async () => {
    setError(null);
    setOauthBusy(true);
    try {
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(selfNext)}`,
        },
      });
      if (oauthError) throw oauthError;
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not continue with Google.");
      setOauthBusy(false);
    }
  };

  const handleSwitchAccount = async () => {
    setError(null);
    setHandoffUrl(null);
    await supabase.auth.signOut({ scope: "local" });
    setEmail(null);
    setUsedPercent(null);
    setStatus("login");
  };

  const authorize = async () => {
    setError(null);
    const { data } = await supabase.auth.getSession();
    const session = data.session;
    if (!session?.access_token) {
      setStatus("login");
      return;
    }

    const params = new URLSearchParams({
      access_token: session.access_token,
      refresh_token: session.refresh_token,
    });
    if (validState) {
      params.set("state", validState);
    }
    const targetUrl = `${callbackBase}?${params.toString()}`;
    setHandoffUrl(targetUrl);
    setStatus("sent");
    window.location.href = targetUrl;
  };

  return (
    <AuthSplitShell
      quote="One quiet co-worker inside every tab you open."
      caption="Sign in once with your Palama account — sharing your models and weekly quota across Palama Browser and Co-Worker."
    >
      <div>
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 8,
            fontSize: "0.74rem",
            fontWeight: 600,
            letterSpacing: "0.12em",
            textTransform: "uppercase",
            color: "#8b8b93",
            marginBottom: 10,
          }}
        >
          <Compass size={13} />
          <span>Browser Handoff</span>
        </div>

        <h1 className="pa-title">
          {status === "sent"
            ? "Opening Palama Browser"
            : status === "login"
              ? "Connect Palama Browser"
              : isApproved
                ? "Authorize browser app"
                : "Account queued"}
        </h1>

        <p className="pa-sub">
          {status === "checking" && "Checking your active Palama session..."}
          {status === "login" &&
            "Sign in with your Palama account to connect Palama Browser using the same shared account as Co-Worker."}
          {status === "ready" &&
            (isApproved
              ? "Confirm authorization to sign in inside the Palama Browser application."
              : "Your profile is saved. Return to Palama Browser or Dashboard to check your early-access status.")}
          {status === "sent" &&
            "Your session is ready. Switch back to the Palama Browser window if it is already in focus."}
        </p>
      </div>

      {error && <div className="pa-error">{error}</div>}

      {status === "checking" && (
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 10,
            padding: "14px 16px",
            borderRadius: 12,
            border: "1px solid rgba(255,255,255,0.1)",
            background: "rgba(255,255,255,0.03)",
            color: "#d4d4d8",
            fontSize: "0.9rem",
          }}
        >
          <Loader2 size={16} className="animate-spin" />
          <span>Verifying session state...</span>
        </div>
      )}

      {status === "login" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <button
            type="button"
            className="pa-oauth"
            onClick={handleGoogleConnect}
            disabled={oauthBusy}
          >
            <GoogleMark size={18} />
            <span>{oauthBusy ? "Connecting..." : "Continue with Google"}</span>
          </button>

          <Link
            href={`/auth/login?next=${encodeURIComponent(selfNext)}`}
            className="pa-submit"
            style={{ textDecoration: "none", marginTop: 4 }}
          >
            <span>Sign in with email</span>
            <ArrowRight size={15} />
          </Link>

          <Link
            href={`/auth/signup?next=${encodeURIComponent(selfNext)}`}
            className="pa-ghost"
            style={{
              textDecoration: "none",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            Create an account
          </Link>
        </div>
      )}

      {status === "ready" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div
            style={{
              borderTop: "1px solid rgba(255,255,255,0.1)",
              borderBottom: "1px solid rgba(255,255,255,0.1)",
              padding: "4px 0",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 12,
                padding: "10px 0",
                borderBottom: "1px solid rgba(255,255,255,0.06)",
                fontSize: "0.86rem",
              }}
            >
              <span style={{ color: "#71717a" }}>Account</span>
              <span
                style={{
                  color: "#ffffff",
                  fontWeight: 500,
                  wordBreak: "break-all",
                  textAlign: "right",
                }}
              >
                {email || "-"}
              </span>
            </div>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 12,
                padding: "10px 0",
                borderBottom: usedPercent !== null ? "1px solid rgba(255,255,255,0.06)" : "none",
                fontSize: "0.86rem",
              }}
            >
              <span style={{ color: "#71717a" }}>Status</span>
              <span style={{ color: "#f4f4f5", fontWeight: 500 }}>
                {isApproved ? "Authorized" : "Early Access Queue"}
              </span>
            </div>
            {usedPercent !== null && (
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 12,
                  padding: "10px 0",
                  fontSize: "0.86rem",
                }}
              >
                <span style={{ color: "#71717a" }}>Weekly Quota</span>
                <span style={{ color: "#f4f4f5", fontWeight: 500 }}>{usedPercent}% used</span>
              </div>
            )}
          </div>

          <button type="button" className="pa-submit" onClick={authorize}>
            <span>
              {isApproved ? "Authorize & Open Palama Browser" : "Return to Palama Browser"}
            </span>
            <ArrowUpRight size={15} />
          </button>

          <button
            type="button"
            onClick={handleSwitchAccount}
            style={{
              background: "transparent",
              border: "none",
              color: "#71717a",
              fontSize: "0.84rem",
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              padding: "2px 0",
              width: "fit-content",
              fontFamily: "inherit",
            }}
          >
            <LogOut size={13} />
            <span>Switch account</span>
          </button>
        </div>
      )}

      {status === "sent" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 10,
              height: 44,
              padding: "0 16px 0 12px",
              borderRadius: 9999,
              border: "1px solid rgba(255,255,255,0.14)",
              background: "rgba(255,255,255,0.04)",
              width: "fit-content",
            }}
          >
            <span
              style={{
                width: 20,
                height: 20,
                borderRadius: 9999,
                background: "#ffffff",
                color: "#09090b",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Check size={12} strokeWidth={2.5} />
            </span>
            <span style={{ fontSize: "0.88rem", color: "#f4f4f5", fontWeight: 500 }}>
              Session handed off to browser app
            </span>
          </div>

          {handoffUrl ? (
            <a
              href={handoffUrl}
              className="pa-submit"
              style={{ textDecoration: "none" }}
            >
              <span>Open Palama Browser again</span>
              <ArrowUpRight size={15} />
            </a>
          ) : (
            <button type="button" className="pa-submit" onClick={authorize}>
              <span>Open Palama Browser again</span>
              <ArrowUpRight size={15} />
            </button>
          )}

          <button type="button" className="pa-ghost" onClick={() => setStatus("ready")}>
            Back
          </button>
        </div>
      )}
    </AuthSplitShell>
  );
}
