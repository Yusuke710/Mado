import { readFileSync } from 'node:fs'
const prompt = readFileSync(
  new URL('./translation-prompt.txt', import.meta.url),
  'utf8',
).trim()
export async function english(
  current,
  prior,
  signal,
  update,
  model = 'google/gemini-2.5-flash-lite',
) {
  const t = Date.now()
  const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + process.env.OPENROUTER_API_KEY,
      'Content-Type': 'application/json',
    },
    signal: AbortSignal.any([signal, AbortSignal.timeout(5000)]),
    body: JSON.stringify({
      model,
      stream: true,
      provider: { sort: 'latency' },
      temperature: 0.1,
      max_tokens: 72,
      ...(model.startsWith('google/')
        ? { reasoning: { effort: model.includes('2.5') ? 'none' : 'minimal' } }
        : {}),
      messages: [
        { role: 'system', content: prompt },
        {
          role: 'user',
          content:
            'Prior: ' +
            prior.slice(-80) +
            '\nCURRENT: ' +
            current.slice(0, 130),
        },
      ],
    }),
  })
  if (!res.ok) throw Error('HTTP ' + res.status)
  let buffer = '',
    out = '',
    first,
    cost,
    provider
  for await (const part of res.body.pipeThrough(new TextDecoderStream())) {
    buffer += part
    const lines = buffer.split('\n')
    buffer = lines.pop()
    for (const line of lines) {
      if (!line.startsWith('data:')) continue
      const data = line.slice(5).trim()
      if (!data || data === '[DONE]') continue
      const j = JSON.parse(data)
      if (j.error) throw Error('stream error')
      provider ??= j.provider
      cost = j.usage?.cost ?? cost
      const delta = j.choices?.[0]?.delta?.content
      if (!delta) continue
      out += delta
      if (out.trim() && out.trim() !== '~') {
        first ??= Date.now() - t
        update(out.trim())
      }
    }
  }
  if (!out.trim()) throw Error('empty')
  return { out, first, cost, provider, ms: Date.now() - t }
}
