import { caption } from './captions.mjs'
import { translate } from './translate.mjs'
import { recognize } from './providers.mjs'

// One tab, one stream. No provider is contacted until the tab emits audio.
export function session({
  config,
  signal,
  prompt,
  line,
  status,
  fail,
  stt = recognize,
  translateLine = translate,
  clock = () => performance.now(),
}) {
  let send,
    starting = false,
    ready = false,
    started = clock(),
    lastSound = started
  let frames = 0,
    quiet = 0,
    speaking = false,
    pending = []
  let seq = 0,
    latest = 0,
    prior = '',
    lastEnglishAt = -Infinity,
    inflight = 0,
    errors = 0,
    spent = 0
  async function request(id, current, context, cut) {
    inflight++
    const t = clock()
    try {
      const r = await translateLine({
        current,
        prior: context,
        signal,
        model: config.translator,
        key: config.router,
        prompt,
        update(out) {
          if (signal.aborted || id < latest) return
          latest = id
          lastEnglishAt = clock()
          line([current, out])
        },
      })
      if (signal.aborted) return
      errors = 0
      spent += r.cost ?? 0.00008
      if (r.first != null)
        status('live', {
          speechMs: Math.round(t - cut),
          englishMs: Math.round(r.first),
        })
      if (spent >= 0.155) fail('Translation session limit reached.')
    } catch {
      if (!signal.aborted && ++errors >= 3)
        fail(
          'Translation failed. Check your OpenRouter key, model and credits.',
        )
    } finally {
      inflight--
    }
  }
  function onText(raw, final) {
    if (signal.aborted) return
    const cut = final ? (pending.shift() ?? clock()) : null
    const clean = caption(raw, final)
    if (!clean) return
    // Let the previous pair stay readable during the next utterance.
    // At startup and after a pause, show partial Japanese immediately.
    if (clock() - lastEnglishAt > 4200) line([clean, ''])
    if (!final) return
    if (seq >= 9500) return fail('Translation session limit reached.')
    if (inflight < 4) request(++seq, clean, prior, cut)
    // Avoid risking a translation of the previous speaker's complete turn.
    prior = /[。！？!?][」』”"]?$/u.test(clean) ? '' : clean
  }
  async function connect() {
    starting = true
    status('connecting')
    try {
      send = await stt({
        key: config.eleven,
        model: config.speech,
        signal,
        onText,
        onError: fail,
        onReady() {
          ready = true
          status('live')
        },
      })
    } catch (e) {
      if (!signal.aborted)
        fail(
          e.message?.includes('ElevenLabs')
            ? e.message
            : 'Could not connect to ElevenLabs. Try again.',
        )
    }
  }
  // Match the original 24 kHz / 50 ms worklet. Keep a short lead-in during handshake.
  const queue = []
  function push({ pcm, level }) {
    const now = clock()
    if (signal.aborted) return
    if (level > 0.003) {
      lastSound = now
      if (!starting) connect()
    }
    if (!ready || !send) {
      queue.push({ pcm, level })
      if (queue.length > 40) queue.shift()
      return
    }
    while (queue.length) feed(queue.shift())
    feed({ pcm, level })
  }
  function feed({ pcm, level }) {
    const voiced = level > 300 / 32768
    quiet = voiced ? 0 : quiet + 1
    speaking ||= voiced
    frames++
    const commit =
      frames >= 56 ||
      (speaking &&
        ((frames >= 24 && quiet >= 4) || (frames >= 45 && quiet >= 2)))
    send(pcm, commit)
    if (commit) {
      pending.push(clock())
      if (pending.length > 8) pending.shift()
      frames = quiet = 0
      speaking = false
    }
  }
  function tick() {
    const elapsed = clock() - started
    if (elapsed >= 14400000) return fail('Four-hour session complete.')
    if (!starting && elapsed > 15000)
      return fail(
        'No tab audio. Play the video or try another title. Protected players may block capture.',
      )
    if (ready && clock() - lastSound > 90000)
      return fail(
        'Stopped after 90 seconds of silence. Resume playback and start again.',
      )
  }
  return { push, tick }
}
