"use client";
import { useLabels } from "@/app/_account/locale";
import { auth } from "../_components/copy";
import { isSafeNextPath } from "@/lib/nextPath";
import Link from "next/link";
import { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AuthSplitShell, AuthLoading } from "../_components/AuthSplitShell";
import { ArrowRight, MailCheck, Check } from "lucide-react";
import { createClient } from "@/utils/supabase/client";


export default function VerifyPage() {
  return (
    <Suspense fallback={<AuthLoading />}>
      <VerifyPageContent />
    </Suspense>
  );
}

function VerifyPageContent() {
  const { t } = useLabels(auth);
  const [sending, setSending] = useState(false);
  const [resent, setResent] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [checking, setChecking] = useState(false);
  const [verified, setVerified] = useState(false);
  const [notice, setNotice] = useState<"pending" | "failed" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const router = useRouter();
  const searchParams = useSearchParams() ?? new URLSearchParams();
  const email = (searchParams.get("email") || "").trim();
  const nextPath = isSafeNextPath(searchParams.get("next"));

  const supabase = createClient();

  const checkVerificationStatus = useCallback(
    async (manual = false) => {
      if (manual) {
        setChecking(true);
        setNotice(null);
        setError(null);
      }
      try {
        const { data } = await supabase.auth.getUser();
        if (data?.user && (data.user.email_confirmed_at || data.user.confirmed_at)) {
          setVerified(true);
          router.replace(nextPath);
          return;
        }
        if (manual) {
          setNotice("pending");
        }
      } catch {
        if (manual) {
          setNotice("failed");
        }
      } finally {
        if (manual) setChecking(false);
      }
    },
    [nextPath, router, supabase]
  );

  // Poll automatically every 3 seconds + on window focus (catches link clicked in another tab)
  useEffect(() => {
    // The auth subscription supplies the initial session on mount.
    const id = setInterval(() => checkVerificationStatus(false), 3000);
    const onFocus = () => checkVerificationStatus(false);
    window.addEventListener("focus", onFocus);

    const { data: authSub } = supabase.auth.onAuthStateChange((_evt, sess) => {
      if (sess?.user && (sess.user.email_confirmed_at || sess.user.confirmed_at)) {
        setVerified(true);
        router.replace(nextPath);
      }
    });

    return () => {
      clearInterval(id);
      window.removeEventListener("focus", onFocus);
      authSub.subscription.unsubscribe();
    };
  }, [checkVerificationStatus, nextPath, router, supabase]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const handleResend = async () => {
    if (!email || cooldown > 0 || sending || verified) return;
    setSending(true);
    setResent(false);
    setError(null);
    setNotice(null);
    try {
      const { error: resendError } = await supabase.auth.resend({
        type: "signup",
        email,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`,
        },
      });
      if (resendError) {
        setError(resendError.message);
        return;
      }
      setResent(true);
      setCooldown(30);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t("failed"));
    } finally {
      setSending(false);
    }
  };

  const loginUrl = `/auth/login?next=${encodeURIComponent(nextPath)}`;

  return (
    <AuthSplitShell>
      <div className={verified ? "pa-icon success" : "pa-icon"}>{verified ? <Check size={30}/> : <MailCheck size={30}/>}</div>
      <div>
        <h1 className="pa-title">{t(verified ? "verified" : "verify")}</h1>
        {!verified && <p className="pa-sub">{t(email ? "open" : "noAddress")} {email && <bdi dir="ltr">{email}</bdi>}</p>}
      </div>
      {error && <p className="pa-error" role="alert">{error}</p>}
      {!verified && (notice || resent) && <p className={notice ? "pa-note" : "pa-note success"} role="status">{t(notice || "resent")}</p>}
      <button type="button" className="pa-submit" onClick={() => checkVerificationStatus(true)} disabled={checking || verified}>
        {t(verified ? "verified" : checking ? "checking" : "clicked")}<ArrowRight size={17}/>
      </button>
      {email && !verified && <button type="button" className="pa-ghost" onClick={handleResend} disabled={cooldown > 0 || sending}>
        {t(sending ? "sending" : "resend")} {cooldown > 0 && <bdi dir="ltr">0:{String(cooldown).padStart(2, "0")}</bdi>}
      </button>}
      <p className="pa-foot"><Link href={loginUrl}>{t("back")}</Link></p>
    </AuthSplitShell>
  );
}
