import { loadConfig } from './settings.mjs'
const $ = (id) => document.getElementById(id)
const fields = ['eleven', 'router', 'speech', 'translator']
const config = await loadConfig()
$('remember').checked = !!(await chrome.storage.local.get('remember')).remember
for (const id of fields) $(id).value = config[id]
$('forget').hidden = !config.eleven && !config.router
$('back').onclick = () => window.close()
function notice(text, ok = false) {
  $('result').hidden = false
  $('result').style.color = ok ? 'var(--mint)' : '#ffc4b6'
  $('result').textContent = text
}
$('setup').oninput = () => {
  $('result').hidden = true
}
$('setup').onsubmit = async (e) => {
  e.preventDefault()
  const keys = {}
  for (const id of fields) {
    keys[id] = $(id).value.trim()
    if (!keys[id]) {
      $(id).focus()
      return
    }
  }
  if (!keys.translator.includes('/') || /\s/.test(keys.translator))
    return notice('Use the OpenRouter model ID, including its provider.')
  const res = await chrome.runtime.sendMessage({
    to: 'worker',
    type: 'credentials',
    config: keys,
    remember: $('remember').checked,
  })
  if (res?.error) return notice(res.error)
  $('forget').hidden = false
  notice(
    'Saved. Return to your video, open Mado and choose Start subtitles.',
    true,
  )
}
$('forget').onclick = async () => {
  if (!confirm('Remove both API keys from Mado and stop any active subtitles?'))
    return
  const res = await chrome.runtime.sendMessage({ to: 'worker', type: 'forget' })
  if (res?.error) return notice(res.error)
  $('eleven').value = $('router').value = ''
  $('forget').hidden = true
  notice('Both keys removed.', true)
}
