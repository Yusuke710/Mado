import { test } from 'node:test'
import assert from 'node:assert/strict'

test('worker isolates settings, captures only on start, releases on stop, ignores stale events', async (t) => {
  const local = {},
    session = {},
    events = [],
    listeners = {}
  const area = (items) => ({
    get: async (keys) =>
      typeof keys === 'object'
        ? { ...keys, ...items }
        : { [keys]: items[keys] },
    set: async (data) => Object.assign(items, data),
    remove: async (keys) => {
      for (const k of [keys].flat()) delete items[k]
    },
    setAccessLevel: async ({ accessLevel }) =>
      assert.equal(accessLevel, 'TRUSTED_CONTEXTS'),
  })
  let active = false
  const listen = (key) => ({
    addListener: (fn) => {
      listeners[key] = fn
    },
  })
  const getURL = (name) => 'chrome-extension://mock/' + name
  globalThis.chrome = {
    storage: { local: area(local), session: area(session) },
    runtime: {
      getURL,
      onMessage: listen('message'),
      onInstalled: listen('installed'),
      getContexts: async () => (active ? [{}] : []),
      sendMessage: async (m) => events.push(m),
    },
    tabs: {
      create: async ({ url }) => events.push(url),
      query: async () => [{ id: 7, url: 'https://example.com/show' }],
      sendMessage: async (tab, m) => {
        assert.equal(tab, 7)
        events.push(m)
      },
      onUpdated: listen('update'),
      onRemoved: listen('remove'),
    },
    offscreen: {
      createDocument: async () => {
        active = true
      },
      closeDocument: async () => {
        active = false
      },
    },
    action: {
      setBadgeText: async () => {},
      setBadgeBackgroundColor: async () => {},
    },
    tabCapture: {
      getMediaStreamId: async ({ targetTabId }) => {
        assert.equal(targetTabId, 7)
        return 'stream'
      },
    },
    scripting: { executeScript: async () => {} },
    commands: { onCommand: listen('command') },
  }
  t.after(() => {
    delete globalThis.chrome
  })
  await import('../extension/worker.js')
  const message = (from, type, data = {}) =>
    new Promise((resolve) =>
      listeners.message(
        { to: 'worker', tabId: 7, type, ...data },
        {
          url: getURL(from + '.html'),
          ...(from === 'options' ? { tab: { id: 9 } } : {}),
        },
        resolve,
      ),
    )
  const popup = (...args) => message('popup', ...args)
  listeners.installed({ reason: 'update' })
  assert.equal(events.length, 0)
  listeners.installed({ reason: 'install' })
  assert.deepEqual(events, [getURL('welcome.html')])
  assert.match((await message('welcome', 'start')).error, /video tab/)
  assert.equal(active, false)
  await popup('preview')
  assert.equal(events.at(-1).mode, 'preview')
  assert.equal(active, false)
  assert.match((await popup('start')).error, /Sign in/)
  session.auth = { token: 'session-only', expires: Date.now() + 10000 }
  assert.equal((await popup('start')).ok, true)
  assert.equal(active, true)
  assert.equal(events.at(-1).streamId, 'stream')
  const { id } = session.run
  await message('offscreen', 'line', { id, rows: ['Japanese', 'English'] })
  assert.equal(events.at(-1).rows[1], 'English')
  await popup('prefs', { prefs: { size: 'L' } })
  assert.equal(events.at(-1).prefs.size, 'L')
  await popup('stop')
  assert.equal(active, false)
  assert.equal(session.run, undefined)
  await message('offscreen', 'line', { id, rows: ['late', 'late'] })
  assert.equal(events.at(-1).type, 'close')
  await popup('start')
  await listeners.remove(7)
  assert.equal(active, false)
  assert.ok(
    !JSON.stringify(events.filter((m) => m.to === 'overlay')).includes(
      'session-only',
    ),
  )
  assert.ok(!JSON.stringify(session).includes('-key'))
  let revoked
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    revoked = { url, init }
    return Response.json({ ok: true })
  })
  await popup('logout')
  assert.equal(session.auth, undefined)
  assert.match(revoked.url, /\/signout$/)
  assert.equal(revoked.init.headers.Authorization, 'Bearer session-only')
  assert.match((await popup('start')).error, /Sign in/)
})
