"use client";

import { useRef, useState, type FormEvent } from "react";
import { ArrowRight, Check, ChevronDown, LoaderCircle, X } from "lucide-react";
import { countries, interests, platforms, validateSignup, type SignupField } from "@/lib/milo-signup";
import type { Language } from "@/lib/locales";
import Milo from "./Milo";
import { waitlistCopy } from "./waitlistCopy";
import s from "./waitlist.module.css";

function countryOptions(locale: Language) {
  const names = new Intl.DisplayNames(locale, { type: "region" });
  const sorter = new Intl.Collator(locale);
  return countries.map(code => ({ code, label: names.of(code) ?? code }))
    .sort((a, b) => sorter.compare(a.label, b.label));
}

export default function Waitlist({ lang }: { lang: Language }) {
  const copy = waitlistCopy[lang];
  const dialog = useRef<HTMLDialogElement>(null);
  const done = useRef<HTMLButtonElement>(null);
  const [options, setOptions] = useState<ReturnType<typeof countryOptions>>([]);
  const [state, setState] = useState<"ready" | "pending" | "joined">("ready");
  const [error, setError] = useState<SignupField | "limited" | "failed" | null>(null);
  const pending = state === "pending";
  const joined = state === "joined";
  const devices = { android: "Android", ios: "iPhone", ipados: "iPad", other: copy.other };

  function open() {
    if (!options.length) setOptions(countryOptions(lang));
    dialog.current?.showModal();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || joined) return;
    const form = event.currentTarget;
    const values = new FormData(form);
    const result = validateSignup({ ...Object.fromEntries(values), locale: lang, consent: values.has("consent") });
    if ("error" in result) {
      const field = result.error;
      setError(field === "invalid" ? "failed" : field);
      form.querySelector<HTMLElement>(`[name="${field}"]`)?.focus();
      return;
    }

    setState("pending");
    setError(null);
    try {
      const response = await fetch("/api/milo/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(result.data),
        signal: AbortSignal.timeout(15000),
      });
      if (response.ok && (await response.json()).success === true) {
        setState("joined");
        requestAnimationFrame(() => {
          if (dialog.current?.open) done.current?.focus({ preventScroll: true });
        });
        return;
      }
      setError(response.status === 429 ? "limited" : "failed");
    } catch {
      setError("failed");
    }
    setState("ready");
  }

  function fieldProps(field: SignupField) {
    return {
      name: field,
      required: field !== "interest",
      "aria-invalid": error === field,
      "aria-describedby": error === field ? "signup-error" : undefined,
    };
  }

  return (
    <>
      <button className={s.join} onClick={open} type="button" aria-haspopup="dialog">
        {joined ? <><Check size={19} aria-hidden="true" />{copy.success}</> :
          <>{copy.join}<ArrowRight className={s.arrow} size={19} aria-hidden="true" /></>}
      </button>
      <dialog className={s.dialog} ref={dialog} aria-labelledby="signup-title" aria-describedby="signup-intro"
        onClick={event => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
        <div className={s.panel}>
          <button className={s.close} type="button" aria-label={copy.close} onClick={() => dialog.current?.close()}>
            <X size={19} aria-hidden="true" />
          </button>
          <div className={s.head}>
            <Milo happy={joined} />
            <h2 id="signup-title">{joined ? copy.success : copy.title}</h2>
          </div>
          <p id="signup-intro">{joined ? copy.thanks : copy.intro}</p>
          {joined ? (
            <button type="button" ref={done} className={s.submit} onClick={() => dialog.current?.close()}>{copy.done}</button>
          ) : (
            <form onSubmit={submit} onInput={() => setError(null)} method="post" noValidate aria-busy={pending}>
              <fieldset className={s.fields} disabled={pending}>
                <label>{copy.name}
                  <input {...fieldProps("name")} type="text" autoComplete="given-name" maxLength={80} dir="auto" />
                </label>
                <label>{copy.email}
                  <input {...fieldProps("email")} type="email" autoComplete="email" autoCapitalize="none" spellCheck={false}
                    maxLength={254} dir="ltr" placeholder="you@example.com" />
                </label>
                <label>{copy.country}
                  <span className={s.select}>
                    <select {...fieldProps("country")} autoComplete="country" defaultValue="">
                      <option value="" disabled>{copy.choose}</option>
                      {options.map(({ code, label }) => <option key={code} value={code}>{label}</option>)}
                    </select>
                    <ChevronDown size={17} aria-hidden="true" />
                  </span>
                </label>
                <fieldset className={s.platforms}>
                  <legend>{copy.platform}</legend>
                  <div>
                    {platforms.map(key => (
                      <label key={key}>
                        <input type="radio" value={key} {...fieldProps("platform")} />
                        <span>{devices[key]}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
                <label>{copy.interest}
                  <span className={s.select}>
                    <select {...fieldProps("interest")} defaultValue="">
                      <option value="">{copy.choose}</option>
                      {interests.map(key => <option key={key} value={key}>{copy.reasons[key]}</option>)}
                    </select>
                    <ChevronDown size={17} aria-hidden="true" />
                  </span>
                </label>
                <div className={s.notice}>
                  <input id="signup-consent" type="checkbox" {...fieldProps("consent")} />
                  <span><label htmlFor="signup-consent">{copy.consent}</label>{" "}
                    <a href="/legal/privacy" target="_blank" rel="noopener noreferrer">{copy.privacy}</a>
                  </span>
                </div>
              </fieldset>
              {error && <p className={s.error} id="signup-error" role="alert">
                {error === "limited" || error === "failed" ? copy[error] : copy.errors[error]}
              </p>}
              <button type="submit" className={s.submit} disabled={pending}>
                {pending ? <><LoaderCircle size={18} aria-hidden="true" />{copy.pending}</> : copy.join}
              </button>
            </form>
          )}
        </div>
      </dialog>
    </>
  );
}
