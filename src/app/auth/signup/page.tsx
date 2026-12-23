"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Eye, EyeOff } from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import { AuthSplitShell, GoogleMark } from "../_components/AuthSplitShell";

function safeNext(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.includes("@")) return "/dashboard";
  return raw;
}

export default function SignupPage() {
  return (
    <Suspense fallback={<div style={{ minHeight: "100vh", background: "#000" }} />}>
      <SignupPageContent />
    </Suspense>
  );
}

function SignupPageContent() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [pass, setPass] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [acceptedLegal, setAcceptedLegal] = useState(false);

  const router = useRouter();
  const searchParams = useSearchParams() ?? new URLSearchParams();
  const supabase = createClient();

  const nextPath = safeNext(searchParams.get("next"));
  const onboardingNext =
    nextPath !== "/dashboard" ? `/onboarding?next=${encodeURIComponent(nextPath)}` : "/onboarding";

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!acceptedLegal) {
      setError("Please agree to the Terms of Use and Privacy Policy to create an account.");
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
          emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(onboardingNext)}`,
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
        router.push(onboardingNext);
        router.refresh();
        return;
      }

      const verifyParams = new URLSearchParams({ email: email.trim() });
      if (nextPath !== "/dashboard") verifyParams.set("next", nextPath);
      router.push(`/auth/verify?${verifyParams.toString()}`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "An unexpected error occurred.");
      setLoading(false);
    }
  };

  const handleOAuthLogin = async (provider: "google" | "github") => {
    if (!acceptedLegal) {
      setError("Please agree to the Terms of Use and Privacy Policy to create an account.");
      return;
    }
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

  const loginHref =
    nextPath !== "/dashboard" ? `/auth/login?next=${encodeURIComponent(nextPath)}` : "/auth/login";

  return (
    <AuthSplitShell>
      <div>
        <h1 className="pa-title">Create your account</h1>
        <p className="pa-sub">Get started with Palama Co-Worker on your Windows desktop.</p>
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

      <form onSubmit={handleSignup} className="pa-form">
        <div className="pa-field">
          <div className="pa-label-row">
            <label htmlFor="signup-name">Full name</label>
          </div>
          <input
            id="signup-name"
            className="pa-input"
            type="text"
            autoComplete="name"
            placeholder="Your name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            disabled={loading}
          />
        </div>

        <div className="pa-field">
          <div className="pa-label-row">
            <label htmlFor="signup-email">Email address</label>
          </div>
          <input
            id="signup-email"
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
            <label htmlFor="signup-password">Password</label>
          </div>
          <div className="pa-input-wrap">
            <input
              id="signup-password"
              className="pa-input with-toggle"
              type={showPass ? "text" : "password"}
              autoComplete="new-password"
              placeholder="At least 6 characters"
              minLength={6}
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

        <label style={{ display: "flex", alignItems: "flex-start", gap: 10, color: "#b9b9c0", fontSize: 13, lineHeight: 1.6, cursor: "pointer" }}>
          <input type="checkbox" checked={acceptedLegal} onChange={(event) => setAcceptedLegal(event.target.checked)} disabled={loading} required style={{ marginTop: 4, accentColor: "#3977f6" }} />
          <span>I agree to the <Link href="/legal/terms" target="_blank" style={{ color: "#9db8ff" }}>Terms of Use</Link> and <Link href="/legal/privacy" target="_blank" style={{ color: "#9db8ff" }}>Privacy Policy</Link>.</span>
        </label>

        <button type="submit" className="pa-submit" disabled={loading}>
          <span>{loading ? "Creating account..." : "Create account"}</span>
          {!loading && <ArrowRight size={15} />}
        </button>
      </form>

      <p className="pa-foot">
        Already have an account? <Link href={loginHref}>Sign in</Link>
      </p>
    </AuthSplitShell>
  );
}
