export function isKeyTokenLimitExhausted(key) {
  if (!key) return false
  const inputHit =
    key.max_input_tokens != null &&
    Number(key.used_input_tokens) >= Number(key.max_input_tokens)
  const outputHit =
    key.max_output_tokens != null &&
    Number(key.used_output_tokens) >= Number(key.max_output_tokens)
  return inputHit || outputHit
}

export function isKeyInCooldown(key) {
  if (!key?.cooldown_until) return false
  const until = new Date(key.cooldown_until).getTime()
  return Number.isFinite(until) && until > Date.now()
}

export function keyStatusKind(key) {
  if (!key?.owner_enabled) return 'disabled'
  if (key.suspended) return 'suspended'
  if (isKeyInCooldown(key)) return 'cooldown'
  if (isKeyTokenLimitExhausted(key)) return 'limit'
  return 'enabled'
}

export function isKeyUnavailable(key) {
  return keyStatusKind(key) !== 'enabled'
}
