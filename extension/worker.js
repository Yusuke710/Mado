import { exchange, post } from './gateway.mjs'
import { preferences, samples } from './settings.mjs'
const local = chrome.storage.local,
  memory = chrome.storage.session
const secured = local.setAccessLevel({ accessLevel: 'TRUSTED_CONTEXTS' })
const read = async () => (await memory.get('run')).run
const settings = async () => {
  await secured
  const { auth } = await memory.get('auth')
  return {
    ...preferences(await local.get(['original', 'size', 'position'])),
    token: auth?.expires > Date.now() ? auth.token : undefined,
  }
}
chrome.runtime.onInstalled.addListener(({ reason }) => {
  if (reason === 'install')
    chrome.tabs.create({ url: chrome.runtime.getURL('welcome.html') })
})
async function login(reopen = true) {
  await memory.set({ signingIn: true, error: '' })
  try {
    const auth = await exchange()
    await memory.set({ auth })
    await badge(auth.token ? '✓' : '')
  } catch (e) {
    await memory.set({ error: e.message })
    await badge('!')
  } finally {
    await memory.remove('signingIn')
    if (reopen && chrome.action.openPopup)
      await chrome.action.openPopup().catch(() => {})
  }
}
const hasAudio = async () =>
  (await chrome.runtime.getContexts({ contextTypes: ['OFFSCREEN_DOCUMENT'] }))
    .length > 0
const tell = (tabId, m) =>
  chrome.tabs.sendMessage(tabId, { to: 'overlay', ...m }, { frameId: 0 })
const badge = (text) => chrome.action.setBadgeText({ text })
const audio = (m) => chrome.runtime.sendMessage({ to: 'audio', ...m })
let queue = Promise.resolve()
function serial(task) {
  const done = queue.then(task)
  queue = done.catch(() => {})
  return done
}
async function end(error) {
  const run = await read()
  await memory.remove('run')
  await memory.set({ error: error || '' })
  await badge('')
  if (await hasAudio()) {
    await audio({ type: 'stop' }).catch(() => {})
    await chrome.offscreen.closeDocument().catch(() => {})
  }
  if (run)
    await tell(
      run.tabId,
      error ? { type: 'line', tip: error, end: true } : { type: 'close' },
    ).catch(() => {})
}
async function begin(tabId, preview) {
  if (await read()) throw Error('Stop the current session first.')
  const config = await settings()
  if (!preview && !config.token)
    throw Error('Sign in with Google to start subtitles.')
  const [tab] = await chrome.tabs.query({
    active: true,
    lastFocusedWindow: true,
  })
  if (!tab || tab.id !== tabId || !/^https?:/.test(tab.url || ''))
    throw Error('Open a video in a regular web tab first.')
  try {
    await chrome.scripting.executeScript({
      target: { tabId },
      files: ['overlay.js'],
    })
    await tell(tabId, {
      type: 'open',
      prefs: preferences(config),
      mode: preview ? 'preview' : 'live',
      rows: preview ? samples : [],
      tip: preview ? '' : 'Mado · Play the video to hear Japanese',
    })
  } catch {
    throw Error(
      'Chrome can’t add subtitles to this page. Try a regular video tab.',
    )
  }
  if (preview) return
  const id = crypto.randomUUID()
  await memory.set({ run: { id, tabId, state: 'starting' }, error: '' })
  try {
    if (!(await hasAudio()))
      await chrome.offscreen.createDocument({
        url: 'offscreen.html',
        reasons: ['USER_MEDIA'],
        justification:
          'Process audio from the tab chosen by the viewer and keep its sound audible.',
      })
    const streamId = await chrome.tabCapture.getMediaStreamId({
      targetTabId: tabId,
    })
    await chrome.action.setBadgeBackgroundColor({ color: '#97f3d0' })
    await badge('ON')
    await audio({ type: 'start', id, streamId, config })
  } catch {
    const message =
      'Couldn’t start tab audio. Close other captures, reopen Mado and try again.'
    await end(message)
    throw Error(message)
  }
}
async function handle(m, sender) {
  const run = await read()
  if (sender.url === chrome.runtime.getURL('welcome.html')) {
    if (m.type === 'login' && !run) return login(false)
    throw Error('Open Mado from the video tab to start.')
  }
  if (sender.tab && !sender.url?.startsWith(chrome.runtime.getURL(''))) {
    if (m.type === 'leaving' && sender.tab.id === run?.tabId) await end()
    return
  }
  if (sender.url === chrome.runtime.getURL('offscreen.html')) {
    if (!run || m.id !== run.id) return
    if (m.type === 'line')
      await tell(run.tabId, { type: 'line', rows: m.rows }).catch(() => end())
    if (m.type === 'status') {
      await memory.set({ run: { ...run, state: m.state, ...m.timing } })
      if (m.state === 'live' && !m.timing)
        await tell(run.tabId, {
          type: 'line',
          tip: 'Mado · Listening for Japanese…',
        }).catch(() => end())
    }
    if (m.type === 'error') {
      if (m.error?.startsWith('Sign in again')) await memory.remove('auth')
      await end(m.error)
    }
    return
  }
  if (sender.url !== chrome.runtime.getURL('popup.html'))
    throw Error('Invalid extension context.')
  if (m.type === 'login' && !run) return login()
  if (m.type === 'logout') {
    await end()
    const { auth } = await memory.get('auth')
    await memory.remove('auth')
    if (auth?.token) await post('signout', {}, auth.token).catch(() => {})
    return
  }
  if (m.type === 'start' || m.type === 'preview')
    await begin(m.tabId, m.type === 'preview')
  if (m.type === 'stop') await end()
  if (m.type === 'prefs') {
    const prefs = preferences(m.prefs)
    await local.set(prefs)
    await tell(run?.tabId ?? m.tabId, { type: 'prefs', prefs }).catch(() => {})
  }
}
chrome.runtime.onMessage.addListener((m, sender, reply) => {
  if (m.to !== 'worker') return
  serial(() => handle(m, sender)).then(
    () => reply({ ok: true }),
    (e) => reply({ error: e.message }),
  )
  return true
})
chrome.tabs.onRemoved.addListener((tabId) =>
  serial(async () => {
    if ((await read())?.tabId === tabId) await end()
  }),
)
chrome.tabs.onUpdated.addListener((tabId, change) => {
  if (change.status === 'loading')
    serial(async () => {
      if ((await read())?.tabId === tabId) await end()
    })
})
chrome.commands.onCommand.addListener((cmd, tab) => {
  if (cmd !== 'toggle') return
  serial(async () => {
    if (await read()) return end()
    try {
      await begin(tab.id, false)
    } catch (e) {
      await memory.set({ error: e.message })
      await badge('!')
    }
  })
})
serial(async () => {
  await secured
  // Clear credentials left by pre-login builds when Chrome updates the extension.
  await local.remove(['eleven', 'router', 'speech', 'translator', 'remember'])
  await memory.remove(['temporary', 'signingIn'])
  if ((await read()) && !(await hasAudio()))
    await end('Audio stopped. Start again to resume.')
})
