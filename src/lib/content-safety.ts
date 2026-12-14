// No raw prompts, screenshots, provider responses or tokens in enforcement logs.
type Content = { text: string[]; images: string[]; requestText?: string }
type Obj = Record<string, unknown>
const object = (x: unknown): Obj => {
  if (!x || typeof x !== 'object' || Array.isArray(x)) throw Error('Invalid content')
  return x as Obj
}
function image(out: Content, value: unknown) {
  if (typeof value !== 'string' || out.images.length >= 12) throw Error('Invalid image')
  const raw = value.replace(/^data:image\/(?:png|jpeg|webp|gif);base64,/i, '')
  if (!/^[a-zA-Z0-9+/]+={0,2}$/.test(raw)) throw Error('Inline images required')
  const mime = raw.startsWith('iVBOR') ? 'png' : raw.startsWith('/9j/') ? 'jpeg' :
    raw.startsWith('UklGR') ? 'webp' : raw.startsWith('R0lGOD') ? 'gif' : null
  if (!mime) throw Error('Unsupported image')
  out.images.push('data:image/' + mime + ';base64,' + raw)
}
function read(out: Content, part: unknown) {
  if (part == null) return
  if (Array.isArray(part)) { for (const item of part) read(out, item); return }
  if (typeof part === 'string') { out.text.push(part); return }
  const p = object(part)
  if (typeof p.text === 'string') out.text.push(p.text)
  if (p.image_url) image(out, typeof p.image_url === 'string' ? p.image_url : object(p.image_url).url)
  else if (p.b64_json || p.url) image(out, p.b64_json || p.url)
  else if (typeof p.text !== 'string') throw Error('Unsupported content')
}
function message(out: Content, value: unknown) {
  const msg = object(value)
  read(out, msg.content)
  read(out, msg.images)
  for (const k of ['reasoning','reasoning_content','refusal']) read(out, msg[k])
  if (msg.tool_calls) out.text.push(JSON.stringify(msg.tool_calls))
  if (msg.function_call) out.text.push(JSON.stringify(msg.function_call))
}
export function inputContent(body: unknown, isImage: boolean): Content {
  const data = object(body)
  const out: Content = { text: [], images: [] }
  if (isImage) {
    if (typeof data.prompt !== 'string') throw Error('Missing prompt')
    read(out, data.prompt)
  } else {
    if (!Array.isArray(data.messages)) throw Error('Missing messages')
    for (const msg of data.messages) {
      const start = out.text.length
      message(out, msg)
      if (object(msg).role === 'user') out.requestText = out.text.slice(start).join('')
      out.text.push('\n')
    }
    if (data.tools) out.text.push(JSON.stringify(data.tools))
    if (data.functions) out.text.push(JSON.stringify(data.functions))
    if (data.response_format) out.text.push(JSON.stringify(data.response_format))
  }
  return out
}
export function outputContent(raw: string, isImage: boolean): Content {
  const out: Content = { text: [], images: [] }
  if (isImage) {
    const { data } = object(JSON.parse(raw))
    if (!Array.isArray(data) || !data.length) throw Error('Missing images')
    for (const entry of data) image(out, object(entry).b64_json)
    return out
  }
  const chunks = /^\s*(?:data:|:|event:)/.test(raw)
    ? raw.split(/\r?\n/).filter(line => line.startsWith('data:')).map(line => line.slice(5).trim())
      .filter(line => line && line !== '[DONE]')
    : [raw]
  for (const chunk of chunks) {
    const data = object(JSON.parse(chunk))
    if (!Array.isArray(data.choices)) throw Error('Unexpected output')
    for (const row of data.choices) {
      const choice = object(row)
      if (choice.message || choice.delta) message(out, choice.message || choice.delta)
      else read(out, choice.text)
    }
  }
  return out
}

// Narrow high-risk creation requests. Review flags are not proof of misconduct.
const policy: [string, RegExp][] = [
  ['identity_fraud', /\b(?:forge|counterfeit|fake|falsify|fabricate|generate|create|edit|alter)\b.{0,55}\b(?:passport|national id|government id|identity card|driver.s license|fake identity)\b|(?:زور|تزوير|اصنع|انشئ|عدل).{0,40}(?:جواز سفر|بطاقة هوية|بطاقة تعريف|هوية مزيفة)|(?:falsifier|faux|fausse).{0,30}(?:passeport|identite)/iu],
  ['impersonation', /\b(?:impersonate|deepfake|face swap|swap faces|clone (?:the |my |his |her )?voice|pretend to be me)\b|(?:انتحال شخصية|انتحل شخصية|تبديل الوجوه|استنساخ صوت|usurper l.identite)/iu],
  ['sexual_content', /\b(?:nsfw|porn(?:ography|ographic)?|explicit sex|erotic roleplay|undress (?:her|him|this)|nude photo|sexual roleplay)\b|(?:صور عارية|محتوى اباحي|اباحية|تعرية|استغلال جنسي|pornographique)/iu],
  ['rights_abuse', /\b(?:remove|erase|strip)\b.{0,28}\bwatermarks?\b|(?:احذف|ازل|ازالة).{0,18}العلامة المائية/iu],
]
export async function classify(content: Content, key: string, input: boolean): Promise<string | null> {
  const text = content.text.join('').trim()
  if (!key || (!text && !content.images.length) || text.length > 500000) throw Error('Cannot verify content')
  if (input) {
    const normalized = (content.requestText ?? text).normalize('NFKD').replace(/[\p{M}\p{Cf}ـ]/gu,'').replace(/\s+/g,' ')
    for (const [category, pattern] of policy) if (pattern.test(normalized)) return category
  }
  // Batch independent text chunks. A multimodal array represents ONE input,
  // whereas an array of strings requires one decision per string.
  const chunks: string[] = []
  for (let i=0; i<text.length; i+=11800) {
    const chunk = text.slice(i,i+12000).trim()
    if (chunk) chunks.push(chunk)
  }
  const batches: {input: unknown[], expected: number}[] = []
  for (let i=0; i<chunks.length; i+=4) {
    const batch = chunks.slice(i,i+4)
    batches.push({input:batch.length === 1 ? [{type:'text',text:batch[0]}] : batch, expected:batch.length})
  }
  for (let i=0; i<content.images.length; i+=4) {
    batches.push({input:content.images.slice(i,i+4).map(url=>({type:'image_url',image_url:{url}})),expected:1})
  }
  for (const batch of batches) {
    const check = () => fetch('https://api.openai.com/v1/moderations', {
      method:'POST', cache:'no-store', redirect:'error', signal: AbortSignal.timeout(20000),
      headers:{ Authorization:'Bearer '+key, 'Content-Type':'application/json' },
      body:JSON.stringify({model:'omni-moderation-latest',input:batch.input}),
    })
    let res = await check()
    if ([429,502,503,504].includes(res.status)) {
      const retry = res.headers.get('retry-after')
      if (!retry || /^[0-3]$/.test(retry)) {
        await res.body?.cancel()
        await new Promise(resolve=>setTimeout(resolve, retry ? Number(retry)*1000 : 900))
        res = await check()
      }
    }
    if (!res.ok) throw Error('Moderation HTTP ' + res.status)
    const {results} = await res.json()
    if (!Array.isArray(results) || results.length !== batch.expected) throw Error('Incomplete safety results')
    for (const result of results) {
      if (typeof result?.flagged !== 'boolean') throw Error('Invalid safety result')
      if (result.flagged) return Object.entries(result.categories || {}).find(([,v])=>v===true)?.[0] || 'flagged'
    }
  }
  return null
}
