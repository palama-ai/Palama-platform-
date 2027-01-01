"use client";

import { createContext, useContext, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Check, Copy, Download, LogOut, Search, Settings, ShieldCheck, X } from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import { localized } from "@/lib/locales";
import { LanguagePicker, useLabels } from "@/app/_account/locale";
import { auth } from "@/app/auth/_components/copy";
import { copy } from "./copy";
import s from "./dashboard.module.css";

type Profile = { id: string; name: string; email: string; isAdmin: boolean };
const Account = createContext<Profile | null>(null);
export function useProfile() {
  const profile = useContext(Account);
  if (!profile) throw new Error("Missing dashboard profile");
  return profile;
}

export function DashboardShell({ profile, children }: { profile: Profile; children: ReactNode }) {
  const { lang, t } = useLabels(copy);
  const path = usePathname();
  const [name, setName] = useState(profile.name);
  const settings = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const account = { ...profile, name };
  return <Account.Provider value={account}>
    <div className={s.shell}>
      <header className={s.header}>
        <div className={s.top}>
          <Link href={localized(lang, "/")} className={s.logo}><img alt="PalamaLab" src="/brand/palamalab-wordmark.svg" width="920" height="182" /></Link>
          <nav>
            <Link href="/dashboard" aria-current={path === "/dashboard" ? "page" : undefined}>{t("overview")}</Link>
            <Link href="/dashboard/devices" aria-current={path === "/dashboard/devices" ? "page" : undefined}>{t("devices")}</Link>
            <Link href={localized(lang, "/pricing")}>{t("plans")}</Link>
            {profile.isAdmin && <Link href="/admin"><ShieldCheck size={16}/>{t("admin")}</Link>}
          </nav>
          <div className={s.tools}>
            <button className={s.icon} onClick={() => window.dispatchEvent(new Event("palama:open-search"))}
              aria-label={t("search")} title={t("search") + " (Ctrl K)"}><Search size={19}/></button>
            <LanguagePicker/>
            <button className={s.account} title={t("settings")} aria-label={t("settings")} aria-haspopup="dialog"
              onClick={() => { setOpen(true); settings.current?.showModal(); }}>
              <span>{Array.from(name)[0]?.toUpperCase()}</span><Settings size={17}/>
            </button>
          </div>
        </div>
      </header>
      <div className={s.content}>{children}</div>
      <dialog ref={settings} className={s.dialog} aria-labelledby="settings-title" onClose={() => setOpen(false)}
        onClick={e => { if (e.target === e.currentTarget) settings.current?.close(); }}>
        {open && <AccountSettings onClose={() => settings.current?.close()} onName={setName}/>}
      </dialog>
    </div>
  </Account.Provider>;
}

function AccountSettings({ onClose, onName }: { onClose: () => void; onName: (name: string) => void }) {
  const { t } = useLabels(copy);
  const { t: a } = useLabels(auth);
  const profile = useProfile();
  const [name, setName] = useState(profile.name);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState("");
  const [copied, setCopied] = useState(false);
  const [notice, setNotice] = useState<{ error?: boolean; text: string } | null>(null);

  async function perform(action: string, run: () => Promise<void>) {
    if (busy) return;
    setBusy(action);
    setNotice(null);
    try { await run(); }
    catch { setNotice({ error: true, text: t("failed") }); }
    finally { setBusy(""); }
  }

  function save(kind: "name" | "password") {
    return perform(kind, async () => {
      if (kind === "password" && password !== confirm) return setNotice({ error: true, text: a("mismatch") });
      const { error } = await createClient().auth.updateUser(kind === "name" ? { data: { full_name: name.trim() } } : { password });
      if (error) return setNotice({ error: true, text: error.message });
      if (kind === "name") onName(name.trim());
      else { setPassword(""); setConfirm(""); }
      setNotice({ text: kind === "name" ? t("saved") : a("updated") });
    });
  }

  async function exportData() {
    const response = await fetch("/api/account/export", { cache: "no-store" });
    if (!response.ok) throw new Error();
    const blob = new Blob([JSON.stringify(await response.json(), null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "palama-data-" + new Date().toISOString().slice(0, 10) + ".json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return <div className={s.settings}>
    <div className={s.row}><h2 id="settings-title">{t("settings")}</h2>
      <button type="button" className={s.icon} aria-label={t("close")} onClick={onClose}><X size={19}/></button>
    </div>
    <bdi>{profile.email}</bdi>
    <form onSubmit={e => { e.preventDefault(); void save("name"); }}>
      <label>{a("name")}<input value={name} autoComplete="name" required onChange={e => setName(e.target.value)} /></label>
      <div className={s.actions}>
        <button className={s.primary} disabled={!!busy || !name.trim()}>{busy === "name" ? a("saving") : t("save")}</button>
        <button type="button" className={s.secondary} disabled={!!busy} onClick={() => perform("copy", async () => {
          await navigator.clipboard.writeText(profile.id);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        })}>{copied ? <Check size={15}/> : <Copy size={15}/>}{t(copied ? "copied" : "id")}</button>
      </div>
    </form>
    <form onSubmit={e => { e.preventDefault(); void save("password"); }}>
      <div className={s.pair}>
        <label>{a("newPassword")}<input type="password" autoComplete="new-password" placeholder={a("minimum8")} minLength={8} required value={password} onChange={e => setPassword(e.target.value)}/></label>
        <label>{a("repeat")}<input type="password" autoComplete="new-password" minLength={8} required value={confirm} onChange={e => setConfirm(e.target.value)}/></label>
      </div>
      <button className={s.secondary} disabled={!!busy}>{a(busy === "password" ? "saving" : "update")}</button>
    </form>
    {notice && <p className={notice.error ? s.error : s.success} role="status">{notice.text}</p>}
    <div className={s.row}>
      <button className={s.text} disabled={!!busy} onClick={() => perform("export", exportData)}><Download size={16}/>{busy === "export" ? t("loading") : t("export")}</button>
      <button className={s.danger} disabled={!!busy} onClick={() => perform("logout", async () => {
        const { error } = await createClient().auth.signOut();
        if (error) throw error;
        window.location.replace("/");
      })}><LogOut size={16}/>{t("logout")}</button>
    </div>
  </div>;
}
