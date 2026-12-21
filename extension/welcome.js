const $ = (id) => document.getElementById(id)
async function render() {
  const { auth, signingIn, error } = await chrome.storage.session.get([
    'auth',
    'signingIn',
    'error',
  ])
  const ready = !!auth?.token && auth.expires > Date.now()
  $('title').textContent = ready
    ? 'You’re ready to watch.'
    : 'Mado is installed.'
  $('status').textContent = ready ? 'Signed in' : 'Private beta'
  $('action').hidden = $('hint').hidden = $('intro').hidden = ready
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
