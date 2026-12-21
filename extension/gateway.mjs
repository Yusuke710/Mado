import { origin, clientId } from './identity-config.mjs'
const hex = (bytes) =>
  Array.from(new Uint8Array(bytes), (b) =>
    b.toString(16).padStart(2, '0'),
  ).join('')
export async function exchange() {
  const redirect = chrome.identity.getRedirectURL('google')
  const state = crypto.randomUUID(),
    proof = hex(crypto.getRandomValues(new Uint8Array(32)))
  const nonce = hex(
    await crypto.subtle.digest('SHA-256', new TextEncoder().encode(proof)),
  )
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirect,
    response_type: 'id_token',
    scope: 'openid',
    nonce,
    state,
    prompt: 'select_account',
  })
  let value
  try {
    value = await chrome.identity.launchWebAuthFlow({
      url: 'https://accounts.google.com/o/oauth2/v2/auth?' + params,
      interactive: true,
    })
  } catch {
    throw Error('Google sign-in didn’t finish. Try again.')
  }
  const callback = new URL(value)
  const returned = new URLSearchParams(callback.hash.slice(1))
  if (
    callback.origin + callback.pathname !== redirect ||
    returned.get('state') !== state ||
    !returned.get('id_token')
  )
    throw Error('Could not confirm Google sign-in.')
  const res = await post('signin', {
    credential: returned.get('id_token'),
    proof,
  })
  if (res.status === 403) return { invite: (await res.json()).invite }
  if (!res.ok) throw Error('Sign-in could not be verified. Try again.')
  const { token, expires } = await res.json()
  if (!token || !(expires > Date.now())) throw Error('No session was returned.')
  return { token, expires }
}
export async function post(path, data, token, signal) {
  return fetch(origin + '/' + path, {
    method: 'POST',
    cache: 'no-store',
    credentials: 'omit',
    redirect: 'error',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
    },
    body: JSON.stringify(data),
    signal: signal || AbortSignal.timeout(12000),
  })
}
export function check(res) {
  if (res.ok) return
  const err = Error(
    {
      401: 'Sign in again to continue.',
      403: 'Restart subtitles to reconnect.',
      429: 'Beta limit reached. Try again after 00:00 UTC.',
    }[res.status] || 'Mado is unavailable. Try again shortly.',
  )
  err.status = res.status
  throw err
}
export async function translate({ current, prior, token, signal, update }) {
  const start = performance.now()
  const res = await post(
    'translate',
    { current: current.slice(0, 130), prior: prior.slice(-80) },
    token,
    AbortSignal.any([signal, AbortSignal.timeout(7500)]),
  )
  check(res)
  let out = '',
    first
  for await (const piece of res.body.pipeThrough(new TextDecoderStream())) {
    out += piece
    if (out.trim() && out.trim() !== '~') {
      first ??= performance.now() - start
      update(out.trim())
    }
  }
  if (!out.trim()) throw Error('No translation received.')
  return { first }
}
