import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

test('capture mixes stereo into contiguous 50 ms signed PCM frames', () => {
  let Capture
  const messages = []
  runInNewContext(
    readFileSync(new URL('../../extension/audio.js', import.meta.url), 'utf8'),
    {
      AudioWorkletProcessor: class {
        port = { postMessage: (m) => messages.push(m) }
      },
      registerProcessor(name, processor) {
        assert.equal(name, 'capture')
        Capture = processor
      },
    },
  )
  const capture = new Capture()
  capture.port.onmessage({ data: -1 })
  for (let i = 0; i < 19; i++)
    capture.process([[new Float32Array(128).fill(1), new Float32Array(128)]])
  assert.equal(messages.length, 4)
  for (const i of [0, 2]) {
    assert.ok(Math.abs(messages[i] - 0.5) < 0.001)
    assert.equal(messages[i + 1].byteLength, 2400)
    assert.ok(new Int16Array(messages[i + 1]).every((v) => v === 16383))
  }
})
