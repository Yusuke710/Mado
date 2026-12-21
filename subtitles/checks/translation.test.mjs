import { test } from 'node:test'
import assert from 'node:assert/strict'
import { english } from '../english.mjs'
import { tuning } from '../tune.mjs'

test('pinning a translator leaves adaptive audio segmentation on', () => {
  const changes = []
  const tune = tuning((r) => changes.push(r), {
    override: 'example/fast',
    checkpoint: null,
  })
  for (let i = 0; i < 25; i++) {
    tune.result('example/fast', 200, true)
    tune.record({ n: 12, ms: 400, duration: 3000, forced: true })
  }
  assert.equal(tune.model(0), 'example/fast')
  assert.equal(tune.model(0.06), 'example/fast')
  assert.equal(changes.length, 1)
  assert.equal(changes[0].type, 'tune_audio')
  assert.equal(tune.limit(), 56)
})
test('streams partial English, supplies the preceding line and reads reported cost', async (t) => {
  const outputs = []
  t.mock.method(globalThis, 'fetch', async (url, { body }) => {
    const request = JSON.parse(body)
    assert.equal(request.model, 'example/fast')
    assert.equal(request.stream, true)
    assert.equal(request.messages[1].content, 'Prior: え？\nCURRENT: なんで？')
    const events = [
      { choices: [{ delta: { content: 'How' } }] },
      { choices: [{ delta: { content: ' come?' } }] },
      { usage: { cost: 0.0001 } },
    ]
    const text =
      events.map((e) => 'data: ' + JSON.stringify(e) + '\n\n').join('') +
      'data: [DONE]\n\n'
    const bytes = new TextEncoder().encode(text)
    return new Response(
      new ReadableStream({
        start(c) {
          c.enqueue(bytes.slice(0, 9))
          c.enqueue(bytes.slice(9))
          c.close()
        },
      }),
    )
  })
  const result = await english(
    'なんで？',
    'え？',
    new AbortController().signal,
    (x) => outputs.push(x),
    'example/fast',
  )
  assert.deepEqual(outputs, ['How', 'How come?'])
  assert.equal(result.cost, 0.0001)
  assert.ok(result.first <= result.ms)
})
