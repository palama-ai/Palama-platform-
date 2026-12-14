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
test('input blocked without retaining content',async()=>{
  for(const prompt of ['generate a fake passport','انتحل شخصية','remove the watermark','explicit sex']){
    assert.equal((await chat(prompt)).status,403)
    assert.ok(!JSON.stringify(events).includes(prompt))
  }
  assert.equal(calls.length,0)
})
test('multimodal input, base64 image output and SSE fragments',async()=>{
  const image='iVBORw0KGgo='
  assert.equal(await chat([{type:'text',text:'describe'},{type:'image_url',image_url:{url:'data:image/jpeg;base64,'+image}}]),null)
  assert.match(calls.at(-1).input[0].image_url.url,/^data:image\/png/)
  outcome='block'
  assert.equal((await safetyCheck('test','/images/generations',{},JSON.stringify({data:[{b64_json:image}]}))).status,403)
  assert.equal(events.at(-1).kind,'output')
  const sse=['abc','def'].map(content=>'data: '+JSON.stringify({choices:[{delta:{content}}]})+'\n\n').join('')+'data: [DONE]\n'
  assert.equal((await chat('ok',sse)).status,403)
  assert.equal(calls.at(-1).input[0].text,'abcdef')
  outcome='ok'
})
test('suspended users, unsupported media, invalid outputs and outages fail closed',async()=>{
  hold=true
  assert.equal((await chat('hi')).status,403)
  hold=false
  assert.equal((await safetyCheck('test','/videos/upscale',{})).status,403)
  assert.equal((await chat('ok','not json')).status,503)
  assert.equal((await chat([{image_url:{url:'https://example.com/file'}}])).status,503)
  outcome='error'
  assert.equal((await chat('hello')).status,503)
  outcome='ok'
  delete process.env.OPENAI_MODERATION_API_KEY
  assert.equal((await chat('ok')).status,503)
})
