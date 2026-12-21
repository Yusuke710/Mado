// Scribe can emit a complete-looking acknowledgement before recognizing
// the first actual word. Match whole tokens only, never word prefixes.
const cue =
  /^(?:う[ー〜～ぅ]*ん+|はい+|はーい|あ[あぁー〜～っ]*|ハイ|ウン|ア[アァーッ]*|ん[ー〜～]*)$/u
const separators = /[\s、，,。．.…・〜～]+/u
export function caption(raw, final = false) {
  const text = raw.trim()
  if (!text) return ''
  const tokens = text.split(separators).filter(Boolean)
  if (!tokens.length) return ''
  if (tokens.every((x) => cue.test(x))) return ''
  if (!final && tokens.every((x) => cue.test(x.replace(/[!?！？]+$/u, ''))))
    return ''
  // Keep meaningful replies intact. A standalone interjection at the start
  // of a hypothesis can also survive the next revision as a separate sentence.
  let remaining = text
  for (const token of tokens) {
    if (!cue.test(token) || !remaining.startsWith(token)) break
    const rest = remaining.slice(token.length)
    if (!/^[\s、，,。．.…・]/u.test(rest)) break
    remaining = rest.replace(/^[\s、，,。．.…・]+/u, '')
  }
  return remaining
}
