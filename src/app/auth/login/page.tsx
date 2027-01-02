"use client";
import { oauthDestination } from '@/lib/coworkerReturn';

import { useLabels } from "@/app/_account/locale";
import { auth } from "../_components/copy";
import { isSafeNextPath } from "@/lib/nextPath";
import Link from "next/link";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import { AuthSplitShell, GoogleMark, AuthLoading, PasswordField } from "../_components/AuthSplitShell";

export default function LoginPage() {
  return (
    <Suspense fallback={<AuthLoading />}>
      <LoginPageContent />
    </Suspense>
  );
}

function LoginPageContent() {
  const { t } = useLabels(auth);
  const router = useRouter();
  const searchParams = useSearchParams() ?? new URLSearchParams();
  const supabase = createClient();

  const initialUrlError = searchParams.get("error") ? t("expired") : null;

  const [email, setEmail] = useState("");
  const [pass, setPass] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(initialUrlError);

  const [showMfa, setShowMfa] = useState(false);
  const [mfaCode, setMfaCode] = useState("");
  const [mfaFactorId, setMfaFactorId] = useState("");

  const nextPath = isSafeNextPath(searchParams.get("next"));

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
        setError(loginError.code === "invalid_credentials" ? t("invalid") : loginError.message);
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
      setError(err instanceof Error ? err.message : t("failed"));
      setLoading(false);
    }
  };

  const handleMfaVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mfaCode.length !== 6) {
      setError(t("mfaHint"));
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
      setError(err instanceof Error ? err.message : t("failed"));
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
          redirectTo: oauthDestination(nextPath),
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
            <h1 className="pa-title">{t("mfa")}</h1>
            <p className="pa-sub">{t("mfaHint")}</p>
          </div>

          {error && <div role="alert" className="pa-error">{error}</div>}

          <form onSubmit={handleMfaVerify} className="pa-form">
            <div className="pa-field">
              <div className="pa-label-row">
                <label htmlFor="mfa-code">{t("code")}</label>
              </div>
              <input
                id="mfa-code"
                className="pa-input"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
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
              <span>{t(loading ? "checking" : "confirm")}</span>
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
            {t("back")}
          </button>
        </>
      ) : (
        <>
          <div>
            <h1 className="pa-title">{t("welcome")}</h1>
            <p className="pa-sub">{t("intro")}</p>
          </div>

          {error && <div role="alert" className="pa-error">{error}</div>}

          <button
            type="button"
            className="pa-oauth"
            onClick={() => handleOAuthLogin("google")}
            disabled={loading}
          >
            <GoogleMark size={18} />
            <span>{t("google")}</span>
          </button>

          <div className="pa-or">{t("or")}</div>
          <form onSubmit={handleLogin} className="pa-form">
            <div className="pa-field">
              <div className="pa-label-row">
                <label htmlFor="login-email">{t("email")}</label>
              </div>
              <input
                id="login-email"
                className="pa-input"
                type="email" dir="ltr"
                autoComplete="email"
                placeholder="name@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                disabled={loading}
              />
            </div>

            <PasswordField label={t("password")} id="login-password" autoComplete="current-password"
              placeholder={t("enter")} value={pass} onChange={e => setPass(e.target.value)} disabled={loading}>
              <Link href="/auth/forgot-password" className="pa-link">{t("forgot")}</Link>
            </PasswordField>

            <button type="submit" className="pa-submit" disabled={loading}>
              <span>{t(loading ? "signing" : "signIn")}</span>
              {!loading && <ArrowRight size={15} />}
            </button>
          </form>

          <p className="pa-foot">
            {t("new")} <Link href={signupHref}>{t("create")}</Link>
          </p>
        </>
      )}
    </AuthSplitShell>
  );
}
