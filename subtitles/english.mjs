import { readFileSync } from 'node:fs'
import { translate } from '../extension/translate.mjs'
const prompt = readFileSync(
  new URL('../extension/translation-prompt.txt', import.meta.url),
  'utf8',
).trim()
export function english(
  current,
  prior,
  signal,
  update,
  model = 'google/gemini-2.5-flash-lite',
) {
  return translate({
    current,
    prior,
    signal,
    update,
    model,
    key: process.env.OPENROUTER_API_KEY,
    prompt,
  })
}
