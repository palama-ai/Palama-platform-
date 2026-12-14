// Run with @electric-sql/pglite on NODE_PATH. No network or real credentials.
const {PGlite} = require('@electric-sql/pglite')
const fs = require('node:fs')
const ts = require('typescript')
const assert = require('node:assert/strict')
const db = new PGlite()
function load(file, deps={}) {
  const js = ts.transpile(fs.readFileSync(file,'utf8'),{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022})
  const output = {}
  new Function('require','exports',js)(id=>deps[id] ?? require(id),output)
  return output
}
const admin = {from(table){
  let op='select', cols='*', values=[], where=[], order='', single=false, patch
  function param(x){ values.push(x);return '$'+values.length }
  return {
    select(s){cols=s;return this},
    insert(p){op='insert';patch=p;return this},
    update(p){op='update';patch=p;return this},
    upsert(p){op='upsert';patch=p;return this},
    eq(k,v){where.push(k+'='+param(v));return this},
    neq(k,v){where.push(k+'<>'+param(v));return this},
    in(k,v){where.push(k+' in ('+v.map(param)+')');return this},
    order(k){order=' order by '+k+' desc';return this},
    maybeSingle(){single=true;return this},
    async then(ok,fail){
      try {
        let sql='select '+cols+' from '+table
        if(op==='update') sql='update '+table+' set '+Object.keys(patch).map(k=>k+'='+param(patch[k]))
        if(op==='insert'||op==='upsert'){
          sql='insert into '+table+' ('+Object.keys(patch)+') values ('+Object.values(patch).map(param)+')'
          if(op==='upsert') sql+=' on conflict(subscription_id) do update set '+Object.keys(patch).map(k=>k+'=excluded.'+k)
        }
        const {rows}=await db.query(sql+(where.length?' where '+where.join(' and '):'')+order,values)
        ok({data:single?rows[0]:rows})
      } catch(e){fail(e)}
    }
  }
}}
const {POST}=load('src/app/api/webhooks/freemius/route.ts',{
 'next/server':{NextResponse:Response},
 '@/lib/token-usage':{getAdminClient:async()=>admin},
 '@/lib/billing':{syncPlanCatalog(){},invalidateEntitlement(){},getEntitlement(){},resolveUserByEmail:async()=> 'buyer'},
 '@/lib/freemius':{verifyFreemiusSignature:()=>({ok:true})},
 '@/lib/freemius-event':load('src/lib/freemius-event.ts'),
 '@/lib/plans':{resolvePlanByFreemiusPlanId:id=>id==='1'?'flow':'prime'}
})
let id=0
async function send(type,objects={},data={},eventId=++id){
 const response=await POST(new Request('https://example.test',{method:'POST',body:JSON.stringify({id:eventId,type,objects,data})}))
 assert.equal(response.status,200,JSON.stringify(await response.json()))
}
async function check(key,budget,stopped=false){
 const {rows:[{p,b}]}=await db.query("select user_entitlement('buyer') p,effective_plan_weekly_budget('buyer') b")
 assert.equal(p.plan_key,key)
 assert.equal(Number(b),budget)
 assert.equal(p.cancel_at_period_end,stopped)
}
async function run(){
 const sql=fs.readFileSync('PALAMA_BILLING_SQL.sql','utf8')
 await db.exec(sql.slice(sql.indexOf('create table if not exists public.plan_catalog'),sql.indexOf('comment on function public.user_entitlement')))
 const {autoRenewal}=load('src/lib/budget.ts')
 const recurring={subscription_id:'fs:22',status:'active',is_paid:true}
 for(const cycle of ['monthly','annual']) {
   assert.equal(autoRenewal({...recurring,cycle}),true)
   assert.equal(autoRenewal({...recurring,cycle,cancel_at_period_end:true}),false)
 }
 assert.equal(autoRenewal({...recurring,cycle:'lifetime'}),null)
 assert.equal(autoRenewal({...recurring,is_paid:false}),null)
 assert.equal(autoRenewal({...recurring,subscription_id:'lic:901'}),null)
 const license={id:901,plan_id:1,expiration:'2099-04-01'}
 await send('license.created',{license,user:{email:'buyer@example.test'}})
 await check('flow',3)
 await send('subscription.created',{subscription:{id:22,license_id:901,plan_id:1}})
 await check('flow',3)
 await send('license.extended',{license:{...license,expiration:'2099-05-01'}})
 const current=async()=> (await db.query("select user_entitlement('buyer') p")).rows[0].p
 assert.equal(autoRenewal(await current()),true)
 assert.equal((await current()).current_period_end.slice(0,10),'2099-05-01')
 await send('subscription.cancelled',{}, {subscription_id:22,license_id:901})
 await check('flow',3,true)
 await send('license.updated',{license})
 await check('flow',3,true)
 await send('license.extended',{license:{...license,expiration:'2099-06-01'}})
 assert.equal(autoRenewal(await current()),false)
 await send('license.cancelled',{license})
 await check('access',0.5)
 await send('subscription.cancelled',{license,subscription:{id:22}})
 await check('access',0.5)
 await send('subscription.created',{user:{email:'buyer@example.test'},subscription:{id:23,license_id:902,plan_id:2}})
 await check('prime',9)
 await db.query("insert into billing_events(event_id,processed,type,payload) values ('retry',false,'license.deleted',$1)",[{data:{license_id:902}}])
 await send('license.deleted',{license:false},{license_id:902},'retry')
 await check('access',0.5)
 await send('license.deleted',{license:false},{license_id:902},'retry')
 await check('access',0.5)
 const {normalizeBudgetStatus}=load('src/lib/budget.ts')
 const q=normalizeBudgetStatus({weekly_budget_usd:9,used_cost_usd:0.3,reserved_cost_usd:0.1,plan:{plan_key:'access',is_paid:false}})
 assert.equal(q.remaining_percent,20)
 assert.equal(q.remaining_cost_usd,0.1)
 await db.exec(`create table weekly_budget_state(user_id text,budget_usd numeric,used_usd numeric,updated_at timestamptz);
 insert into weekly_budget_state values ('buyer',9,0.3,now());
 update user_subscriptions set status='active',updated_at='2020-01-01' where subscription_id='fs:23';
 insert into user_subscriptions(subscription_id,freemius_license_id,user_id,plan_key,status,updated_at)
 values ('lic:902',902,'buyer','prime','active','2020-01-01');`)
 await check('prime',9)
 const repair=fs.readFileSync('PALAMA_RECONCILE_CANCELLATIONS.sql','utf8')
 assert.doesNotMatch(repair,/create\s+(temporary\s+)?table/i)
 const counts = async () => (await db.exec(repair)).find(r=>r.rows.length)?.rows[0]
 assert.deepEqual(await counts(),{subscriptions_updated:2,budgets_updated:1})
 assert.deepEqual(await counts(),{subscriptions_updated:0,budgets_updated:0})
 await check('access',0.5)
 const {rows:[state]}=await db.query('select * from weekly_budget_state')
 assert.equal(Number(state.budget_usd),0.5)
 assert.equal(Number(state.used_usd),0.3)
 console.log('Subscription and budget sync passed')
}
run().catch(e=>{console.error(e.message,e.stack?.slice(0,500));process.exitCode=1}).finally(()=>db.close())
