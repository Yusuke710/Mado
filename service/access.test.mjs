import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { SignJWT, generateKeyPair } from 'jose'
import { digest, verify, Ledger } from './access.mjs'
import { clientId } from '../extension/identity-config.mjs'
test('sign-in accepts a fresh Google assertion only for Mado and the requesting browser', async () => {
  const { publicKey, privateKey } = await generateKeyPair('RS256')
  const proof = 'a'.repeat(64),
    nonce = await digest(proof)
  const make = (values = {}) =>
    new SignJWT({
      sub: '12345',
      iss: 'https://accounts.google.com',
      aud: clientId,
      nonce,
      ...values,
    })
      .setProtectedHeader({ alg: 'RS256' })
      .setIssuedAt()
      .setExpirationTime('1h')
      .sign(privateKey)
  const jwt = await make()
  const account = await verify(jwt, proof, publicKey)
  assert.deepEqual(Object.keys(account), ['member', 'nonce'])
  assert.equal(account.member.length, 32)
  await assert.rejects(verify(jwt, 'b'.repeat(64), publicKey))
  for (const claim of [
    { iss: 'https://example.org' },
    { aud: 'not-mado' },
    { azp: 'unexpected' },
  ])
    await assert.rejects(verify(await make(claim), proof, publicKey))
})
test('access requires an invite and a session, blocks replays and shares limits across devices', () => {
  const db = new DatabaseSync(':memory:')
  const ledger = new Ledger({
    exec: (sql, ...args) => db.prepare(sql).all(...args),
  })
  const member = '1'.repeat(32),
    env = {
      BETA_MEMBERS: member,
      ELEVENLABS_API_KEY: 'test',
      OPENROUTER_API_KEY: 'test',
      SESSION_SECONDS: '1800',
      DAILY_STARTS: 1,
      DAILY_LINES: 2,
    }
  const entry = { member, nonce: 'once', id: 'session', expiry: 8200 }
  assert.equal(ledger.issue(entry, 100), true)
  assert.equal(ledger.issue(entry, 101), false)
  assert.equal(
    ledger.charge(entry.id, 'speech', { ...env, BETA_MEMBERS: '' }, 101),
    401,
  )
  assert.equal(ledger.charge(entry.id, 'translate', env, 101), 403)
  assert.equal(ledger.charge(entry.id, 'speech', env, 102), 200)
  ledger.issue({ ...entry, nonce: 'second', id: 'other' }, 103)
  assert.equal(ledger.charge('other', 'speech', env, 105), 429)
  for (const result of [200, 200, 429])
    assert.equal(ledger.charge(entry.id, 'translate', env, 106), result)
  assert.equal(ledger.charge(entry.id, 'translate', env, 1900 + 20), 403)
  ledger.logout(entry.id)
  assert.equal(ledger.charge(entry.id, 'translate', env, 115), 401)
  assert.equal(ledger.charge('other', 'speech', env, 8201), 401)
  assert.ok(ledger.pending())
  ledger.clean(86401)
  assert.equal(ledger.pending(), false)
  for (const name of ['sessions', 'counts', 'used'])
    assert.equal(db.prepare('select count(*) as n from ' + name).get().n, 0)
  db.close()
})

test('do not spend a start when English is unavailable, exhausted or about to expire', () => {
  const db = new DatabaseSync(':memory:')
  const ledger = new Ledger({
    exec: (sql, ...args) => db.prepare(sql).all(...args),
  })
  const member = 'b'.repeat(32)
  const env = {
    BETA_MEMBERS: member,
    DAILY_STARTS: 5,
    DAILY_LINES: 1,
    SESSION_SECONDS: 1800,
    ELEVENLABS_API_KEY: 'test',
    OPENROUTER_API_KEY: 'test',
  }
  ledger.issue({ member, nonce: 'first', id: 'short', expiry: 103 }, 100)
  ledger.issue({ member, nonce: 'second', id: 'long', expiry: 120000 }, 100)
  assert.equal(ledger.charge('short', 'speech', env, 100), 401)
  assert.equal(
    ledger.charge('long', 'speech', { ...env, OPENROUTER_API_KEY: '' }, 101),
    503,
  )
  assert.equal(ledger.charge('long', 'speech', env, 102), 200)
  assert.equal(ledger.charge('long', 'translate', env, 104), 200)
  assert.equal(ledger.charge('long', 'translate', env, 105), 429)
  assert.equal(ledger.charge('long', 'speech', env, 106), 429)
  assert.equal(
    db.prepare('SELECT starts FROM counts WHERE member=? AND day=0').get(member)
      .starts,
    1,
  )
  assert.equal(ledger.charge('long', 'speech', env, 86401), 200)
  db.close()
})
