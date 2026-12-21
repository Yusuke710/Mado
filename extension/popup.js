import { defaults, preferences } from './settings.mjs'
const $ = (id) => document.getElementById(id)
const send = async (type, data = {}) => {
  const res = await chrome.runtime.sendMessage({
    to: 'worker',
    type,
    tabId,
    ...data,
  })
  if (res?.error) throw Error(res.error)
}
const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
const tabId = tab?.id
const config = await chrome.storage.local.get(defaults)
let prefs = preferences(config)
let run
let configured = false,
  signingIn = false
function note(text = '') {
  $('notice').hidden = !text
  $('notice').textContent = text
}
function render() {
  document.body.classList.toggle('live', !!run)
  const showLogin = !run && !configured
  $('logout').hidden = !configured || !!run
  $('action').classList.toggle('login', showLogin)
  $('action').disabled = signingIn
  $('google').toggleAttribute('hidden', !showLogin)
  $('label').textContent = run
    ? 'Stop subtitles'
    : signingIn
      ? 'Signing in…'
      : configured
        ? 'Start subtitles'
        : 'Sign in with Google'
  $('status').textContent = run
    ? run.tabId === tabId
      ? {
          starting: 'Starting',
          listening: 'Waiting for sound',
          connecting: 'Connecting',
          live: 'Live',
        }[run.state]
      : 'Live in another tab'
    : configured
      ? 'Ready'
      : 'Private beta'
  $('preview').hidden = !!run
  $('foot').textContent =
    run?.englishMs != null
      ? 'Last line · Speech ' +
        run.speechMs +
        ' ms · English ' +
        run.englishMs +
        ' ms'
      : run
        ? 'Only the selected tab is being captioned'
        : configured
          ? 'Uses this tab’s audio for live translation'
          : 'Try on tab without signing in · No audio captured'
  $('original').checked = prefs.original
  $('caption').firstElementChild.hidden = !prefs.original
  $('caption').style.fontSize = { S: 14, M: 17, L: 20 }[prefs.size] + 'px'
  $('caption').style.bottom =
    { low: 9, high: 24, top: 57 }[prefs.position] + '%'
  $('preview').style.top = prefs.position === 'top' ? 'auto' : '9px'
  $('preview').style.bottom = prefs.position === 'top' ? '9px' : 'auto'
  for (const id of ['size', 'position'])
    for (const b of $(id).children)
      b.setAttribute('aria-pressed', String(b.dataset.value === prefs[id]))
}
async function refresh() {
  const state = await chrome.storage.session.get([
    'run',
    'error',
    'auth',
    'signingIn',
  ])
  run = state.run
  configured = !!(state.auth?.token && state.auth.expires > Date.now())
  signingIn = !!state.signingIn
  note(
    state.error ||
      (state.auth?.invite
        ? 'Private beta · Request access with this invite ID: ' +
          state.auth.invite
        : ''),
  )
  render()
}
async function task(button, fn) {
  button.disabled = true
  note()
  try {
    await fn()
  } catch (e) {
    note(e.message)
  } finally {
    button.disabled = false
  }
}
$('action').onclick = () =>
  task($('action'), async () => {
    if (!run && !configured) {
      const pending = send('login')
      window.close()
      return pending
    }
    await send(run ? 'stop' : 'start')
    await refresh()
  })
$('preview').onclick = () =>
  task($('preview'), async () => {
    await send('preview')
    window.close()
  })
$('logout').onclick = () =>
  task($('logout'), async () => {
    await send('logout')
    await refresh()
  })
function change(key, value) {
  prefs[key] = value
  render()
  send('prefs', { prefs }).catch((e) => note(e.message))
}
$('original').onchange = (e) => change('original', e.target.checked)
for (const key of ['position', 'size'])
  $(key).onclick = (e) => {
    if (e.target.dataset.value) change(key, e.target.dataset.value)
  }
chrome.storage.onChanged.addListener((_, area) => {
  if (area === 'session') refresh()
})
await refresh()
