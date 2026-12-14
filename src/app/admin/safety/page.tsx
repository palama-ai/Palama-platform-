"use client"
import { useState, useEffect } from "react"
type EventRow = {id:string;user_id:string;kind:string;reason:string;details:string|null;created_at:string;decision:string|null}
export default function SafetyQueue() {
  const [items,setItems]=useState<EventRow[]>([])
  const [view,setView]=useState("pending")
  const [page,setPage]=useState(0)
  const [user,setUser]=useState("")
  const [reload,setReload]=useState(0)
  const [status,setStatus]=useState("")
  const [busy,setBusy]=useState(false)
  useEffect(()=>{
    const controller=new AbortController()
    fetch("/api/admin/safety?"+new URLSearchParams({view,user,page:String(page)}),{cache:"no-store",signal:controller.signal})
      .then(async r=>{
        if (!r.ok) throw Error()
        const rows=await r.json()
        if (!controller.signal.aborted) {setItems(rows);setStatus(rows.length?"":"No cases in this view.")}
      }).catch(()=>{if (!controller.signal.aborted){setItems([]);setStatus("Unable to load cases. Check admin access and database setup.")}})
    return ()=>controller.abort()
  },[view,user,page,reload])
  async function decide(id:string,action:string) {
    if (busy || !confirm(action+" this case? "+(action==="suspend"?"This stops AI access for the account.":""))) return
    setBusy(true)
    try {
      const response=await fetch("/api/admin/safety",{method:"POST",headers:{"Content-Type":"application/json","x-palama-review":"1"},body:JSON.stringify({id,action})})
      if (!response.ok) throw Error()
      setReload(v=>v+1)
    } catch {setStatus("Decision not saved. Refresh and check the case.")}
    finally {setBusy(false)}
  }
  function filter(next:string,id=""){setView(next);setUser(id);setPage(0);setItems([])}
  return <main style={{minHeight:"100vh",background:"#111216",color:"#eee",padding:"6vw",lineHeight:1.7}}>
    <h1 style={{fontSize:27,fontWeight:650}}>Safety review</h1>
    <p>Flags can be incorrect. Check account history before suspending. Reports identify the reporter.</p>
    <nav>{["pending","holds","all"].map(v=><button key={v} onClick={()=>filter(v)}
      style={{padding:"8px 18px",margin:"14px 10px 14px 0",borderRadius:22,background:v===view?"#255cdc":"#30313a"}}>{v}</button>)}</nav>
    {user && <p>Account history · {user}</p>}
    <p role="status">{status}</p>
    {items.map(row=><article key={row.id} style={{borderTop:"1px solid #393a42",padding:"16px 0",overflowWrap:"anywhere"}}>
      <b>{row.kind} · {row.reason}</b> · {new Date(row.created_at).toLocaleString()} · {row.decision || "pending"}
      <div><button style={{color:"#9ec5ff"}} onClick={()=>filter("all",row.user_id)}>{row.user_id}</button></div>
      {row.details && <blockquote dir="auto" style={{whiteSpace:"pre-wrap",padding:"10px 0"}}>{row.details}</blockquote>}
      {(row.decision==="suspend"?["restore"]:row.decision?[]:row.kind==="input"?["dismiss","suspend"]:["dismiss"]).map(action=>
        <button disabled={busy} key={action} style={{marginRight:18,color:action==="suspend"?"#ffa69a":"#add3ff"}} onClick={()=>decide(row.id,action)}>{action}</button>)}
    </article>)}
    <button disabled={!page} onClick={()=>setPage(v=>v-1)}>Previous</button> · {page+1} · <button disabled={items.length<40} onClick={()=>setPage(v=>v+1)}>Next</button>
  </main>
}
