import { test } from 'node:test'
import assert from 'node:assert/strict'
import { translate } from '../extension/gateway.mjs'
import { origin } from '../extension/identity-config.mjs'

test('send bounded dialogue to Mado and progressively paint streamed English', async (t) => {
  const lines = []
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    assert.equal(url, origin + '/translate')
    assert.equal(init.headers.Authorization, 'Bearer session')
    assert.equal(init.credentials, 'omit')
    assert.deepEqual(JSON.parse(init.body), {
      current: '今'.repeat(130),
      prior: '前'.repeat(80),
    })
    const stream = new ReadableStream({
      start(c) {
        c.enqueue('Going')
        c.enqueue(' home?')
        c.close()
      },
    })
    return new Response(stream.pipeThrough(new TextEncoderStream()))
  })
  await translate({
    current: '今'.repeat(140),
    prior: '前'.repeat(81),
    token: 'session',
    signal: new AbortController().signal,
    update: (line) => lines.push(line),
  })
  assert.deepEqual(lines, ['Going', 'Going home?'])
})
