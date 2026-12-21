import { session } from './session.mjs'
let active
function stop() {
  active?.abort()
  active = null
}
async function begin({ id, streamId, config }) {
  stop()
  const controller = (active = new AbortController())
  const { signal } = controller
  function emit(type, data) {
    if (!signal.aborted)
      chrome.runtime
        .sendMessage({ to: 'worker', type, id, ...data })
        .catch(() => controller.abort())
  }
  const fail = (error) => {
    if (!signal.aborted) {
      emit('error', { error })
      controller.abort()
    }
  }
  let media, ctx, monitor
  signal.addEventListener('abort', () => {
    clearInterval(monitor)
    media?.getTracks().forEach((t) => t.stop())
    ctx?.close()
  })
  try {
    media = await navigator.mediaDevices.getUserMedia({
      audio: {
        mandatory: { chromeMediaSource: 'tab', chromeMediaSourceId: streamId },
      },
      video: false,
    })
    if (signal.aborted) {
      media.getTracks().forEach((t) => t.stop())
      return
    }
    media.getAudioTracks()[0].onended = () => fail('Tab audio ended.')
    ctx = new AudioContext({ sampleRate: 24000 })
    const source = ctx.createMediaStreamSource(media)
    source.connect(ctx.destination)
    await ctx.resume()
    await ctx.audioWorklet.addModule('audio.js')
    const prompt = (await (await fetch('translation-prompt.txt')).text()).trim()
    if (signal.aborted) return
    const pipeline = session({
      config,
      prompt,
      signal,
      fail,
      line: (rows) => emit('line', { rows }),
      status: (state, timing) => emit('status', { state, timing }),
    })
    const work = new AudioWorkletNode(ctx, 'capture')
    work.port.postMessage(-1)
    let level = 0
    work.port.onmessage = ({ data }) => {
      if (typeof data === 'number') level = data
      else if (data instanceof ArrayBuffer) pipeline.push({ pcm: data, level })
    }
    source.connect(work).connect(ctx.destination)
    emit('status', { state: 'listening' })
    monitor = setInterval(pipeline.tick, 1000)
  } catch {
    fail(
      'Can’t capture audio here. Play a video in a regular Chrome tab and try again.',
    )
  }
}
chrome.runtime.onMessage.addListener((m, sender, reply) => {
  if (m.to !== 'audio') return
  if (m.type === 'stop') stop()
  if (m.type === 'start') begin(m)
  reply({ active: !!active && !active.signal.aborted })
})
