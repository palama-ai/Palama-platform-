"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { ArrowUpRight, Ban, Laptop, Monitor, Power, RefreshCw, RotateCcw, Trash2, ShieldCheck } from "lucide-react";
import { useLabels } from "@/app/_account/locale";
import { copy } from "./copy";
import { useResource } from "./useResource";
import s from "./dashboard.module.css";

type Item = { id: string; name: string };
type Device = Item & { os: string; runtime: string; status: string; lastActive: string; isCurrent?: boolean };
type Registry = { devices: Device[]; blocked_devices: (Item & { blocked_at: string; reason: string })[] };
type Change = { device: Item; action: "disconnect" | "reconnect" | "block" | "unblock" | "delete" };
const active = (device: Device) => ["Active", "Connected"].includes(device.status);

export default function Devices({ detailed = false }: { detailed?: boolean }) {
  const { lang, t } = useLabels(copy);
  const { data, state, refresh } = useResource<Registry>("/api/devices");
  const confirmation = useRef<HTMLDialogElement>(null);
  const [change, setChange] = useState<Change | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const devices = data?.devices;
  const blocked = data?.blocked_devices;

  function ask(device: Item, action: Change["action"]) {
    setError(false);
    setChange({ device, action });
    confirmation.current?.showModal();
  }

  async function apply() {
    if (busy || !change) return;
    setBusy(true);
    setError(false);
    const { device, action } = change;
    try {
      const response = await fetch("/api/devices", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, deviceId: device.id, deviceName: device.name }),
      });
      if (!response.ok) throw new Error();
      confirmation.current?.close();
      refresh();
    } catch { setError(true); }
    finally { setBusy(false); }
  }

  return <>
    {detailed && devices && blocked && <div className={s.stats}>
      <div><Monitor size={21}/>{t("paired")}<strong>{devices.length}</strong></div>
      <div><ShieldCheck size={21}/>{t("active")}<strong>{devices.filter(active).length}</strong></div>
      <div><Ban size={21}/>{t("blocked")}<strong>{blocked.length}</strong></div>
    </div>}
    <section className={s.panel} aria-busy={state === "loading"}>
      <div className={s.row}>
        <h2>{t("paired")}</h2>
        {detailed || state === "error" ?
          <button type="button" className={s.text} onClick={refresh} disabled={state === "loading"}><RefreshCw size={16}/>{t("refresh")}</button>
          : <Link className={s.text} href="/dashboard/devices">{t("manageDevices")}<ArrowUpRight size={17}/></Link>}
      </div>
      {!devices ? <p role="status" className={s.muted}>{t(state === "loading" ? "loading" : "unavailable")}</p>
        : !devices.length ? <div className={s.empty}><Laptop size={28}/><div><strong>{t("empty")}</strong><p>{t("setup")}</p></div></div>
        : devices.map(device => {
          const disconnected = device.status === "Disconnected";
          const toggle = disconnected ? "reconnect" : "disconnect";
          return <div key={device.id} className={s.device}>
            <div className={s.deviceName}>
              <span className={s.computer}><Monitor size={21}/></span>
              <div><strong><bdi>{device.name}</bdi></strong>
                <p><bdi>{[device.os,device.runtime,device.lastActive].filter(Boolean).join(" · ")}</bdi></p>
                {detailed && <small dir="ltr">ID · {device.id}</small>}
              </div>
            </div>
            <span className={s.status} data-active={active(device)}>
              {active(device) ? t("active") : disconnected ? t("offline") : device.status === "Idle" ? t("idle") : device.status}
            </span>
            <div className={s.actions}>
              <button className={s.secondary} disabled={busy || state === "loading"} onClick={() => ask(device,toggle)}>
                {disconnected ? <RotateCcw size={15}/> : <Power size={15}/>}{t(toggle)}
              </button>
              {detailed && <>
                <button className={s.danger} disabled={busy || state === "loading"} onClick={() => ask(device,"block")}><Ban size={15}/>{t("block")}</button>
                {!device.isCurrent && <button className={s.icon} disabled={busy} title={t("delete")} aria-label={t("delete")} onClick={() => ask(device,"delete")}><Trash2 size={16}/></button>}
              </>}
            </div>
          </div>;
        })}
    </section>
    {detailed && blocked && <section className={s.panel}>
      <h2>{t("blocked")}</h2>
      {!blocked.length && <p className={s.muted}>{t("none")}</p>}
      {blocked.map(item => <div key={item.id} className={s.device}>
        <div className={s.deviceName}><Ban size={20}/>
          <div><strong><bdi>{item.name}</bdi></strong>
            <p>{item.blocked_at && new Date(item.blocked_at).toLocaleDateString(lang)} <bdi>{item.reason}</bdi></p>
          </div>
        </div>
        <button className={s.secondary} disabled={busy || state === "loading"} onClick={() => ask(item,"unblock")}>{t("unblock")}</button>
      </div>)}
    </section>}
    <dialog className={s.dialog} ref={confirmation} aria-labelledby="confirm-title" onCancel={e => {if (busy) e.preventDefault();}}>
      {change && <div className={s.settings}>
        <h2 id="confirm-title">{t(change.action)}</h2>
        <p>{t("question")}</p><strong><bdi>{change.device.name}</bdi></strong><small dir="ltr">{change.device.id}</small>
        {error && <p role="alert" className={s.error}>{t("failed")}</p>}
        <div className={s.actions}>
          <button className={s.secondary} onClick={() => confirmation.current?.close()} disabled={busy}>{t("cancel")}</button>
          <button className={["block","delete"].includes(change.action) ? s.danger : s.primary} disabled={busy} onClick={apply}>{t("confirm")}</button>
        </div>
      </div>}
    </dialog>
  </>;
}
