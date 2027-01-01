"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowRight, KeyRound, MailCheck } from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import { useLabels } from "@/app/_account/locale";
import { auth } from "../_components/copy";
import { AuthLoading, AuthSplitShell } from "../_components/AuthSplitShell";

export default function ForgotPasswordPage() {
  return <Suspense fallback={<AuthLoading/>}><RequestReset/></Suspense>;
}

function RequestReset() {
  const { t } = useLabels(auth);
  const expired = useSearchParams()?.has("expired");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  async function requestLink(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const callback = new URL("/auth/callback", window.location.origin);
      callback.searchParams.set("next", "/auth/reset-password");
      const { error } = await createClient().auth.resetPasswordForEmail(email.trim(), { redirectTo: callback.href });
      if (error) throw error;
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("failed"));
    } finally {
      setBusy(false);
    }
  }

  return <AuthSplitShell>
    <div className={sent ? "pa-icon success" : "pa-icon"}>{sent ? <MailCheck size={30}/> : <KeyRound size={29}/>}</div>
    <div role="status">
      <h1 className="pa-title">{t(sent ? "inbox" : "reset")}</h1>
      <p className="pa-sub">{t(sent ? "sent" : "resetHint")} {sent && <bdi dir="ltr">{email.trim()}</bdi>}</p>
    </div>
    {sent ? <>
      <p className="pa-note">{t("spam")}</p>
      <Link className="pa-submit" href="/auth/login">{t("back")}</Link>
      <p className="pa-foot"><button type="button" onClick={() => setSent(false)}>{t("another")}</button></p>
    </> : <>
      {(error || expired) && <p role="alert" className="pa-error">{error || t("expired")}</p>}
      <form onSubmit={requestLink} className="pa-form">
        <div className="pa-field">
          <label htmlFor="reset-email">{t("email")}</label>
          <input id="reset-email" className="pa-input" dir="ltr" type="email" placeholder="name@example.com" autoComplete="email" value={email}
            onChange={e => setEmail(e.target.value)} disabled={busy} required />
        </div>
        <button className="pa-submit" disabled={busy}>{t(busy ? "sending" : "send")}<ArrowRight size={17}/></button>
      </form>
      <p className="pa-foot"><Link href="/auth/login">{t("back")}</Link></p>
    </>}
  </AuthSplitShell>;
}
