// Voorbeeldlinks van src/content/preview.ts: tekenen, controleren en alleen interne paden.
import assert from 'node:assert/strict'
import { test } from 'node:test'

process.env.PAYLOAD_SECRET = 'test-secret'
const { isInternalPath, signPreview, verifyPreview } = await import('../src/content/preview.ts')

test('getekende link: geldig, verlopen, ander pad, geknoeid token', () => {
  const now = Date.UTC(2026, 0, 1)
  const q = new URLSearchParams(signPreview('/contact', 7, now))
  const ok = (path, exp, token, at = now) => verifyPreview(path, exp, token, at)

  assert.equal(ok('/contact', q.get('exp'), q.get('token')), true)
  assert.equal(ok('/contact', q.get('exp'), q.get('token'), now + 8 * 86400_000), false)
  assert.equal(ok('/over-ons', q.get('exp'), q.get('token')), false)
  assert.equal(ok('/contact', String(Number(q.get('exp')) + 1), q.get('token')), false)
  assert.equal(ok('/contact', q.get('exp'), q.get('token').slice(1)), false)
  assert.equal(ok('/contact', q.get('exp'), null), false)

  process.env.PAYLOAD_SECRET = 'ander-secret'
  assert.equal(ok('/contact', q.get('exp'), q.get('token')), false)
  process.env.PAYLOAD_SECRET = 'test-secret'
})

test('alleen interne paden (geen open redirect)', () => {
  for (const p of ['/', '/contact', '/diensten/seo?x=1']) assert.equal(isInternalPath(p), true, p)
  for (const p of ['//evil.com', '/\\evil.com', 'https://evil.com', 'contact', '/\t/evil.com', null])
    assert.equal(isInternalPath(p), false, String(p))
})
