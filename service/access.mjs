import { createRemoteJWKSet, jwtVerify } from 'jose'
import { clientId } from '../extension/identity-config.mjs'

const keys = createRemoteJWKSet(
  new URL('https://www.googleapis.com/oauth2/v3/certs'),
)
export async function digest(value) {
  const bytes = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(value),
  )
  return Array.from(new Uint8Array(bytes), (b) =>
    b.toString(16).padStart(2, '0'),
  ).join('')
}
export async function verify(token, proof, jwks = keys) {
  if (typeof proof !== 'string' || !/^[a-f0-9]{64}$/.test(proof))
    throw Error('Invalid proof')
  const { payload } = await jwtVerify(token, jwks, {
    issuer: ['https://accounts.google.com', 'accounts.google.com'],
    audience: clientId,
    algorithms: ['RS256'],
    maxTokenAge: '5m',
    requiredClaims: ['sub', 'exp', 'nonce', 'iat'],
  })
  if (
    payload.nonce !== (await digest(proof)) ||
    !payload.sub ||
    (payload.azp && payload.azp !== clientId)
  )
    throw Error('Invalid sign-in')
  // Keep only an application-specific pseudonym, never names, tokens or addresses.
  return {
    member: (await digest(clientId + '|' + payload.sub)).slice(0, 32),
    nonce: payload.nonce,
  }
}
export function allowed(env, member) {
  return (
    !!member &&
    /^[0-9a-f]{32}$/.test(member) &&
    (env.BETA_MEMBERS || '').split(',').includes(member)
  )
}
export class Ledger {
  constructor(sql) {
    this.sql = sql
    for (const query of [
      'CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, member TEXT, expiry INTEGER, until INTEGER DEFAULT 0)',
      'CREATE TABLE IF NOT EXISTS used (nonce TEXT PRIMARY KEY, expiry INTEGER)',
      'CREATE TABLE IF NOT EXISTS counts (member TEXT, day INTEGER, starts INTEGER DEFAULT 0, lines INTEGER DEFAULT 0, PRIMARY KEY(member,day))',
    ])
      sql.exec(query)
  }
  pending() {
    const [row] = this.sql.exec(
      'SELECT 1 FROM sessions UNION ALL SELECT 1 FROM used UNION ALL SELECT 1 FROM counts LIMIT 1',
    )
    return !!row
  }
  clean(now) {
    this.sql.exec('DELETE FROM sessions WHERE expiry<=?', now)
    this.sql.exec('DELETE FROM used WHERE expiry<=?', now)
    this.sql.exec('DELETE FROM counts WHERE day<?', Math.floor(now / 86400))
  }
  issue({ nonce, member, id, expiry }, now) {
    if (
      ![
        ...this.sql.exec(
          'INSERT OR IGNORE INTO used VALUES (?,?) RETURNING nonce',
          nonce,
          now + 600,
        ),
      ].length
    )
      return false
    this.sql.exec(
      'INSERT INTO sessions(id,member,expiry) VALUES (?,?,?)',
      id,
      member,
      expiry,
    )
    return true
  }
  logout(id) {
    this.sql.exec('DELETE FROM sessions WHERE id=?', id)
  }
  charge(id, type, env, now) {
    const [s] = this.sql.exec(
      'SELECT * FROM sessions WHERE id=? AND expiry>?',
      id,
      now,
    )
    if (!s || !allowed(env, s.member)) return 401
    if (!env.ELEVENLABS_API_KEY || !env.OPENROUTER_API_KEY) return 503
    const day = Math.floor(now / 86400)
    this.sql.exec(
      'INSERT OR IGNORE INTO counts(member,day) VALUES (?,?)',
      s.member,
      day,
    )
    if (type === 'speech') {
      const n = Math.min(14400, Number(env.SESSION_SECONDS))
      // Avoid issuing a paid speech token if translation cannot stay authorized.
      if (s.expiry <= now + n + 15) return 401
      if (
        ![
          ...this.sql.exec(
            'UPDATE counts SET starts=starts+1 WHERE member=? AND day=? AND starts<? AND lines<? RETURNING starts',
            s.member,
            day,
            Number(env.DAILY_STARTS),
            Number(env.DAILY_LINES),
          ),
        ].length
      )
        return 429
      this.sql.exec('UPDATE sessions SET until=? WHERE id=?', now + n + 15, id)
    } else {
      if (s.until <= now) return 403
      if (
        ![
          ...this.sql.exec(
            'UPDATE counts SET lines=lines+1 WHERE member=? AND day=? AND lines<? RETURNING lines',
            s.member,
            day,
            Number(env.DAILY_LINES),
          ),
        ].length
      )
        return 429
    }
    return 200
  }
}
