import test from 'node:test'
import assert from 'node:assert/strict'
import { emailError } from '../shared/email.mjs'

test('registration accepts common addresses and subdomains', () => {
  for (const email of ['alice@example.com', ' A.B+tag@my-site.CO.uk ', 'admin@siteindex.local'])
    assert.equal(emailError(email), '', email)
})

test('registration rejects malformed addresses', () => {
  for (const email of [
    null, ['alice@example.com'], '', 'alice', '@example.com', 'a@@example.com',
    'a b@example.com', '.a@example.com', 'a.@example.com', 'a..b@example.com',
    'a@localhost', 'a@example..com', 'a@-example.com', 'a@example-.com',
    'a@ex_ample.com', 'a@example.c', 'a@example.123', 'a@example.com.',
    'a'.repeat(65) + '@example.com', 'a@' + 'b'.repeat(64) + '.com',
    'a@' + 'example.'.repeat(22) + 'com',
  ]) assert.ok(emailError(email), String(email))
})
