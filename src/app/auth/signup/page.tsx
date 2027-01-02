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


export default function SignupPage() {
  return (
    <Suspense fallback={<AuthLoading />}>
      <SignupPageContent />
    </Suspense>
  );
}

function SignupPageContent() {
  const { t } = useLabels(auth);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [pass, setPass] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [acceptedLegal, setAcceptedLegal] = useState(false);

  const router = useRouter();
  const searchParams = useSearchParams() ?? new URLSearchParams();
  const supabase = createClient();

  const nextPath = isSafeNextPath(searchParams.get("next"));

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!acceptedLegal) {
      setError(t("consent"));
      return;
    }
    setLoading(true);
    setError(null);

    try {
      const { data: signupData, error: signupError } = await supabase.auth.signUp({
        email: email.trim(),
        password: pass,
        options: {
          data: {
            full_name: name.trim(),
          },
          emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`,
        },
      });

      if (signupError) {
        setError(signupError.message);
        setLoading(false);
        return;
      }

      const confirmedNow = Boolean(
        signupData?.session &&
          (signupData?.user?.email_confirmed_at ||
            (signupData?.user as { confirmed_at?: string } | undefined)?.confirmed_at)
      );
      if (confirmedNow) {
        router.push(nextPath);
        router.refresh();
        return;
      }

      const verifyParams = new URLSearchParams({ email: email.trim() });
      if (nextPath !== "/dashboard") verifyParams.set("next", nextPath);
      router.push(`/auth/verify?${verifyParams.toString()}`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t("failed"));
      setLoading(false);
    }
  };

  const handleOAuthLogin = async (provider: "google" | "github") => {
    if (!acceptedLegal) {
      setError(t("consent"));
      return;
    }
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

  const loginHref =
    nextPath !== "/dashboard" ? `/auth/login?next=${encodeURIComponent(nextPath)}` : "/auth/login";

  return (
    <AuthSplitShell>
      <div>
        <h1 className="pa-title">{t("create")}</h1>
        <p className="pa-sub">{t("start")}</p>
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
      <form onSubmit={handleSignup} className="pa-form">
        <div className="pa-field">
          <div className="pa-label-row">
            <label htmlFor="signup-name">{t("name")}</label>
          </div>
          <input
            id="signup-name"
            className="pa-input"
            type="text"
            autoComplete="name"
            placeholder={t("yourName")}
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            disabled={loading}
          />
        </div>

        <div className="pa-field">
          <div className="pa-label-row">
            <label htmlFor="signup-email">{t("email")}</label>
          </div>
          <input
            id="signup-email"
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

        <PasswordField label={t("password")} id="signup-password" minLength={6} placeholder={t("minimum")}
          value={pass} onChange={e => setPass(e.target.value)} disabled={loading} />

        <label className="pa-legal">
          <input type="checkbox" checked={acceptedLegal} onChange={e => setAcceptedLegal(e.target.checked)} disabled={loading} required />
          <span>{t("agree")}<Link href="/legal/terms" target="_blank">{t("terms")}</Link>{t("and")}<Link href="/legal/privacy" target="_blank">{t("privacy")}</Link>{t("agreeEnd")}</span>
        </label>

        <button type="submit" className="pa-submit" disabled={loading}>
          <span>{t(loading ? "creating" : "create")}</span>
          {!loading && <ArrowRight size={15} />}
        </button>
      </form>

      <p className="pa-foot">
        {t("member")} <Link href={loginHref}>{t("signIn")}</Link>
      </p>
    </AuthSplitShell>
  );
}
