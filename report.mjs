import { existsSync, readFileSync, writeFileSync, renameSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
process.chdir(fileURLToPath(new URL('.', import.meta.url)))
const rows = () =>
  readFileSync('subtitles/latency.jsonl', 'utf8')
    .split('\n')
    .flatMap((l) => {
      try {
        return [JSON.parse(l)]
      } catch {
        return []
      }
    })
const med = (v) =>
  v.length
    ? (v.sort((a, b) => a - b)[Math.floor(v.length / 2)] / 1000).toFixed(2) +
      '秒'
    : '—'
const time = (ms) => new Date(ms).toLocaleTimeString('ja-JP', { hour12: false })
const all = existsSync('subtitles/latency.jsonl') ? rows() : []
const start = all.findLast((r) => r.model === 'scribe_v3_live')?.start
if (!start) {
  console.error('Start a live session before generating a report.')
  process.exit(1)
}
const freq = 300000
function update() {
  const live = rows().filter((r) => r.start === start)
  const last = live.at(-1)
  const ended =
    last.type === 'stop' ||
    live.some((x) => x.type === 'stop') ||
    Date.now() - start > 241 * 60000
  const title = ended
    ? '測定終了'
    : Date.now() - last.at > 30000
      ? '更新待ち'
      : '測定中'
  const result = [
    '# ライブ字幕の遅延',
    '',
    title + '　｜　現地時間 ' + time(start) + ' 〜 ' + time(last.at),
    '',
    '各区間の中央値です。日本語確定と英語表示は音声の区切りから、英訳開始は翻訳リクエストから最初の出力までを測ります。字幕は翻訳の途中から表示します。',
    '',
    '| 開始時刻 | 音声の長さ | 日本語確定 | 英訳開始 | 英語表示 | 表示回数 | 翻訳エラー |',
    '|---|---:|---:|---:|---:|---:|---:|',
  ]
  const groups = new Map()
  for (const r of live) {
    const i = Math.floor((r.at - start) / freq)
    if (!groups.has(i)) groups.set(i, [])
    groups.get(i).push(r)
  }
  for (const [i, g] of [...groups, ['全体', live]]) {
    const v = (type, k = 'ms') =>
      g.filter((x) => x.type === type && x[k] != null).map((x) => x[k])
    result.push(
      '| ' +
        [
          i === '全体' ? i : time(start + i * freq),
          med(v('final', 'duration')),
          med(v('final')),
          med(v('english', 'first')),
          med(v('display')),
          v('display').length,
          v('translation_error', 'at').length,
        ].join(' | ') +
        ' |',
    )
  }
  result.push(
    '',
    '### 自動調整の履歴',
    '',
    '時刻は現地時間です。音声の長さは連続して話した場合の上限です。',
    '',
  )
  for (const r of live) {
    if (r.type === 'tune_audio' && r.before !== r.next)
      result.push(
        '- ' +
          time(r.at) +
          '　音声の長さ ' +
          r.before / 1000 +
          '秒 → ' +
          r.next / 1000 +
          '秒',
      )
    if (r.type === 'tune_translation' && r.model !== r.next)
      result.push(
        '- ' +
          time(r.at) +
          '　英訳 ' +
          r.model.split('/')[1] +
          ' → ' +
          r.next.split('/')[1],
      )
    if (r.type === 'retry') result.push('- ' + time(r.at) + '　再接続')
  }
  result.push(
    '',
    '英訳のAPI応答で確認できた利用額は ' +
      live.reduce((t, r) => t + (r.cost || 0), 0).toFixed(5) +
      ' 米ドルです。音声認識費用と比較テストは含みません。正解字幕がないため誤認識率は測定していません。',
    '',
  )
  result.push(
    '### 翻訳モデルごとの実測値',
    '',
    '| モデル | 完了回数 | 英訳開始の中央値 | 応答完了の中央値 |',
    '|---|---:|---:|---:|',
  )
  const translations = live.filter((r) => r.type === 'english')
  for (const model of new Set(translations.map((r) => r.model))) {
    const samples = translations.filter((r) => r.model === model)
    result.push(
      '| ' +
        [
          model,
          samples.length,
          med(samples.map((x) => x.first).filter((x) => x != null)),
          med(samples.map((x) => x.ms)),
        ].join(' | ') +
        ' |',
    )
  }
  result.push('')
  writeFileSync('Live-report.tmp', result.join('\n'))
  renameSync('Live-report.tmp', 'Live-report.md')
  if (!ended && process.argv.includes('--watch')) setTimeout(update, 30000)
}
update()
console.log('Wrote Live-report.md')
