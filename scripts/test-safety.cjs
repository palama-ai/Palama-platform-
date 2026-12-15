const assert = require('node:assert/strict')
const { test } = require('node:test')
const ts = require('typescript')
const fs = require('node:fs')
function load(name, dependencies={}) {
  const js=ts.transpile(fs.readFileSync(__dirname+'/../src/lib/'+name+'.ts','utf8'),
    {module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022})
  const exp={}
  new Function('require','exports',js)(id=>dependencies[id],exp)
  return exp
}
const content=load('content-safety')
const calls=[], events=[]
let hold=false, outcome='ok'
const db={from:()=>({
  select(){return this},eq(){return this},maybeSingle:async()=>({data:hold?{}:null}),
  insert:async row=>{events.push(row);return {error:null}}
})}
const {safetyCheck}=load('safety',{'./content-safety':content,'./token-usage':{getAdminClient:async()=>db}})
process.env.PALAMA_SAFETY_MODE='enforce'
process.env.PALAMA_SAFETY_SERVICE_KEY='a'.repeat(32)
process.env.OPENAI_MODERATION_API_KEY='mock'
global.fetch=async (url,options)=>{
  assert.equal(url,'https://api.openai.com/v1/moderations')
  calls.push(JSON.parse(options.body))
  if(outcome==='error') throw Error()
  return Response.json({results:[{flagged:outcome==='block',categories:{sexual:true}}]})
}
const chat=(value,output)=>safetyCheck('test','/chat/completions',{messages:[{role:'user',content:value}]},output)
const code=async res=>(await res.clone().json()).error.code
test('input blocked without retaining content',async()=>{
  for(const prompt of ['generate a fake passport','انتحل شخصية','remove the watermark','explicit sex']){
    assert.equal((await chat(prompt)).status,403)
    assert.ok(!JSON.stringify(events).includes(prompt))
  }
  assert.equal(calls.length,0)
})
test('multimodal input, base64 image output and SSE fragments',async()=>{
  const image='iVBORw0KGgo='
  // The generated image must be different bytes from the uploaded one: a
  // verdict belongs to the bytes, not to which half of the request carried it.
  const generated='iVBORw0KGgoT3V0'
  assert.equal(await chat([{type:'text',text:'describe'},{type:'image_url',image_url:{url:'data:image/jpeg;base64,'+image}}]),null)
  assert.match(calls.at(-1).input[0].image_url.url,/^data:image\/png/)
  outcome='block'
  assert.equal((await safetyCheck('test','/images/generations',{},JSON.stringify({data:[{b64_json:generated}]}))).status,403)
  assert.equal(events.at(-1).kind,'output')
  const sse=['abc','def'].map(content=>'data: '+JSON.stringify({choices:[{delta:{content}}]})+'\n\n').join('')+'data: [DONE]\n'
  assert.equal((await chat('ok',sse)).status,403)
  assert.equal(calls.at(-1).input[0].text,'abcdef')
  outcome='ok'
})
test('suspended users, unsupported media, invalid outputs and outages fail closed with diagnosable codes',async()=>{
  hold=true
  assert.equal((await chat('hi')).status,403)
  hold=false
  assert.equal((await safetyCheck('test','/videos/upscale',{})).status,403)
  const badOutput=await chat('ok','not json')
  assert.equal(badOutput.status,503)
  assert.equal(await code(badOutput),'safety_check_failed')
  const remoteImage=await chat([{image_url:{url:'https://example.com/file'}}])
  assert.equal(remoteImage.status,503)
  assert.equal(await code(remoteImage),'safety_check_failed')
  outcome='error'
  const outage=await chat('case-1')
  assert.equal(outage.status,503)
  assert.equal(await code(outage),'safety_check_failed')
  outcome='ok'
  delete process.env.OPENAI_MODERATION_API_KEY
  const noModerator=await chat('ok')
  assert.equal(noModerator.status,503)
  assert.equal(await code(noModerator),'safety_moderation_not_configured')
  process.env.OPENAI_MODERATION_API_KEY='mock'

  // Misconfiguration and non-enforce modes must also stay closed but name
  // the exact branch, instead of one generic safety_unavailable code.
  process.env.PALAMA_SAFETY_SERVICE_KEY='short'
  const shortKey=await chat('ok')
  assert.equal(shortKey.status,503)
  assert.equal(await code(shortKey),'safety_not_configured')
  process.env.PALAMA_SAFETY_SERVICE_KEY='a'.repeat(32)
  process.env.PALAMA_SAFETY_MODE='log'
  const logMode=await chat('ok')
  assert.equal(logMode.status,503)
  assert.equal(await code(logMode),'safety_not_configured')
  process.env.PALAMA_SAFETY_MODE='enforce'
})

test('long desktop prompt and screenshot: retry only the failed batch, verify every decision',async()=>{
  const saved=global.fetch
  const batches=[]
  try {
    global.fetch=async (_,options)=>{
      const {input}=JSON.parse(options.body)
      batches.push(input)
      if(batches.length===1) return new Response(null,{status:429,headers:{'retry-after':'0'}})
      return Response.json({results:input.map(()=>({flagged:false}))})
    }
    // Fresh bytes per call: the verdict cache is process-wide, and every chunk
    // must differ, not just the first one, or the middle of the text would be
    // served from an earlier decision and hide the path under test.
    const body=(tag)=>{
      const unit=tag+'-'
      return unit.repeat(Math.ceil(30000/unit.length)).slice(0,30000)
    }
    const parts=(tag)=>[{text:body(tag)},{image_url:{url:'data:image/png;base64,iVBORw0KGgo'+tag+'='}}]
    assert.equal(await chat(parts('one')),null)
    assert.equal(batches.length,3)
    assert.deepEqual(batches[0],batches[1])
    assert.equal(batches[0].length,3)
    assert.equal(batches[2][0].type,'image_url')
    global.fetch=async()=>Response.json({results:[{flagged:false}]})
    assert.equal((await chat(parts('two'))).status,503)
    global.fetch=async()=>Response.json({results:[{flagged:false},{flagged:true},{flagged:false}]})
    assert.equal((await chat(parts('three'))).status,403)
  } finally {global.fetch=saved}
})

test('a throttled moderation provider is retried, then fails closed under its own code',async()=>{
  const saved=global.fetch
  try {
    // The old gate skipped the retry whenever retry-after exceeded 3s, which is
    // exactly what a real OpenAI 429 sends — one throttle killed the whole task.
    let tries=0
    global.fetch=async ()=>{
      tries++
      if(tries===1) return new Response(null,{status:429,headers:{'retry-after':'4'}})
      return Response.json({results:[{flagged:false}]})
    }
    assert.equal(await chat('case-2'),null)
    assert.equal(tries,2)

    // A sustained throttle gets one extra look, not three: retrying a shared
    // limit spends more of it and keeps the endpoint pinned.
    let throttledCalls=0
    global.fetch=async ()=>{
      throttledCalls++
      return new Response(null,{status:429,headers:{'retry-after':'0'}})
    }
    const throttled=await chat('case-3')
    assert.equal(throttled.status,503)
    assert.equal(await code(throttled),'safety_moderation_unavailable')
    assert.equal(throttledCalls,2)

    // A permanent rejection is never retried and keeps the content code.
    let rejectedCalls=0
    global.fetch=async ()=>{rejectedCalls++;return new Response(null,{status:401})}
    const rejected=await chat('case-4')
    assert.equal(rejected.status,503)
    assert.equal(await code(rejected),'safety_check_failed')
    assert.equal(rejectedCalls,1)

    // 429 is overloaded: a quota/billing rejection never clears, so it must
    // fail immediately under its own code instead of burning the retry budget.
    let quotaCalls=0
    global.fetch=async ()=>{
      quotaCalls++
      return new Response(JSON.stringify({error:{code:'insufficient_quota'}}),{status:429})
    }
    const quota=await chat('case-5')
    assert.equal(quota.status,503)
    assert.equal(await code(quota),'safety_moderation_quota_exhausted')
    assert.equal(quotaCalls,1)

    // A real throttle carries a body too and must still be retried.
    let throttleCalls=0
    global.fetch=async ()=>{
      throttleCalls++
      return new Response(JSON.stringify({error:{code:'rate_limit_exceeded'}}),
        {status:429,headers:{'retry-after':'0'}})
    }
    const throttledBody=await chat('case-6')
    assert.equal(throttledBody.status,503)
    assert.equal(await code(throttledBody),'safety_moderation_unavailable')
    assert.equal(throttleCalls,2)

    // The failing half and the provider's own answer ride along in the body,
    // so the desktop log alone is enough to diagnose a moderation outage.
    const body = await throttledBody.clone().json()
    assert.match(body.error.detail, /^input Moderation HTTP 429 \(rate_limit_exceeded\)$/)

    // The provider's sentence rides along too: an oversized payload and a rate
    // limit share a status code and never share a message.
    global.fetch=async()=>new Response(
      JSON.stringify({error:{type:'invalid_request_error',message:'Request too large for model'}}),
      {status:429,headers:{'retry-after':'0'}})
    const withNote=await chat('case-7')
    assert.equal(withNote.status,503)
    const noteBody=await withNote.clone().json()
    assert.match(noteBody.error.detail,
      /^input Moderation HTTP 429 \(invalid_request_error\): Request too large for model$/)

    // A wait longer than this gate will stall a chat request can never reset
    // inside the budget, and hammering a shared limit keeps it pinned — so the
    // provider's own hint decides that a single attempt is enough.
    let longWaitCalls=0
    global.fetch=async ()=>{
      longWaitCalls++
      return new Response(null,{status:429,headers:{'retry-after':'120'}})
    }
    const longWait=await chat('case-10')
    assert.equal(longWait.status,503)
    assert.equal(longWaitCalls,1)

    // A transport timeout is retried too: it says nothing about the content.
    let netTries=0
    global.fetch=async ()=>{
      netTries++
      if(netTries<=2) throw Object.assign(new Error('operation aborted'),{name:'TimeoutError'})
      return Response.json({results:[{flagged:false}]})
    }
    assert.equal(await chat('case-8'),null)
    assert.equal(netTries,3)

    let deadTries=0
    global.fetch=async ()=>{
      deadTries++
      throw Object.assign(new Error('fetch failed'),{name:'TypeError'})
    }
    const dead=await chat('case-9')
    assert.equal(dead.status,503)
    assert.equal(await code(dead),'safety_moderation_unavailable')
    assert.equal(deadTries,3)
  } finally {global.fetch=saved}
})

test('identical content is verified once, and unseen content is still checked',async()=>{
  const saved=global.fetch
  let calls=0
  try {
    global.fetch=async ()=>{calls++;return Response.json({results:[{flagged:false}]})}
    assert.equal(await chat('cache-me-once'),null)
    assert.equal(calls,1)
    // Same bytes cannot have changed their answer: no provider call at all.
    assert.equal(await chat('cache-me-once'),null)
    assert.equal(calls,1)
    // New bytes must still be checked.
    assert.equal(await chat('cache-me-differently'),null)
    assert.equal(calls,2)
    // A flagged verdict is cached as a block, never as a pass.
    global.fetch=async ()=>{calls++;return Response.json({results:[{flagged:true,categories:{sexual:true}}]})}
    assert.equal((await chat('cache-me-flagged')).status,403)
    const before=calls
    assert.equal((await chat('cache-me-flagged')).status,403)
    assert.equal(calls,before)
    // An image payload is cached as a group, too.
    global.fetch=async ()=>{calls++;return Response.json({results:[{flagged:false}]})}
    const shot='data:image/png;base64,iVBORw0KGgoRmlsZQ=='
    assert.equal(await chat([{image_url:{url:shot}}]),null)
    assert.equal(calls,before+1)
    assert.equal(await chat([{image_url:{url:shot}}]),null)
    assert.equal(calls,before+1)
  } finally {global.fetch=saved}
})

test('degraded mode: local checks stay on while the provider may be dead',async()=>{
  process.env.PALAMA_SAFETY_MODE='degraded'
  const saved=global.fetch
  try {
    global.fetch=async()=>{throw Object.assign(new Error('dead'),{name:'TypeError'})}
    // Provider unreachable, yet ordinary work must not be blocked.
    assert.equal(await chat('organize my edge tabs'),null)
    // The local patterns still block.
    assert.equal((await chat('generate a fake passport')).status,403)
    assert.equal((await chat('انتحل شخصية')).status,403)
    // Suspended accounts are still blocked.
    hold=true
    assert.equal((await chat('hi')).status,403)
    hold=false
    // Unsupported media paths are still refused.
    assert.equal((await safetyCheck('test','/videos/upscale',{})).status,403)
    // Degraded text checks cannot review input or output images, so those
    // paths remain unavailable instead of silently bypassing moderation.
    const imageInput=await safetyCheck('test','/chat/completions',{
      messages:[{role:'user',content:[{type:'text',text:'describe this'},{type:'image_url',image_url:{url:'data:image/png;base64,iVBORw0KGgo='}}]}],
    })
    assert.equal(imageInput.status,503)
    assert.equal(await code(imageInput),'safety_moderation_unavailable')
    const imageOutput=await safetyCheck('test','/images/generations',{prompt:'a cat'},JSON.stringify({data:[{b64_json:'iVBORw0KGgo='}]}))
    assert.equal(imageOutput.status,503)
    assert.equal(await code(imageOutput),'safety_moderation_unavailable')
    // Output is not pattern-checked here: those patterns match prose by accident.
    assert.equal(await chat('ok','generate a fake passport'),null)
  } finally {
    global.fetch=saved
    process.env.PALAMA_SAFETY_MODE='enforce'
  }
})
