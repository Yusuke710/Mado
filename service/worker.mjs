import { DurableObject } from 'cloudflare:workers'
import { digest, verify, allowed, Ledger } from './access.mjs'
import privacy from './privacy.html'
import prompt from './dialogue.txt'
const json = (data, status = 200) =>
  Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } })
const err = (status) => json({ status }, status)
const seconds = () => Math.floor(Date.now() / 1000)
export class Access extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env)
    this.ledger = new Ledger(ctx.storage.sql)
  }
  async alarm() {
    this.ledger.clean(seconds())
    if (this.ledger.pending())
      await this.ctx.storage.setAlarm(Date.now() + 43200000)
  }
  async issue(entry) {
    if (!(await this.ctx.storage.getAlarm()))
      await this.ctx.storage.setAlarm(Date.now() + 86400000)
    return this.ledger.issue(entry, seconds())
  }
  revoke(id) {
    this.ledger.logout(id)
    return true
  }
  charge(id, type) {
    return this.ledger.charge(id, type, this.env, seconds())
  }
}
async function handle(req, env) {
  const path = new URL(req.url).pathname
  if (path === '/privacy' && req.method === 'GET')
    return new Response(privacy, {
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Content-Security-Policy':
          "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'",
        'Referrer-Policy': 'no-referrer',
      },
    })
  if (path === '/health' && req.method === 'GET')
    return json({ service: 'Mado', version: 1 })
  if (
    req.method !== 'POST' ||
    !['/signin', '/signout', '/speech', '/translate'].includes(path)
  )
    return err(404)
  if (!req.headers.get('content-type')?.startsWith('application/json'))
    return err(415)
  const size = Number(req.headers.get('content-length'))
  if (!size || size > 8192) return err(413)
  let body
  try {
    body = await req.json()
  } catch {
    return err(400)
  }
  if (!body || typeof body !== 'object') return err(400)
  const access = env.ACCESS.get(env.ACCESS.idFromName('beta-v1'))
  if (path === '/signin') {
    let account
    try {
      account = await verify(body.credential, body.proof)
    } catch {
      return err(401)
    }
    if (!allowed(env, account.member))
      return json({ invite: account.member }, 403)
    const token = crypto.randomUUID() + crypto.randomUUID(),
      expiry = seconds() + 43200
    if (!(await access.issue({ ...account, id: await digest(token), expiry })))
      return err(401)
    return json({ token, expires: expiry * 1000 })
  }
  const auth = req.headers.get('Authorization')
  if (!/^Bearer [0-9a-f-]{72}$/.test(auth || '')) return err(401)
  const id = await digest(auth.slice(7))
  if (path === '/signout') {
    await access.revoke(id)
    return json({ ok: true })
  }
  const { current, prior } = body
  if (
    path === '/translate' &&
    (typeof current !== 'string' ||
      !current.trim() ||
      current.length > 130 ||
      typeof prior !== 'string' ||
      prior.length > 80)
  )
    return err(400)
  const result = await access.charge(id, path.slice(1))
  if (result !== 200) return err(result)
  if (!env.ELEVENLABS_API_KEY || !env.OPENROUTER_API_KEY) return err(503)
  if (path === '/speech') {
    const duration = Math.min(14400, Number(env.SESSION_SECONDS))
    const r = await fetch(
      'https://api.elevenlabs.io/v1/single-use-token/realtime_scribe?max_session_duration_seconds=' +
        duration,
      {
        method: 'POST',
        headers: { 'xi-api-key': env.ELEVENLABS_API_KEY },
        signal: AbortSignal.timeout(8500),
      },
    )
    if (!r.ok) return err(502)
    const { token } = await r.json()
    if (!token) return err(502)
    return json({ token, model: env.SPEECH_MODEL, seconds: duration })
  }
  const model = env.TRANSLATION_MODEL
  const r = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    signal: AbortSignal.timeout(6500),
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer ' + env.OPENROUTER_API_KEY,
    },
    body: JSON.stringify({
      model,
      stream: true,
      provider: { sort: 'latency' },
      max_tokens: 72,
      temperature: 0.1,
      ...(model.startsWith('google/')
        ? { reasoning: { effort: model.includes('2.5') ? 'none' : 'minimal' } }
        : {}),
      messages: [
        { role: 'system', content: prompt },
        { role: 'user', content: 'Prior: ' + prior + '\nCURRENT: ' + current },
      ],
    }),
  })
  if (!r.ok || !r.body) return err(502)
  // Only forward generated text, never upstream metadata or diagnostic messages.
  let rest = ''
  const stream = r.body
    .pipeThrough(new TextDecoderStream())
    .pipeThrough(
      new TransformStream({
        transform(chunk, out) {
          const rows = (rest + chunk).split('\n')
          rest = rows.pop()
          for (const row of rows) {
            if (!row.startsWith('data:')) continue
            const value = row.slice(5).trim()
            if (!value || value === '[DONE]') continue
            const piece = JSON.parse(value).choices?.[0]?.delta?.content
            if (typeof piece === 'string') out.enqueue(piece)
          }
        },
      }),
    )
    .pipeThrough(new TextEncoderStream())
  return new Response(stream, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  })
}
export default {
  async fetch(req, env) {
    try {
      return await handle(req, env)
    } catch {
      return err(502)
    }
  },
}
