"use client";

import React, { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { LanguagePicker, useLabels } from "@/app/_account/locale";
import { auth } from "./copy";
import { localized } from "@/lib/locales";
import "./auth.css";
import Link from "next/link";

export function GoogleMark({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style={{ flexShrink: 0, display: "block" }}>
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.1.74-2.51 1.18-4.22 1.18-3.24 0-5.99-2.19-6.97-5.14H1.02v3.14C3.03 21.18 7.21 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.03 14.03c-.25-.74-.39-1.53-.39-2.34s.14-1.6.39-2.34V6.21H1.02A11.98 11.98 0 0 0 0 11.69c0 1.94.46 3.77 1.02 5.48l4.01-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.8 0 3.41.62 4.68 1.84l3.51-3.51C18.07 1.19 15.3 0 12 0 7.21 0 3.03 2.82 1.02 6.21l4.01 3.14c.98-2.95 3.73-5.14 6.97-5.14Z"
      />
    </svg>
  );
}

export function AuthSplitShell({ children, pairing = false }: { children: React.ReactNode; pairing?: boolean }) {
  const { lang, t } = useLabels(auth);
  return (
    <div className="pa-shell">
      <div className="pa-column">
        <header>
          <Link href={localized(lang, "/")}><img src="/brand/darna.svg" width="164" height="36" alt="PalamaLab" /></Link>
          {!pairing && <LanguagePicker />}
        </header>
        <section className="pa-card" dir={pairing ? "ltr" : undefined} lang={pairing ? "en" : lang}>
          {children}
        </section>
        <div className="pa-policy">
          <Link href="/legal/terms">{t("terms")}</Link>
          <Link href="/legal/privacy">{t("privacy")}</Link>
        </div>
      </div>
      <aside className="pa-poster" aria-hidden="true">
        <img src="/brand/marrakech.webp" alt="" fetchPriority="high" />
        <div dir="rtl" lang="ar">
          مرحبا بيك
          <svg viewBox="0 0 240 22" fill="none" stroke="#4c63f5" strokeLinecap="round">
            <path d="M6 17Q119 -3 233 10" strokeWidth="7"/>
          </svg>
          <svg viewBox="0 0 48 48" fill="none" stroke="#ff8742" strokeWidth="7" strokeLinecap="round">
            <path d="M5 23 11 6M20 31 37 12M30 42 44 37"/>
          </svg>
        </div>
      </aside>
    </div>
  );
}

export function PasswordField({ label, id, children, ...input }: React.InputHTMLAttributes<HTMLInputElement> & {label: string; id: string}) {
  const [visible, setVisible] = useState(false);
  const { t } = useLabels(auth);
  return <div className="pa-field">
    <div className="pa-label-row"><label htmlFor={id}>{label}</label>{children}</div>
    <div className="pa-input-wrap">
      <input id={id} className="pa-input with-toggle" dir="ltr" autoComplete="new-password" required {...input} type={visible ? "text" : "password"} />
      <button type="button" className="pa-eye" onClick={() => setVisible(!visible)} aria-label={t(visible ? "hide" : "show")}>
        {visible ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
    </div>
  </div>;
}

export function AuthLoading() {
  return <div className="pa-loading" aria-busy="true"><img alt="PalamaLab" width="54" height="64" src="/brand/darna-mark.svg" /></div>;
}
