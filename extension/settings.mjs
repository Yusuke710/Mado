export const defaults = {
  size: 'M',
  position: 'low',
  original: true,
  speech: 'scribe_v3_live',
  translator: 'google/gemini-3.1-flash-lite',
}
export function preferences(config = {}) {
  const { size, position, original } = config
  return {
    size: ['S', 'M', 'L'].includes(size) ? size : defaults.size,
    position: ['low', 'high', 'top'].includes(position)
      ? position
      : defaults.position,
    original: original !== false,
  }
}
export const samples = [
  'もう少し、ここにいよう。',
  'Let’s stay a little longer.',
]

export async function loadConfig() {
  const saved = await chrome.storage.local.get({
    ...defaults,
    router: '',
    eleven: '',
  })
  const { temporary } = await chrome.storage.session.get('temporary')
  return { ...saved, ...temporary }
}
