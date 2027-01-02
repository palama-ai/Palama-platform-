"use client";
import { oauthDestination } from '@/lib/coworkerReturn';

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, ArrowUpRight, Check, Laptop, Smartphone, Loader2, LogOut } from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import { AuthSplitShell, GoogleMark } from "../_components/AuthSplitShell";

/**
 * Palama Co-Worker authorize page (browser OAuth handoff).
 * Enforces email verification before returning tokens
 * back to Palama Co-Worker via palama://auth.
 */
export default function DesktopAuthPage() {
  const [status, setStatus] = useState<"checking" | "ready" | "sent" | "login">("checking");
  const [email, setEmail] = useState<string | null>(null);
  const [isApproved, setIsApproved] = useState<boolean>(false);
  const query = typeof window === 'undefined' ? null : new URLSearchParams(window.location.search);
  const state = query?.get('state');
  const mode = query?.get('client');
  const mobile = mode === 'mobile' || mode === 'preview';
  const [ticket, setTicket] = useState('');
  const [copied, setCopied] = useState(false);
  const [opening, setOpening] = useState(false);
  const desktopState = state && /^[a-zA-Z0-9._-]{8,128}$/.test(state) ? state : null;
  const [oauthBusy, setOauthBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const router = useRouter();
  const supabase = createClient();

  const selfNext = desktopState
    ? '/auth/desktop?state=' + desktopState + (mobile ? '&client=' + mode : '')
    : '/auth/desktop';

  useEffect(() => {
    let cancelled = false;
    const desktopReturnPath = selfNext;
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
          const approvedNow = Boolean(st.approved || st.isAdmin);
          setIsApproved(approvedNow);
          setEmail(st.email || data.session.user.email || null);
          setStatus("ready");
          return;
        }
      } catch {}

      setEmail(data.session.user.email || null);
      setStatus("ready");
    })();
    return () => {
      cancelled = true;
    };
  }, [router, supabase, selfNext]);

  const handleGoogleConnect = async () => {
    setError(null);
    setOauthBusy(true);
    try {
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: oauthDestination(selfNext),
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
    await supabase.auth.signOut({ scope: "local" });
    setEmail(null);
    setStatus("login");
  };

  const authorize = async () => {
    const { data } = await supabase.auth.getSession();
    const session = data.session;
    if (!session) {
      setStatus("login");
      return;
    }
    if (mobile) {
      if (!desktopState || !/^[a-f0-9]{64}$/.test(desktopState)) {
        setError('Start a new sign-in from Palama Co-Worker.'); return;
      }
      setOpening(true); setError(null); setCopied(false);
      try {
        const res = await fetch('/api/auth/coworker', {
          method:'POST', headers:{'Content-Type':'application/json'},
          body:JSON.stringify({challenge:desktopState}),
        });
        if (!res.ok) throw Error();
        const { ticket: sealed } = await res.json();
        if (!sealed) throw Error();
        setTicket(sealed);
        setStatus('sent');
        if (mode === 'mobile') window.location.href = 'palama-coworker://signin#' + sealed;
      } catch { setError('Could not connect. Refresh and try again.'); }
      finally { setOpening(false); }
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
    <AuthSplitShell pairing>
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
            color: "#51586b",
            marginBottom: 10,
          }}
        >
          {mobile ? <Smartphone size={13} /> : <Laptop size={13} />}
          <span>PalamaLab</span>
        </div>

        <h1 className="pa-title">
          {status === "sent"
            ? mode === "preview" ? "Return to Expo Go" : "Opening Palama Co-Worker"
            : status === "login"
            ? "Connect Palama Co-Worker"
            : isApproved
            ? "Connect Palama Co-Worker"
            : "Check your connection"}
        </h1>

        <p className="pa-sub">
          {status === "checking" && "Checking your active Palama session..."}
          {status === "login" && "Sign in or create an account to connect Palama Co-Worker."}
          {status === "ready" &&
            (isApproved
              ? "Confirm this account to continue in Palama Co-Worker."
              : "We could not verify your account. Refresh this page to try again.")}
          {status === "sent" && (mode === "preview" ? "Copy the temporary pass, switch to Expo Go and tap Finish sign-in within two minutes. Never share this pass." : "Switch back to Palama Co-Worker to continue.")}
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
            border: "1px solid rgba(20,24,39,0.1)",
            background: "rgba(76,99,245,0.03)",
            color: "#192243",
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
              borderTop: "1px solid rgba(20,24,39,0.1)",
              borderBottom: "1px solid rgba(20,24,39,0.1)",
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
                borderBottom: "1px solid rgba(76,99,245,0.06)",
                fontSize: "0.86rem",
              }}
            >
              <span style={{ color: "#51586b" }}>Account</span>
              <span style={{ color: "#141827", fontWeight: 500, wordBreak: "break-all", textAlign: "right" }}>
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
              <span style={{ color: "#51586b" }}>Status</span>
              <span style={{ color: "#141827", fontWeight: 500 }}>
                {isApproved ? "Authorized" : "Access unverified"}
              </span>
            </div>
          </div>

          <button type="button" className="pa-submit" disabled={opening} onClick={authorize}>
            <span>{opening ? "Connecting…" : mode === "preview" ? "Connect to Expo Go" : "Open Palama Co-Worker"}</span>
            <ArrowUpRight size={15} />
          </button>

          <button
            type="button"
            onClick={handleSwitchAccount}
            style={{
              background: "transparent",
              border: "none",
              color: "#51586b",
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
              border: "1px solid rgba(20,24,39,0.14)",
              background: "rgba(76,99,245,0.04)",
              width: "fit-content",
            }}
          >
            <span
              style={{
                width: 20,
                height: 20,
                borderRadius: 9999,
                background: "#141827",
                color: "#fff",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Check size={12} strokeWidth={2.5} />
            </span>
            <span style={{ fontSize: "0.88rem", color: "#141827", fontWeight: 500 }}>
              Palama Co-Worker
            </span>
          </div>

          {mode === "preview" ? <button type="button" className="pa-submit" onClick={async () => { try { await navigator.clipboard.writeText("palama-pass." + ticket); setCopied(true); } catch { setError("Allow clipboard access and retry."); } }}>{copied ? "Copied" : "Copy temporary pass"}</button> : <button type="button" className="pa-submit" disabled={opening} onClick={authorize}>
            <span>Open Palama Co-Worker again</span>
            <ArrowUpRight size={15} />
          </button>}

          <button type="button" className="pa-ghost" onClick={() => setStatus("ready")}>
            Back
          </button>
        </div>
      )}
    </AuthSplitShell>
  );
}
