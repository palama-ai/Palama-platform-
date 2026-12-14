"use client"
import { useState } from "react"
import Link from "next/link"

export default function Report() {
  const [message,setMessage] = useState("")
  const [busy,setBusy] = useState(false)
  const [done,setDone] = useState(false)
  const [login,setLogin] = useState(false)
  const field = {display:"block",width:"100%",margin:"8px 0 22px",padding:12,border:"1px solid #575960",borderRadius:10,background:"#18191d",color:"#fff"}
  return <main style={{minHeight:"100vh",background:"#101114",color:"#fafafa",padding:"10vh 6vw"}}>
    <form style={{maxWidth:540,margin:"auto",lineHeight:1.6}} onSubmit={async e=>{
      e.preventDefault()
      if (busy || done) return
      const body = JSON.stringify(Object.fromEntries(new FormData(e.currentTarget)))
      setBusy(true)
      try {
        const res = await fetch("/api/safety/reports",{method:"POST",headers:{"Content-Type":"application/json"},body})
        setDone(res.status===201)
        setLogin(res.status===401)
        setMessage(res.status===201 ? "Report received. Thank you." : res.status===401 ? "Sign in to submit or email us directly." :
          res.status===429 ? "Please wait a minute before submitting again." : "Could not submit. Please email us instead.")
      } catch { setMessage("Could not connect. Please try again.") }
      finally { setBusy(false) }
    }}>
      <h1 style={{fontSize:30,fontWeight:650}}>Report content or appeal</h1>
      <p style={{color:"#b1b4bf",margin:"12px 0 24px"}}>Our team receives your account ID and the information you enter here. Your chat and attachments are not included automatically.</p>
      {!done && <>
        <label>Reason<select style={field} name="reason">
          <option value="abuse">Abuse or harmful content</option><option value="sexual">Sexual content or exploitation</option>
          <option value="impersonation">Impersonation or identity fraud</option><option value="copyright">Copyright</option>
          <option value="appeal">Appeal a restriction</option><option value="other">Other</option>
        </select></label>
        <label>What happened?<textarea name="details" dir="auto" rows={6} required maxLength={2000} style={field}
          placeholder="Include the product and approximate time. Do not include credentials, private information or explicit material." /></label>
        <button disabled={busy} style={{background:"#245add",padding:"10px 20px",borderRadius:24,color:"white"}}>{busy?"Sending…":"Submit report"}</button>
      </>}
      <p role="status" style={{marginTop:16}}>{message}</p>
      {login && <Link href="/auth/login?next=%2Freport" target="_blank" style={{textDecoration:"underline"}}>Sign in</Link>}
      <p style={{marginTop:22}}>Contact <a href="mailto:office@palamalab.com" style={{color:"#8ebcff"}}>office@palamalab.com</a></p>
    </form>
  </main>
}
