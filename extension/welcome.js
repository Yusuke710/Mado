const $ = (id) => document.getElementById(id)
async function render() {
  const { auth, signingIn, error } = await chrome.storage.session.get([
    'auth',
    'signingIn',
    'error',
  ])
  const ready = !!auth?.token && auth.expires > Date.now()
  let pinned = false
  try {
    pinned = (await chrome.action.getUserSettings()).isOnToolbar
  } catch {}
  $('title').textContent = ready
    ? pinned
      ? 'Watch with Mado'
      : 'Pin Mado to Chrome'
    : 'Watch Japanese videos in English'
  $('intro').textContent = ready
    ? pinned
      ? 'While your video plays, click Mado in the toolbar and choose Start subtitles.'
      : 'Click the puzzle piece in your toolbar and pin Mado. On a video, click Mado and choose Start subtitles.'
    : 'Get live subtitles right on the video. Sign in with your invited Google account to start.'
  document.body.classList.toggle('pin', ready && !pinned)
  $('action').hidden = ready
  $('next').hidden = !ready
  $('action').disabled = !!signingIn
  $('label').textContent = signingIn ? 'Signing in…' : 'Sign in with Google'
  const notice =
    error ||
    (auth?.invite
      ? 'Ask the person who invited you for access using this ID: ' +
        auth.invite
      : '')
  $('notice').hidden = ready || !notice
  $('notice').textContent = notice
}
$('action').onclick = async () => {
  $('action').disabled = true
  try {
    const res = await chrome.runtime.sendMessage({
      to: 'worker',
      type: 'login',
    })
    if (res?.error) throw Error(res.error)
    await render()
  } catch (error) {
    $('notice').textContent = error.message
    $('notice').hidden = false
    $('action').disabled = false
  }
}
chrome.storage.onChanged.addListener((changes, area) => {
  if (
    area === 'session' &&
    ['auth', 'signingIn', 'error'].some((k) => k in changes)
  )
    render()
})
await render()

chrome.action.onUserSettingsChanged?.addListener(render)
window.addEventListener('focus', render)
