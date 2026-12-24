import test from 'node:test'
import assert from 'node:assert/strict'
import { keyStatusKind, isKeyUnavailable } from '../src/lib/shared-key-status.js'

test('owner state takes priority over suspension and limits', () => {
  const key = { owner_enabled: true, suspended: true, max_input_tokens: 1, used_input_tokens: 1 }
  assert.equal(keyStatusKind(key), 'suspended')
  assert.equal(isKeyUnavailable(key), true)
  key.owner_enabled = false
  assert.equal(keyStatusKind(key), 'disabled')
  key.owner_enabled = true
  key.suspended = false
  assert.equal(keyStatusKind(key), 'limit')
  key.used_input_tokens = 0
  assert.equal(keyStatusKind(key), 'enabled')
})

test('cooldown expires but suspension does not', () => {
  const key = { owner_enabled: true, cooldown_until: new Date(Date.now() + 60000).toISOString() }
  assert.equal(keyStatusKind(key), 'cooldown')
  key.suspended = true
  assert.equal(keyStatusKind(key), 'suspended')
  key.cooldown_until = new Date(0).toISOString()
  assert.equal(keyStatusKind(key), 'suspended')
  key.suspended = false
  assert.equal(isKeyUnavailable(key), false)
})
