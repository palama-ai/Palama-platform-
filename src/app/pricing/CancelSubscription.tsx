"use client"

import { renewalCopy } from "./renewal"
import type { Language } from "@/lib/locales"
import { useEffect, useRef, useState } from "react"

export type BillingPlan = {
  key: string
  name: string
  active: boolean
  status: string
  cycle: string | null
  account_email: string | null
  subscription_id: string | null
  current_period_end: string | null
  auto_renew: boolean | null
  cancel_at_period_end: boolean
}

export default function CancelSubscription({plan, portal, refresh, lang = "en"}: {
  lang?: Language
  plan: BillingPlan
  portal?: string | null
  refresh: () => void
}) {
  const t = renewalCopy[lang]
  const dialog = useRef<HTMLDialogElement>(null)
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState(false)
  const [confirmed,setConfirmed] = useState("")
  const cancelled = plan.cancel_at_period_end
  const visible = plan.active && plan.cycle !== "lifetime"
  useEffect(() => {
    if (visible && !cancelled && new URLSearchParams(location.search).get("cancel") === "1") {
      dialog.current?.showModal()
    }
  }, [visible,cancelled])
  if (!visible) return null
  if (confirmed || cancelled) return <small role="status" style={{color:"inherit"}}>{confirmed || t.autoOff}</small>
  async function cancel() {
    if (busy) return
    setBusy(true)
    setError(false)
    try {
      const res = await fetch("/api/billing/cancel",{
        method:"POST",headers:{"Content-Type":"application/json","X-Palama-Action":"cancel-renewal"},
        body:JSON.stringify({confirmed:true, plan:plan.key, subscriptionId:plan.subscription_id})
      })
      const result = await res.json()
      if (!res.ok || result.confirmed !== true) throw Error()
      dialog.current?.close()
      setConfirmed(result.syncing ? t.syncing : t.cancelled)
      refresh()
    } catch { setError(true) }
    finally { setBusy(false) }
  }
  const button = {borderRadius:24,fontFamily:"inherit",padding:"9px 15px",fontWeight:600,fontSize:13,cursor:"pointer"}
  return <>
    {plan.auto_renew && <small style={{color:"inherit",marginInlineEnd:8}}>{t.autoOn}</small>}
    <button type="button" onClick={()=>dialog.current?.showModal()}
      style={{...button, background:"transparent", color:"inherit", border:"1px solid currentColor"}}>
      {t.cancel}
    </button>
    <dialog ref={dialog} aria-labelledby="cancel-title" onCancel={e=>{if(busy)e.preventDefault()}}
      style={{margin:"auto",padding:24,width:"min(420px, 92vw)",borderRadius:18,border:"1px solid #47474e",background:"#18181b",color:"#fff",lineHeight:1.55,boxShadow:"0 0 0 100vmax #0009"}}>
      <h2 id="cancel-title" style={{fontSize:20,fontWeight:650}}>{t.title(plan.name)}</h2>
      {plan.account_email && <p style={{overflowWrap:"anywhere"}}>{plan.account_email}</p>}
      <p style={{margin:"14px 0",color:"#ddd"}}>
        {plan.status === "trialing" ? t.trial : t.stop + (plan.current_period_end
          ? " " + t.until(new Date(plan.current_period_end).toLocaleDateString(lang)) : "")}
        {" "}{t.warning}
      </p>
      {error && <p role="alert" style={{marginBottom:14,color:"#ffc4bf"}}>{t.error}{" "}
        {portal && <a style={{textDecoration:"underline"}} href={portal}>{t.portal}</a>}{" "}
        <a style={{textDecoration:"underline"}} href="mailto:office@palamalab.com">{t.contact}</a></p>}
      <div style={{display:"flex",gap:10,flexWrap:"wrap",justifyContent:"flex-end"}}>
        <button type="button" disabled={busy} style={{...button,background:"#343439",color:"white"}} onClick={()=>dialog.current?.close()}>{t.keep}</button>
        <button type="button" disabled={busy} style={{...button,background:"#bc303d",color:"white"}} onClick={cancel}>{busy ? t.wait : t.confirm}</button>
      </div>
    </dialog>
  </>
}
