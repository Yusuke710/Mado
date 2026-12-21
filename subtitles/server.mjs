import { execFile } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { createServer as httpServer } from 'node:http'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { WebSocket, WebSocketServer } from 'ws'

export function createServer(startSession) {
  const assets = new Map([
    ['/', ['live.html', 'text/html']],
    ['/audio.js', ['../extension/audio.js', 'text/javascript']],
  ])
  const host = () => '127.0.0.1:' + server.address().port
  const server = httpServer((req, res) => {
    const asset = assets.get(req.url)
    if (req.method !== 'GET' || req.headers.host !== host() || !asset)
      return res.writeHead(404).end()
    res.writeHead(200, {
      'Content-Type': asset[1] + '; charset=utf-8',
      'Cache-Control': 'no-store',
      'Referrer-Policy': 'no-referrer',
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
    })
    res.end(readFileSync(new URL(asset[0], import.meta.url)))
  })
  const ws = new WebSocketServer({ noServer: true, maxPayload: 65536 })
  let owner
  server.on('upgrade', (req, socket, head) => {
    if (
      owner ||
      req.url !== '/control' ||
      req.headers.host !== host() ||
      req.headers.origin !== 'http://' + host()
    )
      return socket.destroy()
    ws.handleUpgrade(req, socket, head, (client) => {
      owner = client
      let session,
        live = false,
        rows = [],
        generation = 0
      function publish(error) {
        if (client.readyState === WebSocket.OPEN)
          client.send(JSON.stringify({ live, rows, error }))
      }
      function stop(error) {
        generation++
        session?.abort()
        session = null
        live = false
        rows = []
        publish(error)
      }
      client.on('error', () => client.terminate())
      client.on('close', () => {
        owner = null
        stop()
      })
      client.on('message', (data, binary) => {
        if (binary) {
          if (live) session?.push(data)
          return
        }
        const cmd = String(data)
        if (cmd === 'stop') return stop()
        if (cmd === 'paint') return session?.painted()
        if (cmd !== 'stream' || session) return
        const run = ++generation
        const next = startSession(
          () => {
            if (run === generation) {
              live = true
              publish()
            }
          },
          (ja, en) => {
            if (run === generation) {
              rows = [ja, en]
              publish()
            }
          },
          (error) => {
            if (run === generation) stop(error)
          },
        )
        if (run === generation) session = next
        else next.abort()
      })
      publish()
    })
  })
  return server
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const env = new URL('../.env', import.meta.url)
  if (existsSync(env)) process.loadEnvFile(env)
  const missing = ['ELEVENLABS_API_KEY', 'OPENROUTER_API_KEY'].filter(
    (k) => !process.env[k]?.trim(),
  )
  if (missing.length) {
    console.error(
      'Copy .env.example to .env and set ' + missing.join(' and ') + '.',
    )
    process.exit(1)
  }
  const port = Number(process.env.PORT || 18772)
  const { startLive } = await import('./live.mjs')
  const server = createServer(startLive)
  server.on('error', (e) => {
    console.error(
      'Unable to start server (' + e.code + '). Check PORT in .env.',
    )
    process.exit(1)
  })
  server.listen(port, '127.0.0.1', () => {
    const url = 'http://127.0.0.1:' + server.address().port + '/'
    console.log('Open in Chrome → ' + url)
    if (process.argv.includes('--open') && process.platform === 'darwin')
      execFile('open', ['-a', 'Google Chrome', url], (err) => {
        if (err) console.warn('Please open the URL above manually.')
      })
  })
}
