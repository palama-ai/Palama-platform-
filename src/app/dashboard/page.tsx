"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowUpRight, BadgeCheck, RefreshCw } from "lucide-react";
import { useLabels } from "@/app/_account/locale";
import { localized, type Language } from "@/lib/locales";
import { useProfile } from "./_components/DashboardShell";
import { useResource } from "./_components/useResource";
import { copy } from "./_components/copy";
import Skyline from "./_components/Skyline";
import Devices from "./_components/Devices";
import DesktopLinks from "./_components/DesktopLinks";
import s from "./_components/dashboard.module.css";

type Quota = {
  remaining_percent: number | null; used_percent: number | null;
  is_exceeded: boolean; unknown?: boolean; resets_at: string;
};
type ActivityData = {
  quota?: Quota;
  dailyDistribution: { day: string; calls: number }[];
  hourlyDistribution: { hour: string; calls: number }[];
  reset?: { week_start: string };
};
type Billing = {
  plan?: { name: string; active: boolean; is_paid: boolean; current_period_end: string | null; cancel_at_period_end: boolean; auto_renew?: boolean | null };
  quota?: Quota;
};

function formatDate(iso: string, lang: Language) {
  const date = new Date(iso);
  return Number.isFinite(date.valueOf()) ? date.toLocaleDateString(lang, { day: "numeric", month: "short", timeZone: "UTC" }) : "—";
}

function ResetTime({ iso }: { iso: string }) {
  const { lang, t } = useLabels(copy);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);
  const minutes = Math.ceil((Date.parse(iso) - now) / 60_000);
  if (!(minutes > 0)) return null;
  const unit = minutes >= 1440 ? "day" : minutes >= 60 ? "hour" : "minute";
  const time = new Intl.RelativeTimeFormat(lang, { style: "short" })
    .format(Math.floor(minutes / (unit === "day" ? 1440 : unit === "hour" ? 60 : 1)), unit);
  return <p className={s.muted}>{t("reset")} {time} · <time dateTime={iso}>{formatDate(iso,lang)} UTC</time></p>;
}

function WeeklyPlan({ usage }: { usage?: Quota }) {
  const { lang, t } = useLabels(copy);
  const { data, state, refresh } = useResource<Billing>("/api/billing/status");
  const plan = data?.plan;
  const quota = usage?.unknown === false ? usage : data?.quota ?? usage;
  const remaining = !quota?.unknown && typeof quota?.remaining_percent === "number"
    ? Math.max(0, Math.min(100, quota.remaining_percent)) : null;
  const format = new Intl.NumberFormat(lang, { style: "percent", maximumFractionDigits: 1 });
  const pricePath = localized(lang, "/pricing");
  const paid = plan?.active && plan.is_paid;

  return <section className={s.panel}>
    <div className={s.row}>
      <h2>{t("usage")}</h2>
      {plan ? <span className={s.badge}><bdi>{plan.name}</bdi></span> :
        state === "error" && <button className={s.icon} aria-label={t("refresh")} onClick={refresh}><RefreshCw size={17}/></button>}
    </div>
    <div className={s.quota}>
      <svg viewBox="0 0 120 120" aria-hidden>
        <circle cx="60" cy="60" r="51" stroke="#e8ebfa" />
        {remaining !== null && remaining > 0 && <circle cx="60" cy="60" r="51" pathLength="100" stroke={remaining <= 20 ? "#f68847" : "#4c63f5"}
          strokeLinecap="round" strokeDasharray={remaining + " 100"} transform="rotate(-90 60 60)"/>}
      </svg>
      <div>
        {remaining !== null ? <>
          <strong><bdi>{format.format(remaining/100)}</bdi></strong>
          <p>{t(quota?.is_exceeded ? "reached" : "left")}</p>
          <small>{format.format((100-remaining)/100)} {t("used")}</small>
        </> : <p role="status">{t(state === "loading" ? "loading" : "unavailable")}</p>}
      </div>
    </div>
    {quota?.resets_at && <ResetTime iso={quota.resets_at}/>}
    <div className={s.row}>
      <Link href={pricePath} className={s.text}>{t(paid ? "manage" : "upgrade")}<ArrowUpRight size={17}/></Link>
      {paid && (plan.cancel_at_period_end ?
        plan.current_period_end && <small>{t("ends")} {formatDate(plan.current_period_end,lang)}</small>
        : plan.auto_renew !== false && <Link className={s.cancel} href={pricePath+"?cancel=1"}>{t("cancelPlan")}</Link>)}
    </div>
  </section>;
}

function Activity({ resource }: { resource: ReturnType<typeof useResource<ActivityData>> }) {
  const { lang, t } = useLabels(copy);
  const { data, state, refresh } = resource;
  const [period, setPeriod] = useState<"daily" | "hourly">("daily");
  const [selected, setSelected] = useState<number | null>(null);
  const start = Date.parse(data?.reset?.week_start || "");
  const series = period === "daily" ? (data?.dailyDistribution || []).map(({ day, calls }, i) => ({
    label: Number.isFinite(start) ? new Date(start+i*86400000).toLocaleDateString(lang, { weekday:"short", timeZone:"UTC" }) : day, calls,
  })) : (data?.hourlyDistribution || []).map(({ hour, calls }) => ({ label:hour, calls }));
  const total = series.reduce((sum, point) => sum + point.calls, 0);
  const peak = Math.max(1, ...series.map(d => d.calls));
  const point = selected !== null ? series[selected] : null;
  return <section className={s.panel} aria-busy={state === "loading"}>
    <div className={s.row}>
      <div className={s.actions}><h2>{t("activity")}</h2>
        <button className={s.icon} disabled={state === "loading"} title={t("refresh")} aria-label={t("refresh")}
          onClick={refresh}><RefreshCw size={16} className={state === "loading" ? "animate-spin" : ""}/></button>
      </div>
      <div className={s.switch}>
        {(["daily","hourly"] as const).map(item => <button type="button" key={item} aria-pressed={period === item}
          onClick={() => {setSelected(null); setPeriod(item);}}>{t(item)}</button>)}
      </div>
    </div>
    {!series.length ? <div className={s.emptyChart} role="status">{t(state === "loading" ? "loading" : "unavailable")}</div> : <>
      <div className={s.summary}>
        <strong>{total.toLocaleString(lang)}</strong>
        <span>{t("requests")} · UTC</span>
        {point && <output dir="auto">{point.label} · {point.calls.toLocaleString(lang)}</output>}
      </div>
      {total === 0 ? <p className={s.emptyChart}>{t("noActivity")}</p> :
        <div className={s.chart} data-period={period} dir="ltr" onMouseLeave={() => setSelected(null)}>
          {series.map(({label,calls}, i) => <button type="button" key={label}
            aria-label={label + " · " + calls} aria-pressed={selected === i}
            onFocus={() => setSelected(i)} onBlur={() => setSelected(null)}
            onMouseEnter={() => setSelected(i)} onClick={() => setSelected(i)}>
            <span style={{height:(calls/peak)*100 + "%"}} data-empty={!calls}/>
            {(period === "daily" || i % 6 === 0 || i === 23) && <small>{period === "daily" ? label : label.slice(0,2)}</small>}
          </button>)}
        </div>}
    </>}
  </section>;
}

export default function DashboardPage() {
  const profile = useProfile();
  const { t } = useLabels(copy);
  const resource = useResource<ActivityData>("/api/usage/analytics");
  return <>
    <section className={s.welcome}>
      <div>
        <p><BadgeCheck size={18}/> {t("verified")} <bdi>{profile.email}</bdi></p>
        <h1>{t("hello")}<span> <bdi>{profile.name}</bdi></span></h1>
        <DesktopLinks/>
      </div>
      <Skyline/>
    </section>
    <div className={s.metrics}>
      <Activity resource={resource}/>
      <WeeklyPlan usage={resource.data?.quota}/>
    </div>
    <Devices/>
  </>;
}
