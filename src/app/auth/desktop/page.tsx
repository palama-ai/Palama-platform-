"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, ArrowUpRight, Check, Copy, Laptop, Loader2, LogOut } from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import { AuthSplitShell, GoogleMark } from "../_components/AuthSplitShell";

/**
 * Palama Desktop authorize page (browser OAuth handoff).
 * Enforces email verification and onboarding before returning tokens
 * back to Palama Desktop via palama://auth.
 */
export default function DesktopAuthPage() {
  const [status, setStatus] = useState<"checking" | "ready" | "sent" | "login">("checking");
  const [email, setEmail] = useState<string | null>(null);
  const [isApproved, setIsApproved] = useState<boolean>(false);
  const [coworkerKey, setCoworkerKey] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);
  const [desktopState, setDesktopState] = useState<string | null>(null);
  const [oauthBusy, setOauthBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const router = useRouter();
  const supabase = createClient();

  const ensureCoworkerKey = async () => {
    try {
      const list = await fetch("/api/keys", { cache: "no-store" })
        .then((r) => r.json())
        .catch(() => ({}));
      if (Array.isArray(list.keys) && list.keys.some((k: { revoked?: boolean }) => !k.revoked)) return;
      const res = await fetch("/api/keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Co-Worker" }),
      });
      const j = await res.json().catch(() => ({}));
      if (res.ok && j.key) setCoworkerKey(j.key);
    } catch {}
  };

  useEffect(() => {
    let cancelled = false;
    const reqState = new URLSearchParams(window.location.search).get("state");
    if (reqState && /^[a-zA-Z0-9._-]{8,128}$/.test(reqState)) {
      setDesktopState(reqState);
    }
    const desktopReturnPath = reqState
      ? `/auth/desktop?state=${encodeURIComponent(reqState)}`
      : "/auth/desktop";

    (async () => {
      const { data } = await supabase.auth.getSession();
      if (cancelled) return;
      if (!data.session?.user) {
        setStatus("login");
        return;
      }

      try {
        const res = await fetch("/api/waitlist/status", { cache: "no-store" });
        if (res.ok) {
          const st = await res.json();
          if (cancelled) return;
          if (!st.emailVerified) {
            const qs = new URLSearchParams({
              email: st.email || data.session.user.email || "",
              next: desktopReturnPath,
            });
            router.replace(`/auth/verify?${qs.toString()}`);
            return;
          }
          if (!st.onboardingCompleted && !st.isAdmin) {
            router.replace(`/onboarding?next=${encodeURIComponent(desktopReturnPath)}`);
            return;
          }
          const approvedNow = Boolean(st.approved || st.isAdmin);
          setIsApproved(approvedNow);
          setEmail(st.email || data.session.user.email || null);
          setStatus("ready");
          if (approvedNow) {
            ensureCoworkerKey();
          }
          return;
        }
      } catch {}

      setEmail(data.session.user.email || null);
      setStatus("ready");
    })();
    return () => {
      cancelled = true;
    };
  }, [router, supabase]);

  const selfNext = desktopState
    ? `/auth/desktop?state=${encodeURIComponent(desktopState)}`
    : "/auth/desktop";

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
    await supabase.auth.signOut();
    setEmail(null);
    setCoworkerKey(null);
    setStatus("login");
  };

  const authorize = async () => {
    const { data } = await supabase.auth.getSession();
    const session = data.session;
    if (!session) {
      setStatus("login");
      return;
    }
    const params = new URLSearchParams({
      access_token: session.access_token,
      refresh_token: session.refresh_token,
    });
    const reqState = new URLSearchParams(window.location.search).get("state");
    if (reqState && /^[a-zA-Z0-9._-]{8,128}$/.test(reqState)) {
      params.set("state", reqState);
    }
    setStatus("sent");
    window.location.href = `palama://auth?${params.toString()}`;
  };

  return (
    <AuthSplitShell>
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
          <Laptop size={13} />
          <span>Desktop Handoff</span>
        </div>

        <h1 className="pa-title">
          {status === "sent"
            ? "Opening Palama"
            : status === "login"
            ? "Connect desktop app"
            : isApproved
            ? "Authorize desktop app"
            : "Account queued"}
        </h1>

        <p className="pa-sub">
          {status === "checking" && "Checking your active Palama session..."}
          {status === "login" && "Sign in or create an account to connect Palama Co-Worker on Windows."}
          {status === "ready" &&
            (isApproved
              ? "Confirm authorization to sign in inside the Palama Desktop application."
              : "Your profile is saved. Return to Palama Desktop to view your waitlist status.")}
          {status === "sent" && "Your session is ready. Switch back to the Palama Desktop window if it is already in focus."}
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
              <span style={{ color: "#ffffff", fontWeight: 500, wordBreak: "break-all", textAlign: "right" }}>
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
                fontSize: "0.86rem",
              }}
            >
              <span style={{ color: "#71717a" }}>Status</span>
              <span style={{ color: "#f4f4f5", fontWeight: 500 }}>
                {isApproved ? "Authorized" : "Early Access Queue"}
              </span>
            </div>
          </div>

          <button type="button" className="pa-submit" onClick={authorize}>
            <span>{isApproved ? "Authorize & Open Palama" : "Return to Palama Desktop"}</span>
            <ArrowUpRight size={15} />
          </button>

          {isApproved && coworkerKey && (
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 10,
                padding: "14px 16px",
                border: "1px solid rgba(255,255,255,0.12)",
                borderRadius: 12,
                background: "rgba(12,12,15,0.7)",
              }}
            >
              <div style={{ fontSize: "0.82rem", color: "#a1a1aa" }}>
                Co-Worker API key (shown once):
              </div>
              <code
                style={{
                  fontFamily: "monospace",
                  fontSize: "0.78rem",
                  color: "#ffffff",
                  wordBreak: "break-all",
                  userSelect: "all",
                }}
              >
                {coworkerKey}
              </code>
              <button
                type="button"
                className="pa-ghost"
                style={{
                  height: 36,
                  width: "fit-content",
                  padding: "0 14px",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  fontSize: "0.82rem",
                }}
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(coworkerKey);
                    setCopiedKey(true);
                    setTimeout(() => setCopiedKey(false), 2000);
                  } catch {}
                }}
              >
                {copiedKey ? <Check size={13} /> : <Copy size={13} />}
                <span>{copiedKey ? "Copied" : "Copy key"}</span>
              </button>
            </div>
          )}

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
              Session handed off to desktop app
            </span>
          </div>

          <button type="button" className="pa-submit" onClick={authorize}>
            <span>Open Palama Desktop again</span>
            <ArrowUpRight size={15} />
          </button>

          <button type="button" className="pa-ghost" onClick={() => setStatus("ready")}>
            Back
          </button>
        </div>
      )}
    </AuthSplitShell>
  );
}
