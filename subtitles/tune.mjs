import { readFileSync } from 'node:fs'
// No duplicate requests. Every sample is from an actual subtitle.
export function tuning(
  report,
  {
    override = process.env.TRANSLATION_MODEL?.trim(),
    checkpoint = new URL('./rollback.json', import.meta.url),
  } = {},
) {
  const models = [
    'google/gemini-3.1-flash-lite',
    'google/gemini-2.5-flash-lite',
  ]
  // Restoring a checkpoint pins exactly those settings on the next session.
  if (checkpoint)
    try {
      const pin = JSON.parse(readFileSync(checkpoint, 'utf8'))
      if (
        !models.includes(pin.model) ||
        !Number.isInteger(pin.ms) ||
        pin.ms < 2500 ||
        pin.ms > 3000 ||
        pin.ms % 50
      )
        throw Error('Invalid tuning checkpoint')
      return {
        pinned: true,
        record() {},
        result() {},
        limit: () => pin.ms / 50,
        model: () => override || pin.model,
      }
    } catch (e) {
      if (e.code !== 'ENOENT') console.error('Ignoring invalid rollback file')
    }
  const median = (v) =>
    v.length ? v.slice().sort((a, b) => a - b)[Math.floor(v.length / 2)] : null
  let model = 0,
    window = [],
    limit = 60,
    baseline,
    check = false,
    iteration = 0,
    translations = [],
    candidate = null,
    previous = null
  function record(chunk) {
    window.push(chunk)
    if (window.length < 24) return
    const full = window.filter((x) => x.n > 0)
    const tiny = full.filter((x) => x.n < 5).length / Math.max(1, full.length)
    const m = median(full.map((x) => x.ms))
    const duration = median(full.map((x) => x.duration))
    const forced =
      full.filter((x) => x.forced).length / Math.max(1, full.length)
    const before = limit
    if (full.length >= 15) {
      if (check) {
        if (
          tiny > baseline.tiny + 0.1 ||
          m > baseline.m + 300 ||
          duration >= baseline.duration
        )
          limit = baseline.limit
        check = false
      } else if (tiny > 0.25 && limit < 60) limit = Math.min(60, limit + 4)
      else if (tiny < 0.19 && duration > 2400 && limit > 50 && m < 1100) {
        baseline = { tiny, m, duration, limit }
        limit = Math.max(50, limit - 4)
        check = true
      }
    }
    report({
      type: 'tune_audio',
      n: full.length,
      tiny,
      forced,
      finalMs: m,
      chunkMs: duration,
      before: before * 50,
      next: limit * 50,
    })
    window = []
  }
  function result(name, ttft, ok) {
    if (override || models[model] !== name) return
    translations.push(ok ? ttft : 5000)
    if (translations.length < 20) return
    const p50 = median(translations),
      p90 = translations.slice().sort((a, b) => a - b)[17]
    const score = p50 + 0.25 * p90
    if (candidate !== null) {
      if (score > candidate * 0.94) model = previous
      candidate = null
    } else if (p50 > 1150 || p90 > 2400 || iteration % 10 === 0) {
      previous = model
      candidate = score
      model = 1 - model
    }
    report({
      type: 'tune_translation',
      model: name,
      p50,
      p90,
      next: models[model],
    })
    iteration++
    translations = []
  }
  return {
    pinned: !!override,
    record,
    result,
    limit: () => limit,
    model: (spent) => override || models[spent >= 0.055 ? 1 : model],
  }
}
