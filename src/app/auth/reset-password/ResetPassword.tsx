"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, LockKeyhole } from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import { useLabels } from "@/app/_account/locale";
import { auth } from "../_components/copy";
import { AuthSplitShell, PasswordField } from "../_components/AuthSplitShell";

export default function ResetPassword({accountId, email}: {accountId: string; email?: string}) {
  const { t } = useLabels(auth);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (password !== confirm) return setError(t("mismatch"));
    setError("");
    setBusy(true);
    try {
      const client = createClient();
      const { data: { user } } = await client.auth.getUser();
      if (user?.id !== accountId) return setError(t("expired"));
      const { error } = await client.auth.updateUser({ password });
      if (error) throw error;
      setPassword("");
      setConfirm("");
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("failed"));
    } finally {
      setBusy(false);
    }
  }
  return <AuthSplitShell>
    <div className={done ? "pa-icon success" : "pa-icon"}>{done ? <Check size={30}/> : <LockKeyhole size={29}/>}</div>
    <div role="status">
      <h1 className="pa-title">{t(done ? "updated" : "change")}</h1>
      {email && <p className="pa-sub"><bdi dir="ltr">{email}</bdi></p>}
    </div>
    {done ? <Link href="/dashboard" className="pa-submit">{t("go")}</Link> :
      <form onSubmit={save} className="pa-form">
        <PasswordField label={t("newPassword")} id="new" value={password} onChange={e => setPassword(e.target.value)}
          minLength={8} placeholder={t("minimum8")} disabled={busy} />
        <PasswordField label={t("repeat")} id="repeat" value={confirm} onChange={e => setConfirm(e.target.value)}
          minLength={8} disabled={busy} />
        {error && <p className="pa-error" role="alert">{error}</p>}
        <button className="pa-submit" disabled={busy}>{t(busy ? "saving" : "update")}</button>
      </form>}
  </AuthSplitShell>;
}
