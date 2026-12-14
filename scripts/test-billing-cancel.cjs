const assert = require("node:assert/strict")
const ts = require("typescript")
const fs = require("node:fs")
const src = fs.readFileSync(__dirname+"/../src/app/api/billing/cancel/route.ts","utf8")
const js = ts.transpile(src,{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022})
const user={id:"owner",email:"owner@example.test",email_confirmed_at:"2026-01-01"}
const plan={subscriptionId:"fs:123",planKey:"flow",status:"active",currentPeriodEnd:"2099-01-01T00:00:00Z"}
const row={email:user.email,freemius_license_id:777,freemius_plan_id:86213}
let trial_ends=null, saved, attempts=0, reject=false
const query={
 select(){return this},eq(){return this},in(){return this},update(patch){if ('current_period_end' in patch) saved=patch;return this},
 async maybeSingle(){return {data:row}}
}
const deps={
 "@/lib/billing-auth":{resolveBillingUser:async()=>user},
 "@/lib/token-usage":{getAdminClient:async()=>({from:()=>query})},
 "@/lib/billing":{getEntitlement:async()=>plan,isPaidEntitlement:()=>true,invalidateEntitlement(){}},
 "@/lib/security":{checkRateLimit:async()=>({allowed:true})},
 "@/lib/bounded-body":{readBoundedBody:r=>r.text()}
}
const route={}
new Function("require","exports",js)(k=>deps[k],route)
process.env.FREEMIUS_PRODUCT_ID="1234"
process.env.FREEMIUS_API_KEY="mock"
global.fetch=async(url,init)=>{
 assert.equal(url,"https://api.freemius.com/v1/products/1234/subscriptions/123.json")
 if(init.method==="DELETE"){
   attempts++
   return Response.json({id:123,canceled_at:reject?null:"2026-01-01"})
 }
 return Response.json({id:123,trial_ends,license_id:777,plan_id:86213})
}
const call=(patch={},origin="https://test.invalid")=>route.POST(new Request("https://test.invalid/api/billing/cancel",{
 method:"POST",headers:{origin,"x-palama-action":"cancel-renewal"},
 body:JSON.stringify({confirmed:true,subscriptionId:"fs:123",plan:"flow",...patch})
}))
async function run(){
 assert.equal((await call({confirmed:false})).status,400)
 assert.equal((await call({},"https://example.org")).status,403)
 assert.equal((await call({subscriptionId:"fs:888"})).status,409)
 row.email="another@example.test"
 assert.equal((await call()).status,403)
 row.email=user.email
 row.freemius_license_id=888
 assert.equal((await call()).status,409)
 row.freemius_license_id=777
 trial_ends="2099-01-01"
 assert.equal((await call()).status,409)
 trial_ends=null
 assert.equal(attempts,0)
 reject=true
 assert.equal((await call()).status,502)
 assert.equal(saved,undefined)
 reject=false
 assert.equal((await call()).status,200)
 assert.equal(saved.status,"active")
 assert.equal(saved.current_period_end,plan.currentPeriodEnd)
 assert.equal(saved.cancel_at_period_end,true)
 row.cancel_at_period_end=true
 assert.equal((await call()).status,200)
 assert.equal(attempts,2)
 row.cancel_at_period_end=false
 plan.status="trialing"
 assert.equal((await call()).status,200)
 assert.equal(saved.status,"cancelled")
 console.log("Cancellation checks passed (offline)")
}
run().catch(e=>{console.error(e);process.exitCode=1})
