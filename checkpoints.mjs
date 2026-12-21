import { execFileSync } from 'node:child_process'
import {
  existsSync,
  readFileSync,
  openSync,
  readSync,
  closeSync,
  statSync,
  mkdtempSync,
  rmSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
process.chdir(fileURLToPath(new URL('.', import.meta.url)))
const ref = 'refs/heads/tuning-history'
const path = 'subtitles/rollback.json'
const file = 'subtitles/latency.jsonl'
const git = (args, opts = {}) =>
  execFileSync('git', args, {
    encoding: 'utf8',
    stdio: ['pipe', 'pipe', 'pipe'],
    ...opts,
  }).trim()
const root = git(['rev-parse', 'HEAD'])
let parent = git([
  'branch',
  '--list',
  'tuning-history',
  '--format=%(objectname)',
])
let config = parent ? JSON.parse(git(['show', parent + ':' + path])) : null
let offset = 0,
  tail = ''
const arg = process.argv.slice(2).find((x) => x !== '--watch')
const latest = existsSync(file)
  ? readFileSync(file, 'utf8')
      .trim()
      .split('\n')
      .reverse()
      .find((l) => l.includes('"session_started"'))
  : null
const start = arg ? Number(arg) : latest ? JSON.parse(latest).start : null
if (!Number.isSafeInteger(start)) {
  console.error('Start a live session before taking checkpoints.')
  process.exit(1)
}
function save(r, model, ms) {
  if (
    !['google/gemini-3.1-flash-lite', 'google/gemini-2.5-flash-lite'].includes(
      model,
    ) ||
    ![2500, 2600, 2700, 2800, 2900, 3000].includes(ms)
  )
    return
  if (config && r.at <= config.at) return
  if (config?.session === r.start && config.model === model && config.ms === ms)
    return
  const snapshot = { session: r.start, at: r.at, model, ms }
  const folder = mkdtempSync(join(tmpdir(), 'caption-tuning-'))
  try {
    const env = { ...process.env, GIT_INDEX_FILE: join(folder, 'index') }
    const blob = git(['hash-object', '-w', '--stdin'], {
      input: JSON.stringify(snapshot, null, 2) + '\n',
    })
    git(['read-tree', root], { env })
    git(
      ['update-index', '--add', '--cacheinfo', '100644,' + blob + ',' + path],
      { env },
    )
    const tree = git(['write-tree'], { env })
    const msg =
      'Pin ' +
      ms +
      ' ms and ' +
      model.split('/')[1] +
      ' at ' +
      new Date(r.at).toISOString()
    const commit = git(['commit-tree', tree, '-p', parent || root, '-m', msg])
    git(['update-ref', ref, commit, parent || '0'.repeat(40)])
    config = snapshot
    parent = commit
    console.log(commit.slice(0, 8), msg)
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
}
function tick() {
  const size = statSync(file).size
  const buf = Buffer.alloc(Math.max(0, size - offset))
  const fd = openSync(file, 'r')
  let n
  try {
    n = readSync(fd, buf, 0, buf.length, offset)
  } finally {
    closeSync(fd)
  }
  const lines = (tail + buf.subarray(0, n).toString()).split('\n')
  tail = lines.pop()
  offset += n
  for (const line of lines) {
    if (!line) continue
    const r = JSON.parse(line)
    if (r.start !== start) continue
    if (r.type === 'stop') return
    if (r.type === 'session_started' && r.pinned) {
      console.log('Fixed session. Skipping automatic checkpoints.')
      return
    }
    if (r.type === 'session_started' && config?.session !== r.start)
      save(r, r.translator, r.limitMs)
    if (config?.session !== r.start) continue
    if (r.type === 'tune_audio' && r.before !== r.next)
      save(r, config.model, r.next)
    if (r.type === 'tune_translation' && r.next !== r.model)
      save(r, r.next, config.ms)
    if (
      r.type === 'english' &&
      r.spent >= 0.055 &&
      r.model === 'google/gemini-2.5-flash-lite'
    )
      save(r, r.model, config.ms)
  }
  if (process.argv.includes('--watch') && Date.now() < start + 4 * 3600000)
    setTimeout(tick, 4000)
}
tick()
