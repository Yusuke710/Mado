import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync, existsSync } from 'node:fs'
import { session } from '../extension/session.mjs'
import { defaults, preferences } from '../extension/settings.mjs'
import { recognize } from '../extension/providers.mjs'

test('Manifest uses active tab access and all entry points are packaged', () => {
  const dir = new URL('../extension/', import.meta.url)
  const m = JSON.parse(readFileSync(new URL('manifest.json', dir)))
  assert.equal(m.manifest_version, 3)
  assert.deepEqual(m.host_permissions, [
    'https://mado.manimate-ai.workers.dev/*',
  ])
  assert.equal(m.content_scripts, undefined)
  for (const f of [
    m.action.default_popup,
    ...Object.values(m.icons),
    m.background.service_worker,
    'offscreen.js',
    'offscreen.html',
    'gateway.mjs',
    'welcome.js',
    'welcome.css',
    'welcome.html',
    'manzai.webp',
    'popup.js',
    'overlay.js',
    'audio.js',
  ])
    assert.ok(existsSync(new URL(f, dir)), f)
  assert.deepEqual(
    preferences({
      ...defaults,
      original: false,
      router: 'private',
      eleven: 'private',
    }),
    { size: 'M', position: 'low', original: false },
  )
})
function setup() {
  const a = new AbortController(),
    lines = [],
    frames = [],
    jobs = [],
    errors = [],
    states = []
  let stt,
    now = 0
  const pipe = session({
    config: { token: 'test-session' },
    signal: a.signal,
    clock: () => now,
    stt: async (api) => {
      stt = api
      api.onReady()
      return (pcm, commit) => frames.push(commit)
    },
    translateLine: (args) => {
      const p = Promise.withResolvers()
      jobs.push({ ...args, ...p })
      return p.promise
    },
    line: (line) => lines.push(line),
    fail: (msg) => {
      errors.push(msg)
      a.abort()
    },
    status: (...args) => states.push(args),
  })
  const push = (n, level = 0.4) => {
    for (let i = 0; i < n; i++) {
      now += 50
      pipe.push({ pcm: new ArrayBuffer(2400), level })
    }
  }
  return {
    push,
    jobs,
    lines,
    frames,
    errors,
    states,
    stt: () => stt,
    tick: (ms) => {
      now = ms
      pipe.tick()
    },
    stop: () => a.abort(),
  }
}
test('silent or protected tabs do not contact providers', () => {
  const p = setup()
  p.push(300, 0)
  p.tick(15100)
  assert.match(p.errors[0], /No tab audio/)
  assert.equal(p.stt(), undefined)
})
test('50 ms frames, quiet boundary, context and out-of-order replies', async () => {
  const p = setup()
  p.push(1)
  await Promise.resolve()
  p.push(27)
  p.push(4, 0)
  assert.equal(p.frames.length, 32)
  assert.equal(p.frames.at(-1), true)
  const { sessionToken, onText } = p.stt()
  assert.equal(sessionToken, 'test-session')
  onText('うん。', false)
  assert.equal(p.lines.length, 0)
  onText('ほんま？', true)
  onText('嘘や！', true)
  assert.equal(p.jobs[1].prior, 'ほんま？')
  assert.equal(p.jobs[1].token, 'test-session')
  p.jobs[1].update('Just kidding!')
  p.jobs[0].update('Really?')
  assert.deepEqual(p.lines.at(-1), ['嘘や！', 'Just kidding!'])
  p.jobs[1].resolve({ first: 280, cost: 0.00001 })
  await Promise.resolve()
  assert.equal(p.states.at(-1)[1].englishMs, 280)
  p.stop()
  p.jobs[1].update('late')
  assert.equal(p.lines.at(-1)[1], 'Just kidding!')
})
test('long pauses release capture', async () => {
  const p = setup()
  p.push(1)
  await Promise.resolve()
  p.tick(90200)
  assert.match(p.errors[0], /silence/)
})
test('single-use token and selected model reach socket, provider key does not', async (t) => {
  const a = new AbortController()
  let socket
  t.mock.method(globalThis, 'fetch', async (url, { headers }) => {
    assert.equal(headers.Authorization, 'Bearer private')
    assert.equal(url, 'https://mado.manimate-ai.workers.dev/speech')
    return Response.json({ token: 'temporary', model: 'next', seconds: 300 })
  })
  class Socket {
    static OPEN = 1
    readyState = 1
    constructor(url) {
      this.url = url
      socket = this
    }
    send(text) {
      this.sent = JSON.parse(text)
    }
    close() {
      this.closed = true
    }
  }
  const old = globalThis.WebSocket
  globalThis.WebSocket = Socket
  t.after(() => {
    a.abort()
    globalThis.WebSocket = old
  })
  const send = await recognize({
    sessionToken: 'private',
    signal: a.signal,
    onReady() {},
    onError: assert.fail,
  })
  assert.match(socket.url, /token=temporary/)
  assert.match(socket.url, /model_id=next/)
  assert.doesNotMatch(socket.url, /private/)
  socket.onmessage({ data: '{"message_type":"session_started"}' })
  send(new ArrayBuffer(2400), true)
  assert.equal(socket.sent.sample_rate, 24000)
  assert.equal(socket.sent.commit, true)
  a.abort()
  assert.equal(socket.closed, true)
})

test('a Japanese reply never appears over the previous English question', async () => {
  const p = setup()
  p.push(1)
  await Promise.resolve()
  const { onText } = p.stt()
  onText('もう買', false)
  assert.deepEqual(p.lines.at(-1), ['もう買', ''])
  onText('もう買った？', true)
  p.jobs[0].update('Bought it yet?')
  onText('いいえ、', false)
  onText('いいえ、まだです。', true)
  assert.deepEqual(p.lines.at(-1), ['もう買った？', 'Bought it yet?'])
  p.jobs[1].update('No, not yet.')
  assert.deepEqual(p.lines.at(-1), ['いいえ、まだです。', 'No, not yet.'])
  p.tick(5500)
  onText('それなら', false)
  assert.deepEqual(p.lines.at(-1), ['それなら', ''])
})

test('a recent question disambiguates the reply, then context expires', async () => {
  const p = setup()
  p.push(1)
  await Promise.resolve()
  const { onText } = p.stt()
  onText('新幹線の切符', true)
  onText('はもう買いましたか？', true)
  onText('いいえ、まだです。', true)
  p.tick(8100)
  onText('明日、駅で買うつもりです。', true)
  assert.deepEqual(
    p.jobs.map((j) => j.prior),
    ['', '新幹線の切符', 'はもう買いましたか？', ''],
  )
})

test('a confirmed yes after a question survives without reviving tentative fillers', async () => {
  const p = setup()
  p.push(1)
  await Promise.resolve()
  const { onText } = p.stt()
  onText('はい。', true)
  onText('もう買った？', true)
  onText('うん。', false)
  assert.equal(p.jobs.length, 1)
  onText('はい。', true)
  assert.equal(p.jobs[1].current, 'はい。')
  assert.equal(p.jobs[1].prior, 'もう買った？')
  onText('うん。', true)
  onText('本当？', true)
  p.tick(7400)
  onText('はい。', true)
  assert.equal(p.jobs.length, 3)
  p.stop()
})
test('queue a fifth final while all translators are occupied and preserve measured speech time', async () => {
  const p = setup()
  p.push(1)
  await Promise.resolve()
  const { onText } = p.stt()
  for (const line of ['一', '二', '三', 'どこ？', '東京です。', '新宿？'])
    onText(line, true)
  assert.equal(p.jobs.length, 4)
  p.tick(550)
  p.jobs[0].resolve({ first: 15 })
  await Promise.resolve()
  assert.equal(p.jobs[4].current, '東京です。')
  assert.equal(p.jobs[4].prior, 'どこ？')
  p.jobs[4].resolve({ first: 300 })
  await Promise.resolve()
  assert.equal(p.jobs[5].prior, '東京です。')
  assert.equal(p.states.at(-1)[1].speechMs, 0)
  assert.equal(p.states.at(-1)[1].queueMs, 500)
  p.stop()
})
test('bound queued translation age and never launch queued work after stop', async () => {
  const p = setup()
  p.push(1)
  await Promise.resolve()
  const { onText } = p.stt()
  for (const line of ['一', '二', '三', '四', '五', '六', '七'])
    onText(line, true)
  p.tick(3000)
  p.jobs[0].resolve({ first: 300 })
  await Promise.resolve()
  assert.equal(p.jobs.length, 4)
  onText('八', true)
  onText('九', true)
  p.jobs[1].resolve({ first: 300 })
  await Promise.resolve()
  assert.equal(p.states.at(-1)[1].skipped, 3)
  p.stop()
  p.jobs[2].resolve({ first: 12 })
  await Promise.resolve()
  assert.equal(p.jobs.length, 6)
})
