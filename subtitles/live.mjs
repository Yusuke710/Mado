import { caption } from './captions.mjs'
import { tuning } from './tune.mjs'
import { streamSTT } from './v3.mjs'
import { english } from './english.mjs'
import { appendFileSync } from 'node:fs'
const log = (obj) =>
  appendFileSync(
    new URL('./latency.jsonl', import.meta.url),
    JSON.stringify({ at: Date.now(), ...obj }) + '\n',
    { mode: 0o600 },
  )
// To carry over usage across process restarts, supply the previous stop counters.
let elapsed = Number(process.env.PRIOR_MS || 0),
  spent = Number(process.env.PRIOR_USD || 0),
  calls = Number(process.env.PRIOR_CALLS || 0)
if (![elapsed, spent, calls].every((x) => Number.isFinite(x) && x >= 0))
  throw Error('Invalid usage counters')
const maxTime = 240 * 60 * 1000
export function startLive(ready, paint, fail) {
  const start = Date.now(),
    abort = new AbortController()
  const tune = tuning((item) => log({ start, ...item }))
  let conn,
    closed = false,
    connected = false,
    generation = 0,
    retries = 0,
    retryTimer,
    watch,
    issued = false
  let frames = 0,
    quiet = 0,
    speaking = false,
    commits = 0,
    first = 0,
    firstVoice = 0,
    waiting = 0,
    last = 0
  let pending = [],
    part = '',
    ja = '',
    en = '',
    prior = '',
    renderCut = 0,
    renderId = 0
  let lastAudio = Date.now(),
    lastAnswer = Date.now()
  const budget = setInterval(() => {
    if (
      Date.now() - start + elapsed >= maxTime ||
      spent >= 0.155 ||
      calls >= 9500
    )
      return fail('利用上限に達しました')
    if (connected && Date.now() - lastAudio > 20000)
      return fail('音声の共有が停止しました')
    if (connected && pending.length > 3 && Date.now() - lastAnswer > 13000)
      retry('timeout')
  }, 1000)
  function retry(reason) {
    if (closed) return
    generation++
    connected = false
    clearTimeout(watch)
    conn?.end()
    log({ start, type: 'retry', reason })
    if (++retries > 7 || /quota|auth|permission|credit|denied/.test(reason))
      return fail('ElevenLabs · ' + reason)
    paint('再接続中…', en)
    retryTimer = setTimeout(connect, Math.min(12000, 500 * 2 ** retries))
  }
  function connect() {
    const seq = ++generation,
      t = Date.now()
    watch = setTimeout(() => retry('handshake'), 13000)
    conn = streamSTT((type, text) => {
      if (closed || seq !== generation) return
      if (type === 'session_started') {
        connected = true
        clearTimeout(watch)
        pending = []
        part = ''
        frames = quiet = first = firstVoice = 0
        speaking = false
        lastAudio = lastAnswer = Date.now()
        log({
          start,
          type,
          ms: Date.now() - t,
          model: 'scribe_v3_live',
          translator: tune.model(spent),
          limitMs: tune.limit() * 50,
          pinned: tune.pinned,
        })
        if (!issued) {
          issued = true
          ready()
        }
        return
      }
      if (type === 'partial_transcript' && text) {
        const interim = caption(text)
        if (interim !== text.trim())
          log({
            start,
            type: 'filler',
            phase: 'partial',
            action: interim ? 'trim' : 'skip',
          })
        if (!interim) return
        if (!first) {
          first = Date.now()
          log({
            start,
            type: 'partial',
            id: commits + 1,
            ms: !pending.length && firstVoice ? first - firstVoice : null,
          })
        }
        part = interim
        paint(part, en)
        return
      }
      if (type === 'committed_transcript') {
        retries = 0
        lastAnswer = Date.now()
        const chunk = pending.shift()
        const id = chunk?.id || ++commits
        log({
          start,
          type: 'final',
          id,
          ms: chunk ? Date.now() - chunk.time : null,
          duration: chunk?.duration,
          chars: text.length,
        })
        if (chunk)
          tune.record({
            n: text.trim().length,
            ms: Date.now() - chunk.time,
            duration: chunk.duration,
            forced: chunk.forced,
          })
        const clean = caption(text, true)
        if (clean !== text.trim())
          log({
            start,
            id,
            type: 'filler',
            phase: 'final',
            action: clean ? 'trim' : 'skip',
          })
        part = ''
        if (!clean) {
          paint(ja, en)
          return
        }
        ja = clean
        paint(ja, en)
        if (waiting < 4 && calls < 9500 && spent < 0.155)
          translate(id, ja, prior, chunk?.time || Date.now())
        prior = ja
        return
      }
      if (
        /error|exceeded|denied|disconnected|session_time_limit|insufficient/.test(
          type,
        )
      )
        retry(type)
    })
  }
  async function translate(id, current, context, cut) {
    const model = tune.model(spent)
    calls++
    waiting++
    let shown = false
    try {
      const r = await english(
        current,
        context,
        abort.signal,
        (out) => {
          if (closed || id < last) return
          if (!shown) {
            renderCut = cut
            renderId = id
            last = id
            shown = true
          }
          en = out
          paint(part || ja, en)
        },
        model,
      )
      spent += r.cost ?? 0.00008
      if (r.first != null) tune.result(model, r.first, true)
      log({
        start,
        id,
        type: 'english',
        model,
        first: r.first,
        ms: r.ms,
        afterCut: Date.now() - cut,
        show: shown,
        cost: r.cost,
        spent,
      })
    } catch (e) {
      spent += 0.00008
      tune.result(model, 5000, false)
      log({ start, id, type: 'translation_error', reason: e.name })
    } finally {
      waiting--
    }
  }
  connect()
  return {
    painted() {
      if (renderCut) {
        log({
          start,
          type: 'display',
          id: renderId,
          ms: Date.now() - renderCut,
        })
        renderCut = 0
      }
    },
    push(pcm) {
      if (!connected || closed) return
      if (pcm.length !== 2400) return fail('音声形式エラー')
      const gap = Date.now() - lastAudio
      lastAudio = Date.now()
      if (gap > 350) log({ start, type: 'audio_gap', ms: gap })
      let sum = 0
      for (let i = 0; i < pcm.length; i += 2) sum += pcm.readInt16LE(i) ** 2
      const level = Math.sqrt(sum / 1200)
      if (level > 220 && !firstVoice) firstVoice = lastAudio
      quiet = level > 300 ? 0 : quiet + 1
      speaking ||= level > 300
      frames++
      const commit =
        (speaking &&
          ((frames >= 32 && quiet >= 4) || (frames >= 45 && quiet >= 2))) ||
        frames >= tune.limit()
      conn.send(pcm, commit)
      if (commit) {
        pending.push({
          id: ++commits,
          time: lastAudio,
          duration: frames * 50,
          forced: frames >= tune.limit(),
        })
        part = ''
        first = firstVoice = frames = quiet = 0
        speaking = false
      }
    },
    abort() {
      if (closed) return
      closed = true
      clearInterval(budget)
      clearTimeout(watch)
      clearTimeout(retryTimer)
      abort.abort()
      conn?.end()
      elapsed += Date.now() - start
      log({ start, type: 'stop', elapsed, spent, calls })
    },
  }
}
