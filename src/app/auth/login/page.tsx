"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Eye, EyeOff } from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import { AuthSplitShell, GoogleMark } from "../_components/AuthSplitShell";

export default function LoginPage() {
  return (
    <Suspense fallback={<div style={{ minHeight: "100vh", background: "#000" }} />}>
      <LoginPageContent />
    </Suspense>
  );
}

function LoginPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams() ?? new URLSearchParams();
  const supabase = createClient();

  const initialUrlError = searchParams.get("error");

  const [email, setEmail] = useState("");
  const [pass, setPass] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(initialUrlError);

  const [showMfa, setShowMfa] = useState(false);
  const [mfaCode, setMfaCode] = useState("");
  const [mfaFactorId, setMfaFactorId] = useState("");

  const nextPath = (() => {
    const n = searchParams.get("next") || "/dashboard";
    return n.startsWith("/") && !n.startsWith("//") ? n : "/dashboard";
  })();

  const routeAfterAuth = async (fallbackEmail: string) => {
    try {
      const res = await fetch("/api/waitlist/status", { cache: "no-store" });
      if (res.ok) {
        const st = await res.json();
        if (!st.emailVerified) {
          const qs = new URLSearchParams({ email: st.email || fallbackEmail });
          if (nextPath !== "/dashboard") qs.set("next", nextPath);
          router.push(`/auth/verify?${qs.toString()}`);
          return;
        }
        if (!st.onboardingCompleted && !st.isAdmin) {
          const qs = nextPath !== "/dashboard" ? `?next=${encodeURIComponent(nextPath)}` : "";
          router.push(`/onboarding${qs}`);
          return;
        }
      }
    } catch {}
    router.push(nextPath);
    router.refresh();
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const { error: loginError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password: pass,
      });

      if (loginError) {
        if (/email not confirmed/i.test(loginError.message)) {
          const qs = new URLSearchParams({ email: email.trim() });
          if (nextPath !== "/dashboard") qs.set("next", nextPath);
          router.push(`/auth/verify?${qs.toString()}`);
          return;
        }
        setError(loginError.message);
        setLoading(false);
        return;
      }

      const { data: aalData, error: aalError } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (aalError) throw aalError;

      if (aalData.currentLevel === "aal1" && aalData.nextLevel === "aal2") {
        const { data: factors, error: factorsError } = await supabase.auth.mfa.listFactors();
        if (factorsError) throw factorsError;

        const activeFactor = factors.totp.find((f: { status?: string }) => f.status === "verified");
        if (activeFactor) {
          setMfaFactorId(activeFactor.id);
          setShowMfa(true);
          setLoading(false);
          return;
        }
      }

      await routeAfterAuth(email.trim());
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "An unexpected error occurred.");
      setLoading(false);
    }
  };

  const handleMfaVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mfaCode.length !== 6) {
      setError("Verification code must be 6 digits.");
      return;
    }
    setLoading(true);
    setError(null);

    try {
      const { data: challengeData, error: challengeError } = await supabase.auth.mfa.challenge({
        factorId: mfaFactorId,
      });
      if (challengeError) throw challengeError;

      const { error: verifyError } = await supabase.auth.mfa.verify({
        factorId: mfaFactorId,
        challengeId: challengeData.id,
        code: mfaCode,
      });
      if (verifyError) throw verifyError;

      await routeAfterAuth(email.trim());
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to verify 2FA code.");
      setLoading(false);
    }
  };

  const handleOAuthLogin = async (provider: "google" | "github") => {
    setError(null);
    setLoading(true);
    try {
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`,
        },
      });
      if (oauthError) throw oauthError;
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : `Could not authenticate with ${provider}.`);
      setLoading(false);
    }
  };

  const signupHref =
    nextPath !== "/dashboard" ? `/auth/signup?next=${encodeURIComponent(nextPath)}` : "/auth/signup";

  return (
    <AuthSplitShell>
      {showMfa ? (
        <>
          <div>
            <h1 className="pa-title">Two-factor check</h1>
            <p className="pa-sub">Enter the 6-digit code from your authenticator app.</p>
          </div>

          {error && <div className="pa-error">{error}</div>}

          <form onSubmit={handleMfaVerify} className="pa-form">
            <div className="pa-field">
              <div className="pa-label-row">
                <label htmlFor="mfa-code">Verification code</label>
              </div>
              <input
                id="mfa-code"
                className="pa-input"
                type="text"
                inputMode="numeric"
                placeholder="000000"
                maxLength={6}
                value={mfaCode}
                onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, ""))}
                required
                disabled={loading}
                autoFocus
                style={{ letterSpacing: "0.24em", textAlign: "center", fontWeight: 600 }}
              />
            </div>

            <button type="submit" className="pa-submit" disabled={loading}>
              <span>{loading ? "Verifying..." : "Verify & Sign in"}</span>
              {!loading && <ArrowRight size={15} />}
            </button>
          </form>

          <button
            type="button"
            className="pa-ghost"
            onClick={() => {
              setShowMfa(false);
              setMfaCode("");
              setError(null);
            }}
            disabled={loading}
          >
            Back to sign in
          </button>
        </>
      ) : (
        <>
          <div>
            <h1 className="pa-title">Sign in to Palama</h1>
            <p className="pa-sub">Access your desktop workspace, linked devices, and keys.</p>
          </div>

          {error && <div className="pa-error">{error}</div>}

          <button
            type="button"
            className="pa-oauth"
            onClick={() => handleOAuthLogin("google")}
            disabled={loading}
          >
            <GoogleMark size={18} />
            <span>Continue with Google</span>
          </button>

          <form onSubmit={handleLogin} className="pa-form">
            <div className="pa-field">
              <div className="pa-label-row">
                <label htmlFor="login-email">Email address</label>
              </div>
              <input
                id="login-email"
                className="pa-input"
                type="email"
                autoComplete="email"
                placeholder="name@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                disabled={loading}
              />
            </div>

            <div className="pa-field">
              <div className="pa-label-row">
                <label htmlFor="login-password">Password</label>
                <Link href="/auth/forgot-password" className="pa-link">
                  Forgot password?
                </Link>
              </div>
              <div className="pa-input-wrap">
                <input
                  id="login-password"
                  className="pa-input with-toggle"
                  type={showPass ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={pass}
                  onChange={(e) => setPass(e.target.value)}
                  required
                  disabled={loading}
                />
                <button
                  type="button"
                  className="pa-eye"
                  onClick={() => setShowPass((v) => !v)}
                  aria-label={showPass ? "Hide password" : "Show password"}
                >
                  {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <button type="submit" className="pa-submit" disabled={loading}>
              <span>{loading ? "Signing in..." : "Sign in"}</span>
              {!loading && <ArrowRight size={15} />}
            </button>
          </form>

          <p className="pa-foot">
            New to Palama? <Link href={signupHref}>Create an account</Link>
          </p>
        </>
      )}
    </AuthSplitShell>
  );
}
