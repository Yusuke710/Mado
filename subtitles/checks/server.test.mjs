import { test } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import WebSocket from 'ws'
import { createServer } from '../server.mjs'

async function setup(t, start) {
  const server = createServer(start)
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const origin = 'http://127.0.0.1:' + server.address().port
  const connect = (from = origin) => {
    const socket = new WebSocket(origin.replace('http:', 'ws:') + '/control', {
      origin: from,
    })
    t.after(() => socket.terminate())
    return socket
  }
  t.after(() => server.close())
  return { origin, connect }
}
async function receive(socket) {
  const [data] = await once(socket, 'message')
  return JSON.parse(data)
}

test('serves just the controller and capture script and rejects foreign origins', async (t) => {
  const { origin, connect } = await setup(t)
  assert.match(await (await fetch(origin)).text(), /字幕を開始/)
  assert.match(
    await (await fetch(origin + '/audio.js')).text(),
    /registerProcessor/,
  )
  for (const path of ['/.env', '/server.mjs', '/latency.jsonl'])
    assert.equal((await fetch(origin + path)).status, 404)
  await once(connect('https://example.org'), 'error')
})
test(
  'one controller, real PCM frames and paint acknowledgements, no stale callbacks',
  { timeout: 4000 },
  async (t) => {
    const sessions = []
    const { connect } = await setup(t, (ready, paint, fail) => {
      const { promise: closed, resolve } = Promise.withResolvers()
      const session = {
        closed,
        ready,
        paint,
        fail,
        frames: [],
        push(data) {
          this.frames.push(data)
        },
        painted() {
          this.visible = true
        },
        abort() {
          this.stopped = true
          resolve()
        },
      }
      sessions.push(session)
      ready()
      return session
    })
    const tab = connect()
    const idle = { live: false, rows: [] }
    assert.deepEqual(await receive(tab), idle)
    await once(connect(), 'error')
    tab.send('stream')
    assert.deepEqual(await receive(tab), { live: true, rows: [] })
    const first = sessions[0]
    first.paint('なんでやねん！', 'Oh, come on!')
    assert.deepEqual((await receive(tab)).rows, [
      'なんでやねん！',
      'Oh, come on!',
    ])
    const frame = Buffer.alloc(2400, 7)
    tab.send(frame)
    tab.send('paint')
    tab.send('stop')
    assert.deepEqual(await receive(tab), idle)
    assert.equal(first.stopped, true)
    assert.equal(first.visible, true)
    assert.deepEqual(first.frames, [frame])
    tab.send('stream')
    assert.equal((await receive(tab)).live, true)
    first.paint('late', 'late')
    first.fail('late')
    sessions[1].fail('quota')
    assert.deepEqual(await receive(tab), { ...idle, error: 'quota' })
    assert.equal(sessions[1].stopped, true)
    tab.send('stream')
    await receive(tab)
    tab.close()
    await once(tab, 'close')
    await sessions[2].closed
    assert.equal(sessions[2].stopped, true)
  },
)
